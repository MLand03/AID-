// 2단계: 시장 특성과 업종(또는 내 손님층)이 얼마나 맞는지 0~1 점수로 계산
import { CONFIG } from './config';
import { clamp, jsd, mean, mixDist, normCdf, normalizeDist } from './stats';
import { AGE_BUCKETS, type AgeDist, type CategoryProfile, type MarketProfile, type SalesReport } from './types';

/**
 * 시장 방문객 연령 추정(디리클레 평활):
 *   prior = 0.6·주민 연령 + 0.4·방문객 조사(있으면)
 *   q_m = (Σ 보고된 손님 수 + a·prior) / (N + a)
 */
export function marketVisitorAge(market: MarketProfile, reports: SalesReport[]): AgeDist {
  const prior = market.visitorAge ? mixDist([[market.residentAge, 0.4], [market.visitorAge, 0.6]]) : normalizeDist(market.residentAge);
  const counts: Record<string, number> = {};
  let N = 0;
  for (const r of reports) {
    if (r.marketId !== market.id) continue;
    for (const d of r.days) for (const k of AGE_BUCKETS) { const c = d.ageCounts?.[k] ?? 0; counts[k] = (counts[k] ?? 0) + c; N += c; }
  }
  const a = CONFIG.dirichletPrior;
  const out = {} as AgeDist;
  for (const k of AGE_BUCKETS) out[k] = ((counts[k] ?? 0) + a * prior[k]) / (N + a);
  return normalizeDist(out);
}

export function customerAgeOf(report: SalesReport): AgeDist | undefined {
  const c: Partial<AgeDist> = {};
  let N = 0;
  for (const d of report.days) for (const k of AGE_BUCKETS) { const v = d.ageCounts?.[k] ?? 0; c[k] = (c[k] ?? 0) + v; N += v; }
  return N >= 10 ? normalizeDist(c) : undefined;
}

/**
 * 트렌드 지수 T_m ∈ [0,1]: 시장들 사이에서 표준화한 뒤 가중합 → 정규 CDF
 *   z = 0.4·z(20~39 비율) + 0.2·z(신규 점포 생존율) + 0.2·z(SNS 증가율) + 0.2·z(디저트·카페 밀도)
 */
export function trendIndices(markets: MarketProfile[], visitorAge: Map<string, AgeDist>): Map<string, number> {
  const feats = markets.map((m) => {
    const q = visitorAge.get(m.id) ?? normalizeDist(m.residentAge);
    return [m.youngShare ?? q['20s'] + q['30s'], m.newStoreSurvival, m.snsGrowth, m.dessertCafeDensity] as (number | undefined)[];
  });
  const w = [0.4, 0.2, 0.2, 0.2];
  const zs = w.map((_, j) => {
    const vals = feats.map((f) => f[j]).filter((v): v is number => v !== undefined);
    const mu = mean(vals);
    const sd = Math.sqrt(mean(vals.map((v) => (v - mu) ** 2))) || 1;
    return feats.map((f) => (f[j] === undefined ? 0 : (f[j]! - mu) / sd));
  });
  const out = new Map<string, number>();
  markets.forEach((m, i) => {
    let z = 0, ws = 0;
    w.forEach((wj, j) => { if (feats[i][j] !== undefined) { z += wj * zs[j][i]; ws += wj; } });
    out.set(m.id, normCdf(ws > 0 ? z / ws : 0));
  });
  return out;
}

export interface FitBreakdown {
  age: number; trend: number; competition: number; season: number; tourist: number; total: number;
}

/**
 * 종합 적합도 = 가중 기하평균  exp(Σ w_k · ln(max(ε, fit_k)))
 *   age   = 1 − JSD(목표 손님 연령, 시장 방문객 연령)
 *   trend = exp(−(τ_업종 − T_시장)² / 2σ²)
 *   competition = exp(−φ · max(0, 동일 업종 수 − 골목 효과 한도))
 *   season = S(예약 기간) / max_월(시장 월지수 × 업종 계절지수)   S = 시장 월지수 × 업종 계절지수 × 행사배수 (season.ts)
 *            업종 계절만 쓰면 모든 시장 점수가 같아져서 시장 비교가 안 되므로 시장 월지수를 곱함
 *   tourist = 1 − |외국인 선호도 − 관광객 비율|
 */
export function fitScore(args: {
  category: CategoryProfile;
  market: MarketProfile;
  visitorAge: AgeDist;
  trendIndex: number;
  month: number;
  customerAge?: AgeDist; // 사장님 본인 손님층이 있으면 업종 기본값 대신 사용
  seasonValue?: number; // 예약 기간 평균 S(행사 포함). 없으면 그 달의 월 결합 지수
}): FitBreakdown {
  const { category: c, market: m } = args;
  const target = args.customerAge ? mixDist([[args.customerAge, 0.7], [c.targetAge, 0.3]]) : c.targetAge;
  const age = 1 - jsd(target, args.visitorAge);
  const trend = Math.exp(-((c.trendiness - args.trendIndex) ** 2) / (2 * CONFIG.trendSigma ** 2));
  const k = m.categoryCounts[c.id] ?? 0;
  const competition = Math.exp(-CONFIG.competitionDecay * Math.max(0, k - c.agglomeration));
  const joint = c.seasonality.map((v, i) => v * (m.monthIndex[i] ?? 1));
  const season = clamp((args.seasonValue ?? joint[args.month] ?? 1) / Math.max(...joint), 0, 1);
  const tourist = 1 - Math.abs(c.foreignAppeal - m.touristShare);
  const W = CONFIG.fitWeights;
  const lg = (v: number) => Math.log(Math.max(0.02, clamp(v, 0, 1)));
  const total = Math.exp(W.age * lg(age) + W.trend * lg(trend) + W.competition * lg(competition) + W.season * lg(season) + W.tourist * lg(tourist));
  return { age, trend, competition, season, tourist, total };
}

/**
 * 시장 유사도: 특성 벡터를 표준화한 뒤 가우시안 커널  s = exp(−d² / 2h²)
 * 특성: 방문객 연령 6칸, 관광객 비율, ln(방문객 수), 트렌드 지수, ln(평균 사용료)
 */
export function marketSimilarity(markets: MarketProfile[], visitorAge: Map<string, AgeDist>, trend: Map<string, number>): Map<string, Map<string, number>> {
  const raw = markets.map((m) => {
    const q = visitorAge.get(m.id)!;
    return [...AGE_BUCKETS.map((k) => q[k] * 2), m.touristShare, Math.log(m.footfallDaily), trend.get(m.id) ?? 0.5, Math.log(m.avgDailyFee)];
  });
  const dim = raw[0]?.length ?? 0;
  const mu = Array.from({ length: dim }, (_, j) => mean(raw.map((r) => r[j])));
  const sd = Array.from({ length: dim }, (_, j) => Math.sqrt(mean(raw.map((r) => (r[j] - mu[j]) ** 2))) || 1);
  const z = raw.map((r) => r.map((v, j) => (v - mu[j]) / sd[j]));
  const h = CONFIG.similarityBandwidth * Math.sqrt(dim);
  const out = new Map<string, Map<string, number>>();
  markets.forEach((a, i) => {
    const row = new Map<string, number>();
    markets.forEach((b, j) => {
      if (i === j) return;
      const d2 = z[i].reduce((s, v, k) => s + (v - z[j][k]) ** 2, 0);
      row.set(b.id, Math.exp(-d2 / (2 * h * h)));
    });
    out.set(a.id, row);
  });
  return out;
}
