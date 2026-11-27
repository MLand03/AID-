// 좌판기 장사분석 엔진 진입점
// 사용 예)
//   const engine = buildEngine(dataset, new Date().toISOString().slice(0, 10));
//   const result = engine.analyzeReport(reportId, { plannedStart: '2026-12-19', plannedDays: 7 });
//   const ranking = engine.rankMarkets({ category: 'dessert', plannedStart: '2026-12-19', plannedDays: 7 }); // 예약 전 추천
// 화면에는 result.summary / insights / recommendations / movers 의 문장과 숫자만 보여 준다.
import { CONFIG } from './config';
import { diagnose, reportStats, type Insight, type ReportStats } from './diagnose';
import { customerAgeOf, fitScore, marketSimilarity, marketVisitorAge, trendIndices, type FitBreakdown } from './fit';
import { fitModel, predict, type FittedModel } from './model';
import { normalizeReport, stallCovariates } from './normalize';
import { moverStats, recommendMarkets, type Candidate, type MarketRecommendation, type MoverStat } from './recommend';
import { measuredSeasonMessage, monthJoint, periodIndex, seasonContext, seasonIndex, dateRange, type SeasonContext } from './season';
import { dateMonth, mean, normQuantile, robustZ } from './stats';
import type { AgeDist, CategoryProfile, Dataset, MarketProfile, NormalizedDay, StallProfile } from './types';

export * from './types';
export { seasonContext, periodIndex, seasonIndex, eventsOn, monthJoint } from './season';
export type { SeasonContext } from './season';
export type { Insight } from './diagnose';
export type { MarketRecommendation, MoverStat } from './recommend';
export type { FitBreakdown } from './fit';
export { CONFIG } from './config';

export interface InsightResult {
  reportId: string;
  summary: {
    revenuePerDay: number; profitPerDay: number; customersPerDay: number; atv: number;
    margin: number; conversion: number; lostSalesPerDay: number; breakEvenCustomers: number;
  };
  fit: FitBreakdown;
  percentiles: Record<string, number>;
  insights: Insight[];
  recommendations: MarketRecommendation[]; // 옮기면 좋은 시장(추천 기준 통과분)
  explore: MarketRecommendation[]; // 기록은 적지만 가능성이 큰 시장(참고용)
  movers: MoverStat[];
  season: SeasonSummary;
  notes: string[]; // 화면 하단 안내 문구
}

/** 계절성 요약: 기록이 언제 측정됐고, 예약할 기간엔 얼마나 될지 */
export interface SeasonSummary {
  measured: SeasonContext;
  measuredMessage: string; // "이번 기록은 비수기인 11월에 측정됐어요…"
  planned: SeasonContext;
  plannedStart: string;
  plannedDays: number;
  plannedRevenuePerDay: number; // 예약 기간 기준 지금 시장 하루 매출 예상
  plannedProfitPerDay: number;
  plannedChange: number; // 기록 대비 (0.2 = +20%)
  plannedMessage: string;
}

export interface MarketRanking {
  marketId: string;
  marketName: string;
  fit: FitBreakdown;
  revenuePerDay: number; // 처음 오는 보통 사장님 기준 예약 기간 하루 매출 예상(중앙값)
  revenueInterval: [number, number]; // 80%
  profitPerDay: number; // 업종 평균 마진 − 대표 자리 사용료
  season: SeasonContext;
  evidence: number;
  reasons: string[];
}

export interface RankOptions {
  category: string;
  plannedStart?: string; // YYYY-MM-DD
  plannedMonth?: number; // plannedStart 없을 때(그 달 1일부터)
  plannedDays?: number; // 기본 7일
  customerAge?: AgeDist;
  areaPyeong?: number;
}

export interface Engine {
  model: FittedModel;
  days: NormalizedDay[];
  stats: ReportStats[];
  visitorAge: Map<string, AgeDist>;
  trend: Map<string, number>;
  analyzeReport(reportId: string, opts?: { plannedStart?: string; plannedMonth?: number; plannedDays?: number; candidateMarketIds?: string[] }): InsightResult;
  rankMarkets(opts: RankOptions): MarketRanking[];
}

const won = (v: number) => {
  const r = Math.round(v / 1000) * 1000;
  return Math.abs(r) >= 10000 ? `${(r / 10000).toFixed(1).replace(/\.0$/, '')}만 원` : `${r.toLocaleString('ko-KR')}원`;
};
const signedPct = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(Math.round(v * 100))}%`;
const md = (d: string) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`;

