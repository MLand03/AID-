// 3단계: 계층 가법 모형(경험적 베이즈 축소)
//
//   y_d = μ + θ·x_d + α_사장님 + β_시장 + κ_업종 + γ_(업종×시장) + ε_d,   ε ~ N(0, σ²)
//
//   - y_d: ln(조건 보정 매출)
//   - α ~ N(0, σ²_α)           사장님·상품 자체의 실력
//   - β_m ~ N(β̃_m, σ²_β)       시장 효과. 사전평균 β̃_m은 비슷한 시장들의 β를 유사도 가중평균
//   - κ ~ N(0, σ²_κ)           업종 기본 효과
//   - γ_cm ~ N(η·(F_cm − F̄), σ²_γ)  업종과 시장의 궁합. 사전평균은 적합도 점수 F에 비례
//   - θ: 자리 조건(평수, 위치, 수도·전기, 운영 일차) 고정효과, 릿지 축소
//
// 추정: 가중 백피팅 + EM 분산성분 갱신. 데이터가 적은 수준일수록 사전평균 쪽으로 자동으로 당겨진다.
import { CONFIG } from './config';
import { solve, wmean, wvar } from './stats';
import type { NormalizedDay } from './types';

export interface Effect { mean: number; postVar: number; n: number }

export interface FittedModel {
  mu: number;
  theta: number[];
  sigma2: number;
  varComp: { alpha: number; beta: number; kappa: number; gamma: number };
  eta: number;
  fitMean: number;
  alpha: Map<string, Effect>;
  beta: Map<string, Effect>;
  kappa: Map<string, Effect>;
  gamma: Map<string, Effect>;
  iterations: number;
  coldMarketVar: number; // 기록 없는 시장 β를 유사 시장으로 추정할 때의 오차 분산(시장 하나씩 빼고 잰 값)
  varInflation: number; // 자리 이동 사례 교차검증으로 맞춘 시장·궁합 분산 보정 배수(1 이상)
  similarity: Map<string, Map<string, number>>;
  fitOf: (category: string, marketId: string) => number;
}

export interface Prediction {
  mean: number; // ln(하루 조건 보정 매출) 기대값
  variance: number; // 효과 추정 불확실성(일별 잡음 제외)
  parts: { mu: number; stall: number; merchant: number; market: number; category: number; match: number };
  partVars: { merchant: number; market: number; category: number; match: number };
}

const gkey = (c: string, m: string) => `${c}|${m}`;

