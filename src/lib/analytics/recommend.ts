// 5단계: "B 시장으로 옮기면 몇 % 오를까"와 "같은 업종 사장님들이 옮긴 뒤 얼마나 올랐나"
import { CONFIG } from './config';
import type { ReportStats } from './diagnose';
import { marketEffect, predict, type FittedModel } from './model';
import { clamp, hashSeed, normQuantile, quantile, rng, solve } from './stats';
import type { MarketProfile, NormalizedDay } from './types';

export interface Candidate {
  market: MarketProfile;
  x: number[]; // 후보 자리 공변량(특정 좌판이 없으면 그 시장의 대표 자리)
  dailyFee: number;
  moveCost?: number; // 장비 운반 등 한 번 드는 비용(원)
}

export interface MarketRecommendation {
  marketId: string;
  marketName: string;
  revenueUpliftMedian: number; // 0.2 = +20%
  revenueUpliftInterval: [number, number];
  profitChangePerDay: number; // 원
  profitChangeInterval: [number, number];
  profitUpliftPct?: number; // 현재 이익이 양수일 때만
  probBetter: number; // 하루 이익이 지금보다 클 확률
  score: number; // E[Δπ] − λ·SD[Δπ]
  exploreScore: number; // E[Δπ] + SD[Δπ] (데이터가 적은 시장 탐색용)
  evidence: number; // 비교 시장의 유효 관측 수
  confidence: 'high' | 'medium' | 'low';
  recommended: boolean;
  drivers: { market: number; match: number; stall: number; season: number }; // 로그 기여도
  message: string;
}

/**
 * 같은 사장님(α 동일)이 시장 A → B로 옮길 때
 *   Δ = (β_B − β_A) + (γ_cB − γ_cA) + θ·(x_B − x_A) + ln(월지수_B / 월지수_A)
 *   Var(Δ) = Var(β_B) + Var(β_A) + Var(γ_cB) + Var(γ_cA)         ← 사장님 실력 α는 서로 상쇄
 * 이익은 비선형이라 몬테카를로로 분포를 구한다:
 *   δ ~ N(Δ, Var Δ) + 기간 평균 잡음 N(0, 2σ²/D_eff)
 *   R_B = R_A · e^δ,  m ~ N(m_A, 0.03²)
 *   π_X = R_X · m − 사용료_X − 인건비 − (이동비용 / D)
 * 계절(season.ts, 예약 기간 기준):
 *   R_A = 기록 매출 × P(A, 예약 기간) / P(A, 기록 기간)      ← 비수기 기록을 성수기 예약에 그대로 쓰지 않음
 *   계절 항 = ln( P(B, 예약 기간) / P(A, 예약 기간) )          ← 요일·월·업종 계절·행사까지 시장별로 다름
 */