/** plannedStart 없으면: plannedMonth 의 1일(분석 시점 이후 가장 가까운 해) → 그것도 없으면 기록 기간 그대로 */
function plannedDatesOf(now: string, measured: string[], opts: { plannedStart?: string; plannedMonth?: number; plannedDays?: number }): string[] {
  const D = opts.plannedDays ?? measured.length;
  if (opts.plannedStart) return dateRange(opts.plannedStart, D);
  if (opts.plannedMonth !== undefined) {
    let y = Number(now.slice(0, 4));
    if (opts.plannedMonth < dateMonth(now)) y += 1;
    return dateRange(`${y}-${String(opts.plannedMonth + 1).padStart(2, '0')}-01`, D);
  }
  return measured;
}

export function buildEngine(ds: Dataset, now: string): Engine {
  const markets = new Map(ds.markets.map((m) => [m.id, m]));
  const stalls = new Map(ds.stalls.map((s) => [s.id, s]));
  const cats = new Map(ds.categories.map((c) => [c.id, c]));

  const visitorAge = new Map(ds.markets.map((m) => [m.id, marketVisitorAge(m, ds.reports)]));
  const trend = trendIndices(ds.markets, visitorAge);
  const similarity = marketSimilarity(ds.markets, visitorAge, trend);

  // 모형 사전평균에 쓰는 적합도: 계절 항은 12개월 평균
  const fitCache = new Map<string, number>();
  const fitOf = (c: string, m: string) => {
    const key = `${c}|${m}`;
    if (fitCache.has(key)) return fitCache.get(key)!;
    const cat = cats.get(c), mk = markets.get(m);
    if (!cat || !mk) return 0.5;
    const v = mean(Array.from({ length: 12 }, (_, mo) => fitScore({ category: cat, market: mk, visitorAge: visitorAge.get(m)!, trendIndex: trend.get(m) ?? 0.5, month: mo }).total));
    fitCache.set(key, v);
    return v;
  };

  const normalizeAll = () => ds.reports.flatMap((r) => {
    const market = markets.get(r.marketId), stall = stalls.get(r.stallId);
    if (!market || !stall) return [];
    return normalizeReport(r, { market, stall, category: cats.get(r.category), now, events: ds.events });
  });

  let days = normalizeAll();
  let model = fitModel(days, { similarity, fitOf });

  // 2차 패스: 모형과 크게 어긋나는 보고서(입력 실수·허위 의심)는 가중치를 낮추고 다시 맞춘다
  const reportIds = [...new Set(days.map((d) => d.reportId))];
  const resid = reportIds.map((id) => {
    const ds_ = days.filter((d) => d.reportId === id);
    const p = predict(model, { merchantId: ds_[0].merchantId, marketId: ds_[0].marketId, category: ds_[0].category, x: ds_[0].x }).mean;
    return mean(ds_.map((d) => d.y)) - p;
  });
  const rz = robustZ(resid);
  const suspicious = new Set(reportIds.filter((_, i) => Math.abs(rz[i]) > 4));
  if (suspicious.size) {
    days = days.map((d) => (suspicious.has(d.reportId) ? { ...d, weight: d.weight * 0.3, flags: [...d.flags, 'suspicious_report'] } : d));
    model = fitModel(days, { similarity, fitOf });
  }

  // 3차: 분산 보정. 백피팅의 조건부 사후분산은 다른 효과의 불확실성(특히 궁합이 사장님 실력에
  // 섞여 들어가는 부분)을 빼먹어 구간이 좁게 나온다. 실제로 시장을 옮긴 사례를 빼 두고 맞춰 본다.
  //   E[(Δ_관측 − Δ_예측)²] = c²·V_구조 + V_잡음   →   c² = (평균 제곱오차 − 평균 V_잡음) / 평균 V_구조
  model.varInflation = calibrate(days, model, { similarity, fitOf });

  const byReport = new Map<string, NormalizedDay[]>();
  days.forEach((d) => { const a = byReport.get(d.reportId) ?? []; a.push(d); byReport.set(d.reportId, a); });
  const stats = [...byReport.values()].map(reportStats);

  const representativeStall = (marketId: string, like: StallProfile): StallProfile => {
    const inMarket = ds.stalls.filter((s) => s.marketId === marketId);
    if (!inMarket.length) {
      const m = markets.get(marketId)!;
      return { ...like, id: `virtual-${marketId}`, marketId, position: 'main', dailyFee: m.avgDailyFee };
    }
    return inMarket.reduce((a, b) => (Math.abs(b.areaPyeong - like.areaPyeong) < Math.abs(a.areaPyeong - like.areaPyeong) ? b : a));
  };

  return {
    model, days, stats, visitorAge, trend,
    analyzeReport(reportId, opts = {}) {
      const target = byReport.get(reportId);
      if (!target?.length) throw new Error(`장사 기록을 찾을 수 없어요: ${reportId}`);
      const report = ds.reports.find((r) => r.id === reportId)!;
      const market = markets.get(report.marketId)!;
      const stall = stalls.get(report.stallId)!;
      const category = cats.get(report.category);
      const customerAge = customerAgeOf(report);
      const measuredDates = target.map((d) => d.date);
      const plannedDates = plannedDatesOf(now, measuredDates, opts);
      const month = dateMonth(plannedDates[0]);
      const ev = ds.events;
      const seasonVal = mean(plannedDates.map((d) => seasonIndex(market, category, d, ev)));
      const fit = category
        ? fitScore({ category, market, visitorAge: visitorAge.get(market.id)!, trendIndex: trend.get(market.id) ?? 0.5, month, customerAge, seasonValue: seasonVal })
        : { age: 0.5, trend: 0.5, competition: 0.5, season: 0.5, tourist: 0.5, total: 0.5 };
      // 예약 기간 기준 보정: 같은 시장이라도 비수기 기록 → 성수기 예약이면 매출이 달라짐
      const pIdx = (m: MarketProfile) => periodIndex(m, category, plannedDates, ev);
      const revenueShift = pIdx(market) / Math.max(1e-9, periodIndex(market, category, measuredDates, ev));

      const dg = diagnose({ target, allStats: stats, model, stall, category, fit, visitorAge: visitorAge.get(market.id)!, customerAge });

      const candIds = opts.candidateMarketIds ?? ds.markets.map((m) => m.id);
      const candidates: Candidate[] = candIds.filter((id) => id !== market.id && markets.has(id)).map((id) => {
        const s = representativeStall(id, stall);
        return { market: markets.get(id)!, x: stallCovariates(s, 0), dailyFee: s.dailyFee };
      });
      const recs = recommendMarkets({
        model, current: dg.stats, currentX: stallCovariates(stall, 0), currentMarket: market,
        candidates, plannedMonth: month, plannedDays: plannedDates.length,
        revenueShift, periodIndexOf: (id) => pIdx(markets.get(id)!),
      });
      const recommended = recs.filter((r) => r.recommended).slice(0, 3);
      const explore = recs.filter((r) => r.confidence === 'low').sort((a, b) => b.exploreScore - a.exploreScore).slice(0, 2);

      const movers = recommended
        .map((r) => moverStats({ model, days, stats, category: report.category, destinationMarketId: r.marketId, destinationName: r.marketName }))
        .filter((m): m is MoverStat => m !== null);

      const notes = ['예상 수치는 지금까지 쌓인 장사 기록으로 계산한 추정이에요. 실제 결과는 달라질 수 있어요.'];
      if (target.some((d) => d.flags.includes('suspicious_report'))) notes.push('입력값 일부가 비슷한 사례와 많이 달라서 분석에 덜 반영했어요. 숫자를 다시 확인해 주세요.');
      if (!customerAge) notes.push('손님 연령대를 입력하면 손님층 분석이 더 정확해져요.');
      if (!report.days.some((d) => d.passersby !== undefined)) notes.push('지나간 사람 수를 세어 입력하면 전환율 분석이 더 정확해져요.');

      const st = dg.stats;
      const measured = seasonContext(market, category, measuredDates, ev);
      const planned = seasonContext(market, category, plannedDates, ev);
      const plannedRevenue = st.revenuePerDay * revenueShift;
      const plannedProfit = plannedRevenue * st.margin - st.feePerDay - st.laborPerDay;
      const samePeriod = plannedDates[0] === measuredDates[0] && plannedDates.length === measuredDates.length;
      const plannedMessage = samePeriod
        ? `다음에도 비슷한 시기에 예약하면 하루 매출은 지금과 비슷한 ${won(plannedRevenue)} 정도로 예상돼요.`
        : `예약하실 ${md(plannedDates[0])}부터 ${plannedDates.length}일 기준으로는 하루 매출 약 ${won(plannedRevenue)} (지금 기록 대비 ${signedPct(revenueShift - 1)}), 하루 이익 약 ${won(plannedProfit)}으로 예상돼요.${planned.events.length ? ` ${planned.events.join(', ')} 기간이 겹쳐요.` : ''}`;
      const season: SeasonSummary = {
        measured, measuredMessage: measuredSeasonMessage(measured), planned,
        plannedStart: plannedDates[0], plannedDays: plannedDates.length,
        plannedRevenuePerDay: plannedRevenue, plannedProfitPerDay: plannedProfit, plannedChange: revenueShift - 1, plannedMessage,
      };
      if (measured.label !== 'normal') notes.unshift(season.measuredMessage);
      // 비수기에 예약하려는 경우: 이 시장·업종 성수기로 옮기면 얼마나 다른지
      if (category && planned.label === 'off') {
        const joint = monthJoint(market, category);
        const peakM = joint.indexOf(Math.max(...joint));
        const y = Number(plannedDates[0].slice(0, 4)) + (peakM < month ? 1 : 0);
        const peakDates = dateRange(`${y}-${String(peakM + 1).padStart(2, '0')}-08`, plannedDates.length);
        const gain = pIdx(market) > 0 ? periodIndex(market, category, peakDates, ev) / pIdx(market) - 1 : 0;
        if (gain > 0.15) dg.insights.push({ kind: 'improve', code: 'season_timing', title: '예약 시기를 바꾸면 더 팔 수 있어요',
          message: `예약하실 기간은 이 시장·업종의 비수기예요. 이 시장에서 ${category.name}은 ${planned.peakMonths.map((m) => `${m + 1}월`).join('·')}에 가장 잘 되고, 같은 길이로 ${peakM + 1}월에 예약하면 하루 매출이 약 ${signedPct(gain)} 높을 것으로 보여요.`,
          impactWonPerDay: plannedRevenue * gain * st.margin, priority: plannedRevenue * gain * st.margin });
      }
      if (measured.label === 'off' && placeIsGood(dg.placePerformance)) dg.insights.unshift({ kind: 'strength', code: 'season_resilient', title: '비수기인데도 선방했어요',
        message: `손님이 적은 시기였는데도, 시기 영향을 빼고 보면 같은 업종이 이 자리에서 보통 내는 성과보다 ${signedPct(Math.exp(dg.placePerformance) - 1)}였어요. 성수기엔 더 기대할 만해요.`, priority: 4 });
      return {
        reportId,
        summary: {
          revenuePerDay: st.revenuePerDay, profitPerDay: st.profitPerDay,
          customersPerDay: st.atv > 0 ? st.revenuePerDay / st.atv : 0,
          atv: st.atv, margin: st.margin, conversion: st.conversion,
          lostSalesPerDay: st.lostPerDay, breakEvenCustomers: st.breakEvenCustomers,
        },
        fit, percentiles: dg.percentiles, insights: dg.insights,
        recommendations: recommended, explore, movers, season, notes,
      };
    },

    rankMarkets(o) {
      const category = cats.get(o.category);
      const now0 = now;
      const dates = plannedDatesOf(now0, [now0], { plannedStart: o.plannedStart, plannedMonth: o.plannedMonth ?? (o.plannedStart ? undefined : dateMonth(now0)), plannedDays: o.plannedDays ?? 7 });
      const month = dateMonth(dates[0]);
      const ev = ds.events;
      const Deff = dates.length / (1 + (dates.length - 1) * CONFIG.intraReportCorrelation);
      const z = -normQuantile((1 - CONFIG.interval) / 2);
      const like: StallProfile = { id: 'like', marketId: '', areaPyeong: o.areaPyeong ?? 2, position: 'main', hasPower: true, hasWater: false, dailyFee: 0 };
      return ds.markets.map((m): MarketRanking => {
        const s = representativeStall(m.id, like);
        const seasonVal = mean(dates.map((d) => seasonIndex(m, category, d, ev)));
        const fit = category
          ? fitScore({ category, market: m, visitorAge: visitorAge.get(m.id)!, trendIndex: trend.get(m.id) ?? 0.5, month, customerAge: o.customerAge, seasonValue: seasonVal })
          : { age: 0.5, trend: 0.5, competition: 0.5, season: 0.5, tourist: 0.5, total: 0.5 };
        const p = predict(model, { marketId: m.id, category: o.category, x: stallCovariates(s, 0) });
        const idx = periodIndex(m, category, dates, ev);
        const sd = Math.sqrt(p.variance + model.sigma2 / Deff);
        const rev = Math.exp(p.mean) * idx;
        const margin = category?.typicalMargin ?? 0.5;
        const sc = seasonContext(m, category, dates, ev);
        return {
          marketId: m.id, marketName: m.name, fit,
          revenuePerDay: rev, revenueInterval: [Math.exp(p.mean - z * sd) * idx, Math.exp(p.mean + z * sd) * idx],
          profitPerDay: rev * margin - s.dailyFee, season: sc, evidence: model.beta.get(m.id)?.n ?? 0,
          reasons: rankReasons(fit, sc, m, category),
        };
      }).sort((a, b) => b.profitPerDay - a.profitPerDay);
    },
  };
}

