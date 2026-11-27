// 합성 데이터 검증: 정답(시장 효과, 궁합, 자리 효과)을 알고 만든 가짜 장사 기록으로
// 엔진이 그 정답을 얼마나 되찾는지 측정한다. 실제 시장 수치가 아님.
import { buildEngine } from '../../../src/lib/analytics';
import { normalizeDist, rng } from '../../../src/lib/analytics/stats';
import { fitScore, marketVisitorAge, trendIndices } from '../../../src/lib/analytics/fit';
import { predict } from '../../../src/lib/analytics/model';
import { stallCovariates } from '../../../src/lib/analytics/normalize';
import { moverStats } from '../../../src/lib/analytics/recommend';
import type { AgeDist, CategoryProfile, Dataset, MarketProfile, SalesReport, StallPosition, StallProfile } from '../../../src/lib/analytics/types';

const R = rng(20261127);
const N = (m = 0, s = 1) => m + s * R.randn();
const pick = <T,>(a: T[]) => a[Math.floor(R.next() * a.length)];
const age = (t: number, a2: number, a3: number, a4: number, a5: number, a6: number): AgeDist => normalizeDist({ teen: t, '20s': a2, '30s': a3, '40s': a4, '50s': a5, '60plus': a6 });
const flat = (v = 1) => new Array(12).fill(v);
const dow = [0.85, 0.85, 0.9, 0.95, 1.05, 1.25, 1.15];

const markets: MarketProfile[] = [
  ['M1', '시장1(젊은 상권)', age(8, 30, 25, 15, 12, 10), 0.15, 0.85, 0.5, 9000, 45000],
  ['M2', '시장2(관광)', age(6, 22, 22, 18, 17, 15), 0.6, 0.7, 0.3, 14000, 60000],
  ['M3', '시장3(주거·고령)', age(4, 8, 12, 18, 26, 32), 0.05, 0.6, 0.0, 6000, 25000],
  ['M4', '시장4(주거·중년)', age(6, 12, 18, 24, 22, 18), 0.08, 0.7, 0.1, 7000, 30000],
  ['M5', '시장5(대학가)', age(10, 38, 22, 12, 9, 9), 0.1, 0.8, 0.6, 8000, 40000],
  ['M6', '시장6(고령)', age(3, 7, 10, 17, 28, 35), 0.03, 0.55, -0.1, 5000, 20000],
  ['M7', '시장7(신도시)', age(12, 18, 30, 22, 10, 8), 0.05, 0.75, 0.3, 6500, 32000],
  ['M8', '시장8(기록 없음)', age(9, 28, 26, 16, 11, 10), 0.2, 0.8, 0.45, 8500, 42000],
].map(([id, name, a, tour, surv, sns, foot, fee]) => ({
  id: id as string, name: name as string, region: '부울경', residentAge: a as AgeDist,
  footfallDaily: foot as number, dowIndex: dow, monthIndex: flat(), touristShare: tour as number,
  newStoreSurvival: surv as number, snsGrowth: sns as number, dessertCafeDensity: (sns as number) * 20 + 10,
  categoryCounts: { dessert: Math.floor(R.next() * 4), jeon: Math.floor(R.next() * 6), goods: Math.floor(R.next() * 3), snack: Math.floor(R.next() * 5) },
  avgDailyFee: fee as number,
}));

const categories: CategoryProfile[] = [
  { id: 'dessert', name: '디저트', targetAge: age(15, 40, 25, 10, 6, 4), trendiness: 0.85, foreignAppeal: 0.5, seasonality: flat(), typicalMargin: 0.6, atvBand: [4000, 15000], agglomeration: 1 },
  { id: 'jeon', name: '전·찌짐', targetAge: age(2, 8, 14, 22, 27, 27), trendiness: 0.15, foreignAppeal: 0.3, seasonality: flat(), typicalMargin: 0.5, atvBand: [5000, 20000], agglomeration: 3 },
  { id: 'goods', name: '굿즈·소품', targetAge: age(15, 38, 27, 12, 5, 3), trendiness: 0.75, foreignAppeal: 0.7, seasonality: flat(), typicalMargin: 0.55, atvBand: [5000, 30000], agglomeration: 1 },
  { id: 'snack', name: '분식', targetAge: age(15, 22, 20, 18, 14, 11), trendiness: 0.45, foreignAppeal: 0.5, seasonality: flat(), typicalMargin: 0.55, atvBand: [3000, 12000], agglomeration: 2 },
];
const catAtv: Record<string, number> = { dessert: 7000, jeon: 11000, goods: 14000, snack: 6000 };