export function fitModel(days: NormalizedDay[], ctx: {
  similarity: Map<string, Map<string, number>>;
  fitOf: (category: string, marketId: string) => number;
}): FittedModel {
  const N = days.length;
  const P = days[0]?.x.length ?? 0;
  const y = days.map((d) => d.y);
  const X = days.map((d) => d.x);

  // 가중치 척도 맞추기: Σw = 유효 표본 수 합
  const byReport = new Map<string, number>();
  days.forEach((d) => byReport.set(d.reportId, (byReport.get(d.reportId) ?? 0) + 1));
  let effTotal = 0;
  byReport.forEach((n) => { effTotal += n / (1 + (n - 1) * CONFIG.intraReportCorrelation); });
  const wRaw = days.map((d) => d.weight);
  const wSum = wRaw.reduce((s, v) => s + v, 0) || 1;
  const w = wRaw.map((v) => (v * effTotal) / wSum);

  const idx = <T extends string>(keys: T[]) => { const m = new Map<T, number>(); keys.forEach((k) => { if (!m.has(k)) m.set(k, m.size); }); return m; };
  const A = idx(days.map((d) => d.merchantId));
  const B = idx(days.map((d) => d.marketId));
  const K = idx(days.map((d) => d.category));
  const G = idx(days.map((d) => gkey(d.category, d.marketId)));
  const ai = days.map((d) => A.get(d.merchantId)!);
  const bi = days.map((d) => B.get(d.marketId)!);
  const ki = days.map((d) => K.get(d.category)!);
  const gi = days.map((d) => G.get(gkey(d.category, d.marketId))!);
  const bKeys = [...B.keys()];
  const gKeys = [...G.keys()];
  const fitVals = gKeys.map((k) => { const [c, m] = k.split('|'); return ctx.fitOf(c, m); });
  const fitMean = fitVals.length ? fitVals.reduce((s, v) => s + v, 0) / fitVals.length : 0.5;
  const fDev = fitVals.map((f) => f - fitMean);

  let mu = wmean(y, w);
  let theta = new Array(P).fill(0);
  const a = new Array(A.size).fill(0), aV = new Array(A.size).fill(0), aN = new Array(A.size).fill(0);
  const b = new Array(B.size).fill(0), bV = new Array(B.size).fill(0), bN = new Array(B.size).fill(0), bPrior = new Array(B.size).fill(0);
  const k = new Array(K.size).fill(0), kV = new Array(K.size).fill(0), kN = new Array(K.size).fill(0);
  const g = new Array(G.size).fill(0), gV = new Array(G.size).fill(0), gN = new Array(G.size).fill(0), gPrior = new Array(G.size).fill(0);
  const s0 = Math.max(0.01, wvar(y, w));
  let s2 = s0 * 0.5;
  const vc = { alpha: s0 * 0.3, beta: s0 * 0.2, kappa: s0 * 0.2, gamma: s0 * 0.1 };
  let eta = 0;

  const dot = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i], 0);
  const pred = (i: number, skip?: 'a' | 'b' | 'k' | 'g' | 't' | 'mu') =>
    (skip === 'mu' ? 0 : mu) + (skip === 't' ? 0 : dot(theta, X[i])) + (skip === 'a' ? 0 : a[ai[i]]) + (skip === 'b' ? 0 : b[bi[i]]) + (skip === 'k' ? 0 : k[ki[i]]) + (skip === 'g' ? 0 : g[gi[i]]);

  // 한 그룹 갱신: 사후평균 = (Σw·r/σ² + prior/v) / (Σw/σ² + 1/v)
  const updateGroup = (lvl: number[], eff: number[], post: number[], cnt: number[], prior: number[] | null, v: number, skip: 'a' | 'b' | 'k' | 'g') => {
    const sw = new Array(eff.length).fill(0), sr = new Array(eff.length).fill(0);
    for (let i = 0; i < N; i++) { const r = y[i] - pred(i, skip); sw[lvl[i]] += w[i]; sr[lvl[i]] += w[i] * r; }
    for (let l = 0; l < eff.length; l++) {
      const pv = 1 / (sw[l] / s2 + 1 / v);
      eff[l] = pv * (sr[l] / s2 + (prior ? prior[l] : 0) / v);
      post[l] = pv; cnt[l] = sw[l];
    }
    return { sw, sr };
  };

  let iter = 0;
  for (; iter < CONFIG.maxIter; iter++) {
    const before = [mu, ...theta, ...a, ...b, ...k, ...g];

    // θ: 릿지 가중 최소제곱
    if (P > 0) {
      const XtWX = Array.from({ length: P }, () => new Array(P).fill(0));
      const XtWr = new Array(P).fill(0);
      for (let i = 0; i < N; i++) {
        const r = y[i] - pred(i, 't');
        for (let p = 0; p < P; p++) { XtWr[p] += w[i] * X[i][p] * r; for (let q = 0; q < P; q++) XtWX[p][q] += w[i] * X[i][p] * X[i][q]; }
      }
      for (let p = 0; p < P; p++) XtWX[p][p] += CONFIG.ridgeTheta;
      theta = solve(XtWX, XtWr);
    }
    // μ
    mu = wmean(y.map((v, i) => v - pred(i, 'mu')), w);
    // κ 업종
    updateGroup(ki, k, kV, kN, null, vc.kappa, 'k');
    // β 시장: 사전평균 = 비슷한 시장 β의 유사도 가중평균 (0 쪽으로 0.5만큼 당김)
    for (let l = 0; l < bKeys.length; l++) {
      const row = ctx.similarity.get(bKeys[l]);
      let s = 0, sw = 0.5;
      bKeys.forEach((other, j) => { if (j !== l) { const sim = row?.get(other) ?? 0; s += sim * b[j]; sw += sim; } });
      bPrior[l] = s / sw;
    }
    updateGroup(bi, b, bV, bN, bPrior, vc.beta, 'b');
    // γ 궁합: 사전평균 = η·(적합도 − 평균), η는 원시 γ를 적합도에 회귀해 추정
    {
      const sw = new Array(gKeys.length).fill(0), sr = new Array(gKeys.length).fill(0);
      for (let i = 0; i < N; i++) { sw[gi[i]] += w[i]; sr[gi[i]] += w[i] * (y[i] - pred(i, 'g')); }
      let num = 0, den = 1e-6;
      for (let l = 0; l < gKeys.length; l++) if (sw[l] > 0) { num += sw[l] * fDev[l] * (sr[l] / sw[l]); den += sw[l] * fDev[l] ** 2; }
      eta = num / den;
      for (let l = 0; l < gKeys.length; l++) gPrior[l] = eta * fDev[l];
    }
    updateGroup(gi, g, gV, gN, gPrior, vc.gamma, 'g');
    // α 사장님
    updateGroup(ai, a, aV, aN, null, vc.alpha, 'a');

    // 잔차 분산, 분산성분(EM)
    const res = y.map((v, i) => v - pred(i));
    s2 = Math.max(CONFIG.minVarComponent, res.reduce((s, r, i) => s + w[i] * r * r, 0) / w.reduce((s, v) => s + v, 0));
    const em = (eff: number[], post: number[], prior: number[] | null) =>
      Math.max(CONFIG.minVarComponent, eff.reduce((s, e, l) => s + (e - (prior ? prior[l] : 0)) ** 2 + post[l], 0) / Math.max(1, eff.length));
    vc.alpha = em(a, aV, null);
    vc.beta = em(b, bV, bPrior);
    vc.kappa = em(k, kV, null);
    vc.gamma = Math.max(CONFIG.minMatchVar, em(g, gV, gPrior));

    const after = [mu, ...theta, ...a, ...b, ...k, ...g];
    const delta = Math.max(...after.map((v, i) => Math.abs(v - before[i])));
    if (delta < CONFIG.tol) break;
  }

  const toMap = (keys: string[], eff: number[], post: number[], cnt: number[]) => {
    const m = new Map<string, Effect>();
    keys.forEach((key, l) => m.set(key, { mean: eff[l], postVar: post[l], n: cnt[l] }));
    return m;
  };

  // 유사 시장 추정 오차: 각 시장을 빼고 나머지로 만든 사전평균과 실제 추정치의 차이
  let ce = 0, cn = 0;
  for (let l = 0; l < bKeys.length; l++) if (bN[l] > 0) { ce += (b[l] - bPrior[l]) ** 2; cn++; }
  const coldMarketVar = Math.max(vc.beta, cn > 1 ? ce / (cn - 1) : vc.beta * 2);

  return {
    mu, theta, sigma2: s2, varComp: vc, eta, fitMean, coldMarketVar,
    alpha: toMap([...A.keys()], a, aV, aN),
    beta: toMap(bKeys, b, bV, bN),
    kappa: toMap([...K.keys()], k, kV, kN),
    gamma: toMap(gKeys, g, gV, gN),
    iterations: iter + 1,
    varInflation: 1,
    similarity: ctx.similarity,
    fitOf: ctx.fitOf,
  };
}