const placeIsGood = (v: number) => v > 0.05;

function rankReasons(fit: FitBreakdown, sc: SeasonContext, m: MarketProfile, c?: CategoryProfile): string[] {
  const LABEL: Record<string, string> = { age: '손님 연령', trend: '트렌드', competition: '경쟁', season: '계절', tourist: '관광객' };
  const keys = ['age', 'trend', 'competition', 'season', 'tourist'] as const;
  const sorted = [...keys].sort((a, b) => fit[b] - fit[a]);
  const out = sorted.slice(0, 2).map((k) => `▲ ${LABEL[k]} ${Math.round(fit[k] * 100)}점`);
  const worst = sorted[sorted.length - 1];
  if (fit[worst] < 0.6) out.push(`▼ ${LABEL[worst]} ${Math.round(fit[worst] * 100)}점${worst === 'competition' && c ? ` (같은 업종 ${m.categoryCounts[c.id] ?? 0}곳)` : ''}`);
  if (sc.events.length) out.push(`📅 ${sc.events.join(', ')} 기간`);
  else if (sc.label === 'peak') out.push('📅 이 시장 성수기');
  else if (sc.label === 'off') out.push(`📅 비수기 (성수기 ${sc.peakMonths.map((x) => `${x + 1}월`).join('·')})`);
  return out;
}

