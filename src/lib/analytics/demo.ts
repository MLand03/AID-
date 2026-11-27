// 시연용 데이터셋: DB 없이 화면을 바로 띄우기 위한 시드
// ⚠ 시장 이름은 실제지만 숫자(방문객·연령·월지수·사용료·행사 배수)는 전부 예시 값.
// ⚠ 장사 기록은 정해 둔 규칙으로 만든 가상 기록(실제 사장님 데이터 아님).
// ⚠ 설·추석 날짜, 축제 기간은 확인 후 바꿀 것. 키 이름은 그대로 두고 숫자만 교체하면 됨.
import { buildEngine, type Engine } from './index';
import { stallCovariates } from './normalize';
import { addDays, eventFactor } from './season';
import { normalizeDist, rng } from './stats';
import type { AgeDist, CategoryProfile, DailyEntry, Dataset, MarketEvent, MarketProfile, SalesReport, StallPosition, StallProfile } from './types';

const age = (t: number, a2: number, a3: number, a4: number, a5: number, a6: number): AgeDist =>
  normalizeDist({ teen: t, '20s': a2, '30s': a3, '40s': a4, '50s': a5, '60plus': a6 });
const DOW_TOURIST = [0.85, 0.85, 0.88, 0.92, 1.05, 1.3, 1.15];
const DOW_LOCAL = [1.0, 0.95, 0.95, 0.95, 1.05, 1.1, 1.0];

type MarketSeed = [id: string, name: string, region: string, resident: AgeDist, visitor: AgeDist, tourist: number, foot: number, fee: number,
  survival: number, sns: number, cafes: number, month: number[], dow: number[], counts: Record<string, number>];

const MARKET_SEED: MarketSeed[] = [
  ['bupyeong', '부평깡통시장', '부산 중구', age(6, 14, 16, 18, 21, 25), age(10, 34, 24, 14, 10, 8), 0.35, 11000, 45000, 0.78, 0.35, 32,
    [0.95, 0.95, 0.9, 0.95, 1.0, 0.95, 1.05, 1.05, 0.95, 1.05, 1.0, 1.2], DOW_TOURIST, { dessert: 3, snack: 6, jeon: 2, goods: 2, side: 2 }],
  ['jagalchi', '자갈치시장', '부산 중구', age(5, 12, 15, 18, 22, 28), age(6, 20, 20, 18, 18, 18), 0.45, 13000, 50000, 0.7, 0.15, 14,
    [0.9, 0.95, 0.95, 1.0, 1.0, 0.95, 1.0, 1.05, 1.0, 1.2, 1.0, 1.0], DOW_TOURIST, { dessert: 1, snack: 3, jeon: 4, goods: 1, side: 3 }],
  ['gukje', '국제시장', '부산 중구', age(5, 13, 15, 18, 22, 27), age(8, 26, 22, 16, 14, 14), 0.4, 12000, 42000, 0.72, 0.2, 20,
    [0.95, 0.95, 0.9, 0.95, 1.0, 0.95, 1.0, 1.0, 0.95, 1.1, 1.0, 1.25], DOW_TOURIST, { dessert: 2, snack: 5, jeon: 3, goods: 4, side: 2 }],
  ['bujeon', '부전시장', '부산 부산진구', age(5, 12, 14, 18, 23, 28), age(3, 9, 13, 19, 26, 30), 0.05, 15000, 32000, 0.65, 0.05, 12,
    [1.15, 1.05, 0.95, 0.95, 0.95, 0.9, 0.85, 0.85, 1.1, 1.0, 0.9, 1.25], DOW_LOCAL, { dessert: 1, snack: 4, jeon: 6, goods: 1, side: 9 }],
  ['haeundae', '해운대시장', '부산 해운대구', age(7, 15, 18, 20, 20, 20), age(8, 30, 25, 16, 11, 10), 0.55, 10000, 60000, 0.75, 0.3, 28,
    [0.8, 0.8, 0.85, 0.9, 1.0, 1.1, 1.45, 1.5, 1.05, 0.95, 0.85, 0.95], DOW_TOURIST, { dessert: 2, snack: 4, jeon: 2, goods: 2, side: 1 }],
  ['seomyeon', '서면시장', '부산 부산진구', age(7, 20, 18, 18, 18, 19), age(9, 33, 25, 14, 10, 9), 0.12, 9000, 38000, 0.8, 0.4, 35,
    [0.95, 0.9, 1.05, 1.05, 1.05, 1.0, 0.95, 0.95, 1.0, 1.0, 1.0, 1.1], DOW_LOCAL, { dessert: 4, snack: 3, jeon: 1, goods: 2, side: 1 }],
  ['ulsan-jungang', '울산중앙시장', '울산 중구', age(6, 13, 15, 19, 22, 25), age(6, 20, 20, 18, 18, 18), 0.08, 7000, 28000, 0.7, 0.2, 16,
    [1.05, 1.0, 0.95, 1.0, 1.0, 0.95, 0.9, 0.9, 1.05, 1.05, 1.0, 1.15], DOW_LOCAL, { dessert: 1, snack: 2, jeon: 2, goods: 1, side: 3 }],
  ['masan-eosijang', '마산어시장', '경남 창원시', age(5, 11, 14, 19, 24, 27), age(4, 12, 15, 19, 24, 26), 0.15, 8000, 26000, 0.62, 0.1, 9,
    [0.95, 0.95, 1.05, 1.15, 1.05, 0.95, 0.95, 1.0, 1.0, 1.05, 0.95, 0.95], DOW_LOCAL, { dessert: 0, snack: 2, jeon: 3, goods: 0, side: 3 }],
];