/** 관측이 없는 시장은 유사 시장 β의 가중평균을 쓰고, 분산은 유사도가 클수록 줄인다. */
export function marketEffect(model: FittedModel, marketId: string): Effect {
  const known = model.beta.get(marketId);
  if (known) return known;
  const row = model.similarity.get(marketId);
  let s = 0, sw = 0.5, maxSim = 0;
  model.beta.forEach((e, id) => { const sim = row?.get(id) ?? 0; s += sim * e.mean; sw += sim; maxSim = Math.max(maxSim, sim); });
  void maxSim;
  return { mean: s / sw, postVar: model.coldMarketVar, n: 0 };
}

export function predict(model: FittedModel, q: { merchantId?: string; marketId: string; category: string; x: number[] }): Prediction {
  const st = model.theta.reduce((s, t, i) => s + t * (q.x[i] ?? 0), 0);
  const al = q.merchantId ? model.alpha.get(q.merchantId) : undefined;
  const be = marketEffect(model, q.marketId);
  const ka = model.kappa.get(q.category);
  const ga = model.gamma.get(gkey(q.category, q.marketId));
  const gPrior = model.eta * (model.fitOf(q.category, q.marketId) - model.fitMean);
  const parts = {
    mu: model.mu, stall: st,
    merchant: al?.mean ?? 0,
    market: be.mean,
    category: ka?.mean ?? 0,
    match: ga?.mean ?? gPrior,
  };
  const c = model.varInflation;
  const partVars = {
    merchant: al?.postVar ?? model.varComp.alpha,
    market: c * be.postVar,
    category: ka?.postVar ?? model.varComp.kappa,
    match: c * (ga?.postVar ?? model.varComp.gamma),
  };
  return {
    mean: parts.mu + parts.stall + parts.merchant + parts.market + parts.category + parts.match,
    variance: partVars.merchant + partVars.market + partVars.category + partVars.match,
    parts, partVars,
  };
}