const positions: StallPosition[] = ['entrance', 'main', 'main', 'corner', 'side', 'inner'];
const stalls: StallProfile[] = markets.flatMap((m) => Array.from({ length: 6 }, (_, i) => ({
  id: `${m.id}-S${i}`, marketId: m.id, areaPyeong: pick([1.5, 2, 2, 3]), position: positions[i],
  hasPower: true, hasWater: R.next() < 0.6, dailyFee: Math.round(m.avgDailyFee * (0.8 + 0.4 * R.next()) / 1000) * 1000,
})));

// ---- 정답 ----
const va = new Map(markets.map((m) => [m.id, marketVisitorAge(m, [])]));
const tr = trendIndices(markets, va);
const TRUE_BETA: Record<string, number> = {};
markets.forEach((m) => { TRUE_BETA[m.id] = 0.25 * Math.log(m.footfallDaily / 8000) + 0.3 * m.touristShare + N(0, 0.1); });
const TRUE_ETA = 1.2;
const fitTrue = (c: CategoryProfile, m: MarketProfile) => fitScore({ category: c, market: m, visitorAge: va.get(m.id)!, trendIndex: tr.get(m.id)!, month: 5 }).total;
const allFits = categories.flatMap((c) => markets.map((m) => fitTrue(c, m)));
const fitAvg = allFits.reduce((s, v) => s + v, 0) / allFits.length;
const TRUE_GAMMA: Record<string, number> = {};
categories.forEach((c) => markets.forEach((m) => { TRUE_GAMMA[`${c.id}|${m.id}`] = TRUE_ETA * (fitTrue(c, m) - fitAvg) + N(0, 0.05); }));
const TRUE_KAPPA: Record<string, number> = { dessert: 0, jeon: 0.15, goods: -0.1, snack: 0.05 };
const TRUE_THETA = [0.25, 0.2, 0.08, -0.12, -0.25, 0.05, 0.03, 0.06];
const MU = Math.log(300000);
const SIGMA = 0.25;

const trueLog = (alpha: number, c: string, m: string, x: number[]) =>
  MU + alpha + TRUE_KAPPA[c] + TRUE_BETA[m] + TRUE_GAMMA[`${c}|${m}`] + TRUE_THETA.reduce((s, t, i) => s + t * x[i], 0);

