// ⚠ 아직 api/ 에 넣지 않은 초안이에요. 003·004 SQL 을 Supabase 에 적용하고, Vercel 에 SUPABASE_SERVICE_ROLE_KEY(서버 전용)를 넣은 뒤
//   api/insights.ts 로 옮기세요. 이 프로젝트는 "type": "module" 이라 엔진 import 경로에 확장자 처리가 필요할 수 있어요(배포 후 확인).
// GET /api/insights?reportId=...&start=YYYY-MM-DD&days=7   (Authorization: Bearer <사용자 Supabase access token>)
// 본인 장사 기록의 분석 결과만 돌려준다. 계수·다른 사장님 원자료는 절대 응답에 넣지 않는다.
// 필요한 환경변수: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY(서버 전용, 화면 코드에 넣지 말 것)
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { buildEngine, type Dataset, type InsightResult } from '../src/lib/analytics';

export const config = { maxDuration: 60 };

const ENGINE_VERSION = 'analytics-1.1.0'; // 1.1: 계절·행사 반영
const CACHE_HOURS = 24;

type Req = { method?: string; query: Record<string, string | string[] | undefined>; headers: Record<string, string | string[] | undefined> };
type Res = { status: (c: number) => Res; json: (b: unknown) => void; setHeader: (k: string, v: string) => void };

export default async function handler(req: Req, res: Res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET만 지원해요' });
  const reportId = String(req.query.reportId ?? '');
  const auth = String(req.headers.authorization ?? '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!reportId || !token) return res.status(400).json({ error: 'reportId와 로그인 토큰이 필요해요' });

  const url = process.env.VITE_SUPABASE_URL!;
  const anon = createClient(url, process.env.VITE_SUPABASE_ANON_KEY!);
  const { data: u, error: ue } = await anon.auth.getUser(token);
  if (ue || !u.user) return res.status(401).json({ error: '다시 로그인해 주세요' });

  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  const { data: own } = await admin.from('sales_reports').select('id, merchant_id').eq('id', reportId).single();
  if (!own || own.merchant_id !== u.user.id) return res.status(404).json({ error: '장사 기록을 찾을 수 없어요' });

  const { data: cached } = await admin.from('insight_results').select('result, engine_version, computed_at').eq('report_id', reportId).maybeSingle();
  if (cached && cached.engine_version === ENGINE_VERSION && Date.now() - Date.parse(cached.computed_at) < CACHE_HOURS * 3600e3) {
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.status(200).json(cached.result);
  }

  const dataset = await loadDataset(admin);
  const engine = buildEngine(dataset, new Date().toISOString().slice(0, 10));
  const plannedMonth = req.query.month !== undefined ? Number(req.query.month) : undefined;
  const startQ = String(req.query.start ?? '');
  const plannedStart = /^\d{4}-\d{2}-\d{2}$/.test(startQ) ? startQ : undefined; // 예약 시작일(예약 기간 기준 예측)
  const plannedDays = req.query.days !== undefined ? Math.min(60, Math.max(1, Number(req.query.days) || 7)) : undefined;
  const result: InsightResult = engine.analyzeReport(reportId, { plannedMonth, plannedStart, plannedDays });

  await admin.from('insight_results').upsert({ report_id: reportId, merchant_id: u.user.id, result, engine_version: ENGINE_VERSION, computed_at: new Date().toISOString() });
  res.setHeader('Cache-Control', 'private, max-age=300');
  return res.status(200).json(result);
}

// DB 행 → 엔진 입력. 열 이름은 supabase/migrations/20261127_sales_analytics.sql 기준
async function loadDataset(db: SupabaseClient): Promise<Dataset> {
  const [reports, days, markets, cats, stalls, events] = await Promise.all([
    db.from('sales_reports').select('*'),
    db.from('sales_report_days').select('*'),
    db.from('market_profiles').select('*'),
    db.from('category_profiles').select('*'),
    db.from('stalls').select('id, market, size_pyeong, position, electricity, water, price_day'),
    db.from('market_events').select('*'),
  ]);
  const byReport = new Map<string, any[]>();
  (days.data ?? []).forEach((d: any) => { const a = byReport.get(d.report_id) ?? []; a.push(d); byReport.set(d.report_id, a); });
  const marketIdByName = new Map((markets.data ?? []).map((m: any) => [m.name as string, m.id as string]));
  return {
    reports: (reports.data ?? []).map((r: any) => ({
      id: r.id, bookingId: r.booking_id, merchantId: r.merchant_id, stallId: r.stall_id, marketId: r.market_id,
      category: r.category, stallFeeTotal: r.stall_fee_total, verification: r.verification, submittedAt: r.submitted_at,
      days: (byReport.get(r.id) ?? []).map((d: any) => ({
        date: d.date, openStartMinute: d.open_start_minute ?? undefined, openMinutes: d.open_minutes,
        customers: d.customers, revenue: d.revenue, cogs: d.cogs, otherCost: d.other_cost, laborCost: d.labor_cost,
        passersby: d.passersby ?? undefined, ageCounts: d.age_counts ?? undefined, foreignShare: d.foreign_share ?? undefined,
        repeatCustomers: d.repeat_customers ?? undefined, soldOutAtMinute: d.sold_out_at_minute ?? undefined, weather: d.weather ?? undefined,
      })),
    })),
    markets: (markets.data ?? []).map((m: any) => ({
      id: m.id, name: m.name, region: m.region, residentAge: m.resident_age, visitorAge: m.visitor_age ?? undefined,
      footfallDaily: m.footfall_daily, dowIndex: m.dow_index, monthIndex: m.month_index, hourlyShare: m.hourly_share ?? undefined,
      touristShare: Number(m.tourist_share), youngShare: m.young_share ?? undefined, newStoreSurvival: m.new_store_survival ?? undefined,
      snsGrowth: m.sns_growth ?? undefined, dessertCafeDensity: m.dessert_cafe_density ?? undefined,
      categoryCounts: m.category_counts ?? {}, avgDailyFee: m.avg_daily_fee,
    })),
    categories: (cats.data ?? []).map((c: any) => ({
      id: c.id, name: c.name, targetAge: c.target_age, trendiness: Number(c.trendiness), foreignAppeal: Number(c.foreign_appeal),
      seasonality: c.seasonality, typicalMargin: Number(c.typical_margin), atvBand: [c.atv_min, c.atv_max] as [number, number],
      agglomeration: c.agglomeration, weatherSensitivity: c.weather_sensitivity ?? undefined,
    })),
    events: (events.data ?? []).map((e: any) => ({
      id: e.id, name: e.name, marketIds: e.market_ids ?? '*', start: e.start_key, end: e.end_key,
      footfall: Number(e.footfall), categoryBoost: e.category_boost ?? undefined, kind: e.kind,
    })),
    stalls: (stalls.data ?? []).map((s: any) => ({
      id: s.id, marketId: marketIdByName.get(s.market) ?? s.market, areaPyeong: Number(s.size_pyeong ?? 2), position: s.position ?? 'main',
      hasPower: s.electricity ?? true, hasWater: s.water ?? false, dailyFee: s.price_day ?? 30000,
    })),
  };
}