function calibrate(days: NormalizedDay[], full: FittedModel, ctx: Parameters<typeof fitModel>[1]): number {
  const K = CONFIG.calibrationFolds;
  if (!K) return 1;
  type Rep = { id: string; merchant: string; market: string; category: string; start: string; yBar: number; nEff: number; x: number[] };
  const reps = new Map<string, Rep>();
  const grouped = new Map<string, NormalizedDay[]>();
  days.forEach((d) => { const a = grouped.get(d.reportId) ?? []; a.push(d); grouped.set(d.reportId, a); });
  grouped.forEach((g, id) => {
    const n = g.length;
    reps.set(id, { id, merchant: g[0].merchantId, market: g[0].marketId, category: g[0].category, start: g.map((d) => d.date).sort()[0],
      yBar: mean(g.map((d) => d.y)), nEff: n / (1 + (n - 1) * CONFIG.intraReportCorrelation), x: g[Math.floor(n / 2)].x });
  });
  // 검증 대상: 같은 사장님이 다른 시장에서 낸 더 이른 기록이 있는 보고서
  const byMerchant = new Map<string, Rep[]>();
  reps.forEach((r) => { const a = byMerchant.get(r.merchant) ?? []; a.push(r); byMerchant.set(r.merchant, a); });
  const targets: { test: Rep; base: Rep }[] = [];
  byMerchant.forEach((list) => {
    list.sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < list.length; i++) {
      const base = [...list.slice(0, i)].reverse().find((r) => r.market !== list[i].market);
      if (base) targets.push({ test: list[i], base });
    }
  });
  if (targets.length < 20) return Math.max(1, full.varInflation);
  const sq: number[] = [], vNoise: number[] = [], vStruct: number[] = [];
  for (let f = 0; f < K; f++) {
    const fold = targets.filter((_, i) => i % K === f);
    const held = new Set(fold.map((t) => t.test.id));
    const m = fitModel(days.filter((d) => !held.has(d.reportId)), ctx);
    for (const { test, base } of fold) {
      const pA = predict(m, { merchantId: base.merchant, marketId: base.market, category: base.category, x: base.x });
      const pB = predict(m, { merchantId: test.merchant, marketId: test.market, category: test.category, x: test.x });
      sq.push((test.yBar - base.yBar - (pB.mean - pA.mean)) ** 2);
      vNoise.push(m.sigma2 / test.nEff + m.sigma2 / base.nEff);
      vStruct.push(pB.partVars.market + pA.partVars.market + pB.partVars.match + pA.partVars.match);
    }
  }
  const trim = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const c = Math.floor(s.length * 0.05); return mean(s.slice(c, s.length - c)); };
  const c2 = (trim(sq) / 0.79 - mean(vNoise)) / Math.max(1e-9, mean(vStruct));
  return Math.max(1, c2);
}

export { CONFIG as ANALYTICS_CONFIG };
void CONFIG;