// ---- 장사 기록 생성 ----
const reports: SalesReport[] = [];
const merchants = Array.from({ length: 160 }, (_, i) => ({ id: `U${i}`, cat: pick(categories).id, alpha: N(0, 0.3) }));
const dataMarkets = markets.filter((m) => m.id !== 'M8'); // M8은 기록 없는 시장(콜드스타트 검사)
let rc = 0;
for (const mer of merchants) {
  const nRep = 1 + Math.floor(R.next() * 4);
  let start = Date.parse('2026-03-02');
  let mk = pick(dataMarkets);
  for (let j = 0; j < nRep; j++) {
    const s = pick(stalls.filter((x) => x.marketId === mk.id));
    const D = 3 + Math.floor(R.next() * 18);
    const days = [];
    let luck = 0;
    for (let k = 0; k < D; k++) {
      const date = new Date(start + k * 86400000).toISOString().slice(0, 10);
      const dw = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
      const x = stallCovariates(s, k);
      const e = N(0, SIGMA); luck += e;
      const latent = Math.exp(trueLog(mer.alpha, mer.cat, mk.id, x) + e) * mk.dowIndex[dw];
      const cap = R.next() < 0.15 ? latent * (0.6 + 0.3 * R.next()) : Infinity; // 15% 확률로 재고 부족
      const revenue = Math.round(Math.min(latent, cap));
      const atv = catAtv[mer.cat] * Math.exp(N(0, 0.1));
      const customers = Math.max(1, Math.round(revenue / atv));
      const q = normalizeDist(Object.fromEntries(Object.keys(categories[0].targetAge).map((b) => [b, (categories.find((c) => c.id === mer.cat)!.targetAge as any)[b] * (va.get(mk.id) as any)[b]])) as any);
      const ageCounts = Object.fromEntries(Object.entries(q).map(([b, p]) => [b, Math.round(p * customers * 0.6)]));
      days.push({
        date, openStartMinute: 600, openMinutes: 480, customers, revenue,
        cogs: Math.round(revenue * (1 - (categories.find((c) => c.id === mer.cat)!.typicalMargin + N(0, 0.04)))),
        soldOutAtMinute: cap < latent ? Math.round(480 * (cap / latent)) : undefined,
        ageCounts: R.next() < 0.7 ? ageCounts : undefined,
        passersby: R.next() < 0.4 ? Math.round(mk.footfallDaily * 0.3 * mk.dowIndex[dw]) : undefined,
        weather: 'clear' as const,
      });
    }
    reports.push({ id: `R${rc++}`, bookingId: `B${rc}`, merchantId: mer.id, stallId: s.id, marketId: mk.id, category: mer.cat,
      stallFeeTotal: s.dailyFee * D, days, verification: pick(['none', 'none', 'receipt', 'pos'] as const), submittedAt: new Date(start + D * 86400000).toISOString() });
    start += (D + 7 + Math.floor(R.next() * 20)) * 86400000;
    // 이동 규칙: 장사가 안 됐으면(운이 나빴으면) 더 자주 옮김 → 평균회귀 착시를 일부러 만든다
    const moveProb = luck / D < -0.05 ? 0.8 : 0.35;
    if (R.next() < moveProb) mk = pick(dataMarkets);
  }
}

// 입력 실수 1건 주입(매출 0 하나 더 붙임)
reports[5].days[0].revenue *= 10;

const ds: Dataset = { reports, markets, stalls, categories };
const t0 = Date.now();
const engine = buildEngine(ds, '2027-03-01');
const ms = Date.now() - t0;
const model = engine.model;
const daysN = engine.days.length;

// ---- 검사 1: 시장 효과 차이 복원 ----
const ids = dataMarkets.map((m) => m.id);
let err = 0, cnt = 0;
for (const a of ids) for (const b of ids) if (a < b) {
  const est = model.beta.get(b)!.mean - model.beta.get(a)!.mean;
  const tru = TRUE_BETA[b] - TRUE_BETA[a];
  err += (est - tru) ** 2; cnt++;
}
const rmseBeta = Math.sqrt(err / cnt);
const sdBeta = Math.sqrt(ids.reduce((s, id) => s + TRUE_BETA[id] ** 2, 0) / ids.length - (ids.reduce((s, id) => s + TRUE_BETA[id], 0) / ids.length) ** 2);

// ---- 검사 2: 이동 예측 정확도·구간 포함률 (사장님 × 후보 시장 전체) ----
let cover = 0, tot = 0, absErr = 0, absErrNaive = 0, coldErr = 0, coldN = 0, coldCover = 0;
for (const mer of merchants.slice(0, 120)) {
  const rep = reports.find((r) => r.merchantId === mer.id)!;
  const sA = stalls.find((s) => s.id === rep.stallId)!;
  for (const m of markets) {
    if (m.id === rep.marketId) continue;
    const sB = stalls.filter((s) => s.marketId === m.id)[1]; // main 자리
    const xA = stallCovariates(sA, 0), xB = stallCovariates(sB, 0);
    const trueD = trueLog(mer.alpha, mer.cat, m.id, xB) - trueLog(mer.alpha, mer.cat, rep.marketId, xA);
    const pA = predict(model, { merchantId: mer.id, marketId: rep.marketId, category: mer.cat, x: xA });
    const pB = predict(model, { merchantId: mer.id, marketId: m.id, category: mer.cat, x: xB });
    const d = pB.mean - pA.mean;
    const v = pB.partVars.market + pA.partVars.market + pB.partVars.match + pA.partVars.match;
    const inside = Math.abs(d - trueD) <= 1.2816 * Math.sqrt(v);
    if (m.id === 'M8') { coldErr += Math.abs(d - trueD); coldN++; coldCover += inside ? 1 : 0; continue; }
    absErr += Math.abs(d - trueD); absErrNaive += Math.abs(trueD); tot++; cover += inside ? 1 : 0;
  }
}