export const DEMO_MARKETS: MarketProfile[] = MARKET_SEED.map(([id, name, region, residentAge, visitorAge, touristShare, footfallDaily, avgDailyFee, newStoreSurvival, snsGrowth, dessertCafeDensity, monthIndex, dowIndex, categoryCounts]) => ({
  id, name, region, residentAge, visitorAge, touristShare, footfallDaily, avgDailyFee, newStoreSurvival, snsGrowth, dessertCafeDensity, monthIndex, dowIndex, categoryCounts,
}));

export const DEMO_CATEGORIES: CategoryProfile[] = [
  { id: 'dessert', name: '디저트', targetAge: age(15, 40, 25, 10, 6, 4), trendiness: 0.85, foreignAppeal: 0.5, typicalMargin: 0.6, atvBand: [4000, 15000], agglomeration: 1,
    seasonality: [0.85, 0.85, 0.95, 1.0, 1.05, 1.15, 1.2, 1.2, 1.0, 0.95, 0.85, 0.95], weatherSensitivity: { heat: 1.1, rain: 0.9 } },
  { id: 'snack', name: '분식', targetAge: age(15, 22, 20, 18, 14, 11), trendiness: 0.45, foreignAppeal: 0.5, typicalMargin: 0.55, atvBand: [3000, 12000], agglomeration: 2,
    seasonality: [1.15, 1.1, 1.0, 0.95, 0.9, 0.85, 0.85, 0.85, 0.95, 1.05, 1.1, 1.2], weatherSensitivity: { cold: 1.1 } },
  { id: 'jeon', name: '전·찌짐', targetAge: age(2, 8, 14, 22, 27, 27), trendiness: 0.15, foreignAppeal: 0.3, typicalMargin: 0.5, atvBand: [5000, 20000], agglomeration: 3,
    seasonality: [1.2, 1.15, 1.0, 0.95, 0.9, 0.85, 0.8, 0.85, 1.0, 1.05, 1.05, 1.15], weatherSensitivity: { rain: 1.15 } },
  { id: 'goods', name: '굿즈·소품', targetAge: age(15, 38, 27, 12, 5, 3), trendiness: 0.75, foreignAppeal: 0.7, typicalMargin: 0.55, atvBand: [5000, 30000], agglomeration: 1,
    seasonality: [0.9, 0.9, 0.95, 1.0, 1.0, 1.0, 1.15, 1.15, 0.95, 1.0, 0.95, 1.05] },
  { id: 'side', name: '반찬', targetAge: age(1, 6, 15, 24, 27, 27), trendiness: 0.2, foreignAppeal: 0.1, typicalMargin: 0.45, atvBand: [5000, 25000], agglomeration: 4,
    seasonality: [1.05, 1.15, 0.95, 0.95, 0.95, 0.9, 0.9, 0.95, 1.15, 1.0, 0.95, 1.05] },
];