export function recommendMarkets(args: {
  model: FittedModel;
  current: ReportStats;
  currentX: number[];
  currentMarket: MarketProfile;
  candidates: Candidate[];
  plannedMonth: number;
  plannedDays?: number;
  revenueShift?: number; // P(A, 예약 기간) / P(A, 기록 기간)
  periodIndexOf?: (marketId: string) => number; // P(시장, 예약 기간)
}): MarketRecommendation[] {
  const { model, current: st } = args;
  const D = args.plannedDays ?? 14;
  const Deff = D / (1 + (D - 1) * CONFIG.intraReportCorrelation);
  const pA = predict(model, { merchantId: st.merchantId, marketId: st.marketId, category: st.category, x: args.currentX });
  const zLo = normQuantile((1 - CONFIG.interval) / 2), zHi = -zLo;
  const out: MarketRecommendation[] = [];

  for (const cand of args.candidates) {
    if (cand.market.id === st.marketId) continue;
    const pB = predict(model, { merchantId: st.merchantId, marketId: cand.market.id, category: st.category, x: cand.x });
    const season = args.periodIndexOf
      ? Math.log(args.periodIndexOf(cand.market.id) / Math.max(1e-9, args.periodIndexOf(args.currentMarket.id)))
      : Math.log((cand.market.monthIndex[args.plannedMonth] ?? 1) / (args.currentMarket.monthIndex[args.plannedMonth] ?? 1));
    const drivers = {
      market: pB.parts.market - pA.parts.market,
      match: pB.parts.match - pA.parts.match,
      stall: pB.parts.stall - pA.parts.stall,
      season,
    };
    const delta = drivers.market + drivers.match + drivers.stall + drivers.season;
    const varDelta = pB.partVars.market + pA.partVars.market + pB.partVars.match + pA.partVars.match;
    const sdTotal = Math.sqrt(varDelta + (2 * model.sigma2) / Deff);

    const r = rng(hashSeed(`${st.reportId}:${cand.market.id}`));
    const dpi: number[] = [];
    const ratio: number[] = [];
    const RA = st.revenuePerDay * (args.revenueShift ?? 1); // 예약 기간 기준 지금 시장 매출
    const piA = RA * st.margin - st.feePerDay - st.laborPerDay;
    for (let s = 0; s < CONFIG.mcDraws; s++) {
      const d = delta + sdTotal * r.randn();
      const m = clamp(st.margin + 0.03 * r.randn(), 0.05, 0.95);
      const RB = RA * Math.exp(d);
      const piB = RB * m - cand.dailyFee - st.laborPerDay - (cand.moveCost ?? 0) / D;
      const piA_s = RA * m - st.feePerDay - st.laborPerDay;
      dpi.push(piB - piA_s);
      ratio.push(Math.exp(d) - 1);
    }
    dpi.sort((a, b) => a - b);
    ratio.sort((a, b) => a - b);
    const mean = dpi.reduce((s, v) => s + v, 0) / dpi.length;
    const sd = Math.sqrt(dpi.reduce((s, v) => s + (v - mean) ** 2, 0) / dpi.length);
    const probBetter = dpi.filter((v) => v > 0).length / dpi.length;
    const evidence = (model.beta.get(cand.market.id)?.n ?? 0);
    const width = Math.exp(delta + zHi * Math.sqrt(varDelta)) - Math.exp(delta + zLo * Math.sqrt(varDelta));
    const confidence: MarketRecommendation['confidence'] =
      evidence >= 10 && width < 0.6 ? 'high' : evidence >= CONFIG.minEvidence ? 'medium' : 'low';
    const score = mean - CONFIG.riskAversion * sd;
    const recommended = probBetter >= CONFIG.minProbBetter && score > 0 && confidence !== 'low';
    const med = Math.exp(delta) - 1;
    const lo = quantile(ratio, (1 - CONFIG.interval) / 2), hi = quantile(ratio, 1 - (1 - CONFIG.interval) / 2);
    const p = (v: number) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
    const w = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(Math.round(v / 1000) * 1000).toLocaleString('ko-KR')}원`;
    const msg = confidence === 'low'
      ? `${cand.market.name}에는 아직 쌓인 장사 기록이 적어서 참고용이에요. 비슷한 시장들로 추정하면 하루 매출 ${p(med)} 정도예요.`
      : `${cand.market.name} 쪽으로 자리를 옮기면 하루 매출이 ${p(med)} (예상 범위 ${p(lo)} ~ ${p(hi)}) 달라질 것으로 보여요. 사용료 차이까지 넣으면 하루 이익은 약 ${w(mean)}이고, 지금보다 나을 확률은 ${Math.round(probBetter * 100)}%예요.`;
    out.push({
      marketId: cand.market.id, marketName: cand.market.name,
      revenueUpliftMedian: med, revenueUpliftInterval: [lo, hi],
      profitChangePerDay: mean, profitChangeInterval: [quantile(dpi, 0.1), quantile(dpi, 0.9)],
      profitUpliftPct: piA > 0 ? mean / piA : undefined,
      probBetter, score, exploreScore: mean + sd, evidence, confidence, recommended, drivers, message: msg,
    });
    void marketEffect;
  }
  return out.sort((a, b) => b.score - a.score);
}

export interface MoverStat {
  destinationMarketId: string;
  category: string;
  movers: number;
  controls: number;
  upliftPct: number; // 이중차분 + 평균회귀 보정 후
  interval: [number, number];
  medianProfitChangePerDay?: number;
  method: 'did_rtm' | 'did' | 'before_after';
  message: string;
}

/**
 * "같은 업종 사장님들이 B로 옮긴 뒤 n% 올랐어요"
 * 그냥 옮기기 전후를 비교하면 두 가지 착시가 생긴다.
 *   ① 시간 효과: 그 사이 경기·계절이 바뀜 → 같은 시장에 머문 사장님들의 변화(대조군)를 뺀다(이중차분)
 *   ② 평균회귀: 장사가 유난히 안 된 다음에 옮기는 경향 → 직전 성과의 운(모형 잔차)을 공변량으로 넣는다
 *   Δ_i = ȳ_다음 − ȳ_이전 = δ·[이동함] + ρ·e_이전 + c + u
 *   δ가 보정된 이동 효과. 표시는 e^δ − 1.
 */
export function moverStats(args: {
  model: FittedModel;
  days: NormalizedDay[];
  stats: ReportStats[];
  category: string;
  destinationMarketId: string;
  destinationName: string;
}): MoverStat | null {
  const { model } = args;
  const byReport = new Map<string, NormalizedDay[]>();
  args.days.filter((d) => d.category === args.category).forEach((d) => { const a = byReport.get(d.reportId) ?? []; a.push(d); byReport.set(d.reportId, a); });
  const statsById = new Map(args.stats.map((s) => [s.reportId, s]));
  const reps = [...byReport.entries()].map(([id, ds]) => {
    const wsum = ds.reduce((s, d) => s + d.weight, 0);
    const yBar = ds.reduce((s, d) => s + d.y * d.weight, 0) / Math.max(1e-9, wsum);
    const pred = predict(model, { merchantId: ds[0].merchantId, marketId: ds[0].marketId, category: ds[0].category, x: ds[0].x }).mean;
    return { id, merchant: ds[0].merchantId, market: ds[0].marketId, start: ds.map((d) => d.date).sort()[0], yBar, resid: yBar - pred, w: wsum };
  });
  const byMerchant = new Map<string, typeof reps>();
  reps.forEach((r) => { const a = byMerchant.get(r.merchant) ?? []; a.push(r); byMerchant.set(r.merchant, a); });

  const rows: { mover: number; e: number; d: number; w: number; merchant: string; dProfit?: number }[] = [];
  byMerchant.forEach((list) => {
    list.sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1], next = list[i];
      const isMover = next.market === args.destinationMarketId && prev.market !== args.destinationMarketId;
      const isStayer = next.market === prev.market && next.market !== args.destinationMarketId;
      if (!isMover && !isStayer) continue;
      const sp = statsById.get(prev.id), sn = statsById.get(next.id);
      rows.push({ mover: isMover ? 1 : 0, e: prev.resid, d: next.yBar - prev.yBar, w: Math.min(prev.w, next.w), merchant: next.merchant,
        dProfit: sp && sn ? sn.profitPerDay - sp.profitPerDay : undefined });
    }
  });
  const moverMerchants = new Set(rows.filter((r) => r.mover).map((r) => r.merchant));
  if (moverMerchants.size < CONFIG.kAnonymity) return null; // 개인 특정 방지

  const controls = rows.filter((r) => !r.mover).length;
  let method: MoverStat['method'];
  let cols: ((r: (typeof rows)[number]) => number)[];
  if (controls >= 5 && rows.length >= 10) { method = 'did_rtm'; cols = [() => 1, (r) => r.mover, (r) => r.e]; }
  else if (controls >= 3) { method = 'did'; cols = [() => 1, (r) => r.mover]; }
  else { method = 'before_after'; cols = [(r) => r.mover]; }
  const use = method === 'before_after' ? rows.filter((r) => r.mover) : rows;
  const P = cols.length;
  const XtWX = Array.from({ length: P }, () => new Array(P).fill(0));
  const XtWy = new Array(P).fill(0);
  use.forEach((r) => { const x = cols.map((f) => f(r)); for (let p = 0; p < P; p++) { XtWy[p] += r.w * x[p] * r.d; for (let q = 0; q < P; q++) XtWX[p][q] += r.w * x[p] * x[q]; } });
  for (let p = 0; p < P; p++) XtWX[p][p] += 1e-6;
  const beta = solve(XtWX, XtWy);
  const res = use.map((r) => r.d - cols.reduce((s, f, p) => s + beta[p] * f(r), 0));
  const W = use.reduce((s, r) => s + r.w, 0);
  const s2 = use.reduce((s, r, i) => s + r.w * res[i] ** 2, 0) / Math.max(1e-9, W) * (use.length / Math.max(1, use.length - P));
  const moverIdx = method === 'before_after' ? 0 : 1;
  const e = new Array(P).fill(0); e[moverIdx] = 1;
  const inv = solve(XtWX, e); // (X'WX)^-1 의 해당 열
  const se = Math.sqrt(Math.max(1e-12, s2 * inv[moverIdx]) * (W / Math.max(1, use.length)));
  const delta = beta[moverIdx];
  const z = -normQuantile((1 - CONFIG.interval) / 2);
  const round = (v: number) => (moverMerchants.size < 20 ? Math.round(v * 20) / 20 : Math.round(v * 100) / 100);
  const up = round(Math.exp(delta) - 1);
  const dp = rows.filter((r) => r.mover && r.dProfit !== undefined).map((r) => r.dProfit!).sort((a, b) => a - b);
  const medProfit = dp.length ? quantile(dp, 0.5) : undefined;
  const sign = up >= 0 ? '올랐어요' : '줄었어요';
  return {
    destinationMarketId: args.destinationMarketId, category: args.category,
    movers: moverMerchants.size, controls, upliftPct: up,
    interval: [round(Math.exp(delta - z * se) - 1), round(Math.exp(delta + z * se) - 1)],
    medianProfitChangePerDay: medProfit, method,
    message: `같은 업종 사장님 ${moverMerchants.size}명이 ${args.destinationName}에 자리를 옮긴 뒤, 날씨·요일·시기 영향을 빼고 하루 매출이 평균 ${Math.abs(Math.round(up * 100))}% ${sign}.`,
  };
}