// ---- 검사 3: 이동 사례(DiD) ----
const destTests = ids;
const moverRows: string[] = [];
for (const dest of destTests) {
  const cats = categories.map((c) => c.id);
  for (const c of cats) {
    const st = moverStats({ model, days: engine.days, stats: engine.stats, category: c, destinationMarketId: dest, destinationName: dest });
    if (!st) continue;
    // 정답: 실제 이동한 사장님들의 (참 효과) 평균
    const trueVals: number[] = [];
    merchants.filter((m) => m.cat === c).forEach((m) => {
      const rs = reports.filter((r) => r.merchantId === m.id).sort((a, b) => a.days[0].date.localeCompare(b.days[0].date));
      for (let i = 1; i < rs.length; i++) if (rs[i].marketId === dest && rs[i - 1].marketId !== dest) {
        const sA = stalls.find((s) => s.id === rs[i - 1].stallId)!, sB = stalls.find((s) => s.id === rs[i].stallId)!;
        trueVals.push(trueLog(0, c, dest, stallCovariates(sB, 3)) - trueLog(0, c, rs[i - 1].marketId, stallCovariates(sA, 3)));
      }
    });
    const trueUp = Math.exp(trueVals.reduce((s, v) => s + v, 0) / trueVals.length) - 1;
    // 단순 전후 비교(보정 없음)
    moverRows.push(`${dest}/${c}: 이동 ${st.movers}명, 대조 ${st.controls}건, 방법 ${st.method}, 추정 ${(st.upliftPct * 100).toFixed(0)}% [${(st.interval[0] * 100).toFixed(0)}, ${(st.interval[1] * 100).toFixed(0)}], 정답 ${(trueUp * 100).toFixed(0)}%`);
  }
}

// ---- 검사 4: 실제 결과 객체 한 건 ----
const sample = engine.analyzeReport(reports.find((r) => r.category === 'dessert' && r.marketId === 'M3')?.id ?? reports[0].id, { plannedMonth: 5 });

console.log('== 규모 ==');
console.log(`보고서 ${reports.length}건, 일별 관측 ${daysN}개, 시장 ${markets.length}곳, 반복 ${model.iterations}회, 계산 ${ms}ms`);
console.log(`추정 σ=${Math.sqrt(model.sigma2).toFixed(3)} (정답 ${SIGMA}), η=${model.eta.toFixed(2)} (정답 ${TRUE_ETA})`);
console.log(`θ 추정 ${model.theta.map((v) => v.toFixed(2)).join(', ')}`);
console.log(`θ 정답 ${TRUE_THETA.map((v) => v.toFixed(2)).join(', ')}`);
console.log('== 검사 1: 시장 효과 차이 ==');
console.log(`RMSE ${rmseBeta.toFixed(3)} (시장 효과 자체의 표준편차 ${sdBeta.toFixed(3)})`);
console.log('== 검사 2: A→B 이동 예측 (기록 있는 시장) ==');
console.log(`평균 절대오차 ${(absErr / tot).toFixed(3)} (아무것도 예측 안 하면 ${(absErrNaive / tot).toFixed(3)}), 80% 구간 포함률 ${(cover / tot * 100).toFixed(1)}%  (n=${tot})`);
console.log(`기록 없는 시장 M8: 평균 절대오차 ${(coldErr / coldN).toFixed(3)}, 80% 구간 포함률 ${(coldCover / coldN * 100).toFixed(1)}% (n=${coldN})`);
console.log('== 검사 3: 이동 사례(이중차분+평균회귀 보정) ==');
moverRows.forEach((r) => console.log(r));
console.log('== 검사 4: 결과 예시 ==');
console.log(JSON.stringify({ summary: sample.summary, fit: sample.fit, insights: sample.insights.map((i) => `${i.kind}: ${i.message}`), recs: sample.recommendations.map((r) => r.message), explore: sample.explore.map((r) => r.message), movers: sample.movers.map((m) => m.message), notes: sample.notes }, null, 1));