const HOLIDAY_BOOST = { jeon: 1.5, side: 1.4, snack: 0.9, goods: 0.85 };
export const DEMO_EVENTS: MarketEvent[] = [
  { id: 'haeundae-summer', name: '해운대 여름 휴가철', marketIds: ['haeundae'], start: '07-20', end: '08-15', footfall: 1.25, categoryBoost: { goods: 1.1, dessert: 1.1 }, kind: 'vacation' },
  { id: 'sea-festival', name: '부산바다축제', marketIds: ['haeundae'], start: '08-01', end: '08-05', footfall: 1.15, kind: 'festival' },
  { id: 'biff', name: '부산국제영화제', marketIds: ['haeundae', 'gukje', 'bupyeong'], start: '10-02', end: '10-11', footfall: 1.15, categoryBoost: { goods: 1.1 }, kind: 'festival' },
  { id: 'jagalchi-festival', name: '자갈치축제', marketIds: ['jagalchi'], start: '10-15', end: '10-18', footfall: 1.35, kind: 'festival' },
  { id: 'xmas-tree', name: '광복로 크리스마스트리축제', marketIds: ['gukje', 'bupyeong'], start: '12-01', end: '12-31', footfall: 1.15, categoryBoost: { dessert: 1.1, goods: 1.1 }, kind: 'festival' },
  { id: 'year-end', name: '연말', marketIds: '*', start: '12-20', end: '12-31', footfall: 1.05, kind: 'holiday' },
  { id: 'jinhae', name: '진해군항제', marketIds: ['masan-eosijang'], start: '03-27', end: '04-05', footfall: 1.15, kind: 'festival' },
  // 명절: 연휴 전 대목(장보기 손님↑), 연휴 당일(대부분 휴무). 날짜 확인 필요
  { id: 'seollal-2026-pre', name: '설 대목', marketIds: '*', start: '2026-02-11', end: '2026-02-15', footfall: 1.3, categoryBoost: HOLIDAY_BOOST, kind: 'holiday' },
  { id: 'seollal-2026', name: '설 연휴', marketIds: '*', start: '2026-02-16', end: '2026-02-18', footfall: 0.45, kind: 'closed' },
  { id: 'chuseok-2026-pre', name: '추석 대목', marketIds: '*', start: '2026-09-19', end: '2026-09-23', footfall: 1.3, categoryBoost: HOLIDAY_BOOST, kind: 'holiday' },
  { id: 'chuseok-2026', name: '추석 연휴', marketIds: '*', start: '2026-09-24', end: '2026-09-26', footfall: 0.45, kind: 'closed' },
  { id: 'seollal-2027-pre', name: '설 대목', marketIds: '*', start: '2027-02-01', end: '2027-02-05', footfall: 1.3, categoryBoost: HOLIDAY_BOOST, kind: 'holiday' },
  { id: 'seollal-2027', name: '설 연휴', marketIds: '*', start: '2027-02-06', end: '2027-02-09', footfall: 0.45, kind: 'closed' },
];

const POSITIONS: StallPosition[] = ['entrance', 'main', 'main', 'corner', 'side', 'inner'];

export const DEMO_NOW = '2026-11-27';
export const DEMO_REPORT_ID = 'demo-malang';
/** 시연 시나리오: 11월 부전시장 디저트 기록 → 12월 셋째 주 예약 기준 분석 */
export const DEMO_PLAN = { plannedStart: '2026-12-19', plannedDays: 7 };

export function buildDemoDataset(): Dataset {
  const R = rng(20261127);
  const N = (m = 0, s = 1) => m + s * R.randn();
  const pick = <T,>(a: T[]): T => a[Math.floor(R.next() * a.length)];
  const markets = DEMO_MARKETS, categories = DEMO_CATEGORIES;
  const catById = new Map(categories.map((c) => [c.id, c]));

  const stalls: StallProfile[] = markets.flatMap((m) => POSITIONS.map((position, i) => ({
    id: `${m.id}-${i + 1}`, marketId: m.id, areaPyeong: [1.5, 2, 2, 3, 2, 1.5][i], position, hasPower: true, hasWater: i % 2 === 0,
    dailyFee: Math.round((m.avgDailyFee * (position === 'entrance' ? 1.3 : position === 'inner' ? 0.75 : 1)) / 1000) * 1000,
  })));

  // 가상 정답: 시장 효과 + 업종×시장 궁합(연령·트렌드 성향) + 자리 효과
  const beta: Record<string, number> = {};
  markets.forEach((m) => { beta[m.id] = 0.3 * Math.log(m.footfallDaily / 10000) + 0.35 * m.touristShare + N(0, 0.06); });
  const young = (m: MarketProfile) => (m.visitorAge!['20s'] + m.visitorAge!['30s']);
  const gamma = (c: CategoryProfile, m: MarketProfile) => 1.1 * (c.trendiness - 0.5) * (young(m) - 0.4) * 2 + 0.25 * (c.foreignAppeal - 0.4) * m.touristShare;
  const kappa: Record<string, number> = { dessert: 0, snack: 0.05, jeon: 0.12, goods: -0.05, side: 0.1 };
  const theta = [0.25, 0.2, 0.08, -0.12, -0.25, 0.05, 0.03, 0.06];
  const MU = Math.log(260000);
  const atvOf: Record<string, number> = { dessert: 7000, snack: 6000, jeon: 11000, goods: 14000, side: 12000 };

  const dayEntries = (merAlpha: number, cat: string, mk: MarketProfile, s: StallProfile, start: string, D: number, ageWeight = 0.6): DailyEntry[] => {
    const c = catById.get(cat)!;
    const out: DailyEntry[] = [];
    for (let k = 0; k < D; k++) {
      const date = addDays(start, k);
      const dw = (new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7;
      const mo = Number(date.slice(5, 7)) - 1;
      const x = stallCovariates(s, k);
      const lin = MU + merAlpha + kappa[cat] + beta[mk.id] + gamma(c, mk) + theta.reduce((a, t, i) => a + t * x[i], 0);
      const timing = mk.dowIndex[dw] * mk.monthIndex[mo] * c.seasonality[mo] * eventFactor(DEMO_EVENTS, mk.id, cat, date);
      const weather = R.next() < 0.18 ? 'rain' as const : 'clear' as const;
      const wf = weather === 'rain' ? 0.78 * (c.weatherSensitivity?.rain ?? 1) : 1;
      const latent = Math.exp(lin + N(0, 0.22)) * timing * wf;
      const cap = R.next() < 0.12 ? latent * (0.6 + 0.3 * R.next()) : Infinity;
      const revenue = Math.round(Math.min(latent, cap) / 100) * 100;
      const customers = Math.max(1, Math.round(revenue / (atvOf[cat] * Math.exp(N(0, 0.1)))));
      const mix = normalizeDist(Object.fromEntries((Object.keys(c.targetAge) as (keyof AgeDist)[]).map((b) => [b, c.targetAge[b] * mk.visitorAge![b]])) as AgeDist);
      out.push({
        date, openStartMinute: 600, openMinutes: 480, customers, revenue,
        cogs: Math.round(revenue * (1 - (c.typicalMargin + N(0, 0.04))) / 100) * 100,
        soldOutAtMinute: cap < latent ? Math.round(480 * (cap / latent)) : undefined,
        ageCounts: R.next() < 0.7 ? Object.fromEntries(Object.entries(mix).map(([b, p]) => [b, Math.round(p * customers * ageWeight)])) : undefined,
        passersby: R.next() < 0.4 ? Math.round(mk.footfallDaily * 0.3 * mk.dowIndex[dw]) : undefined,
        weather,
      });
    }
    return out;
  };

  const reports: SalesReport[] = [];
  let rc = 0;
  for (let i = 0; i < 200; i++) {
    const cat = pick(categories).id;
    const alpha = N(0, 0.3);
    let start = Date.parse('2025-11-03') + Math.floor(R.next() * 120) * 86400000;
    let mk = pick(markets.filter((m) => m.id !== 'masan-eosijang')); // 마산어시장 = 기록 없는 시장(유사 시장으로 추정)
    const nRep = 1 + Math.floor(R.next() * 4);
    for (let j = 0; j < nRep && start < Date.parse('2026-11-10'); j++) {
      const s = pick(stalls.filter((x) => x.marketId === mk.id));
      const D = 3 + Math.floor(R.next() * 12);
      const startStr = new Date(start).toISOString().slice(0, 10);
      reports.push({ id: `R${rc++}`, bookingId: `B${rc}`, merchantId: `U${i}`, stallId: s.id, marketId: mk.id, category: cat,
        stallFeeTotal: s.dailyFee * D, days: dayEntries(alpha, cat, mk, s, startStr, D), verification: pick(['none', 'none', 'receipt', 'pos'] as const),
        submittedAt: new Date(start + D * 86400000).toISOString() });
      start += (D + 10 + Math.floor(R.next() * 40)) * 86400000;
      if (R.next() < 0.5) mk = pick(markets.filter((m) => m.id !== 'masan-eosijang'));
    }
  }

  // 시연 주인공: 말랑제과(디저트), 부전시장 입구 자리, 11월 16~22일
  const bujeon = markets.find((m) => m.id === 'bujeon')!;
  const stall = stalls.find((s) => s.id === 'bujeon-1')!;
  const days = dayEntries(0.1, 'dessert', bujeon, stall, '2026-11-16', 7, 0.9);
  days.forEach((d) => { d.ageCounts = d.ageCounts ?? { teen: 2, '20s': 6, '30s': 4, '40s': 3, '50s': 2, '60plus': 1 }; d.passersby = d.passersby ?? Math.round(bujeon.footfallDaily * 0.3); });
  reports.push({ id: DEMO_REPORT_ID, bookingId: 'B-demo', merchantId: 'demo-malang', stallId: stall.id, marketId: bujeon.id, category: 'dessert',
    stallFeeTotal: stall.dailyFee * 7, days, verification: 'receipt', submittedAt: '2026-11-23T09:00:00Z' });

  return { reports, markets, stalls, categories, events: DEMO_EVENTS };
}

let cached: Engine | undefined;
/** 시연용 엔진(한 번만 계산). 화면에서 바로 쓰기 */
export function buildDemoEngine(): Engine {
  return (cached ??= buildEngine(buildDemoDataset(), DEMO_NOW));
}
