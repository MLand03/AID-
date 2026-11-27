// 4단계: "무엇이 잘 맞았고 무엇을 고치면 좋은지" 진단
//
// 매출 분해(정확히 성립):  R = E × c × ATV
//   E = 좌판 앞 노출 인원, c = 구매 전환율, ATV = 객단가
// 동일 업종 비교군 대비 로그 격차는 항목별로 정확히 더해진다(LMDI):
//   ln(R/R̄) = ln(E/Ē) + ln(c/c̄) + ln(ATV/ATV̄)
import { CONFIG } from './config';
import type { FitBreakdown } from './fit';
import type { FittedModel } from './model';
import { predict } from './model';
import { wmedian } from './stats';
import { AGE_BUCKETS, type AgeDist, type CategoryProfile, type NormalizedDay, type StallProfile } from './types';

export interface ReportStats {
  reportId: string; merchantId: string; marketId: string; category: string;
  days: number;
  revenuePerDay: number; exposurePerDay: number; conversion: number; atv: number;
  margin: number; profitPerDay: number; feePerDay: number; laborPerDay: number;
  lostPerDay: number; soldOutDays: number; feeShare: number; breakEvenCustomers: number;
  weight: number;
}

export function reportStats(days: NormalizedDay[]): ReportStats {
  const n = days.length;
  const R = days.reduce((s, d) => s + d.revenue, 0);
  const E = days.reduce((s, d) => s + d.exposure, 0);
  const N = days.reduce((s, d) => s + d.customers, 0);
  const variable = days.reduce((s, d) => s + d.revenue * (1 - d.margin), 0);
  const fee = days.reduce((s, d) => s + d.fee, 0);
  const labor = days.reduce((s, d) => s + d.laborCost, 0);
  const atv = N > 0 ? R / N : 0;
  const margin = R > 0 ? (R - variable) / R : 0;
  return {
    reportId: days[0].reportId, merchantId: days[0].merchantId, marketId: days[0].marketId, category: days[0].category,
    days: n,
    revenuePerDay: R / n, exposurePerDay: E / n, conversion: E > 0 ? N / E : 0, atv, margin,
    profitPerDay: days.reduce((s, d) => s + d.profit, 0) / n,
    feePerDay: fee / n, laborPerDay: labor / n,
    lostPerDay: days.reduce((s, d) => s + d.lostSales, 0) / n,
    soldOutDays: days.filter((d) => d.flags.includes('soldout')).length,
    feeShare: R > 0 ? fee / R : 1,
    breakEvenCustomers: atv * margin > 0 ? (fee / n + labor / n) / (atv * margin) : Infinity,
    weight: days.reduce((s, d) => s + d.weight, 0),
  };
}

/** 비교군 백분위(적은 표본은 0.5 쪽으로 축소):  p' = (n·p + n₀·0.5) / (n + n₀) */
function shrunkPercentile(value: number, peers: number[], weights: number[]): number {
  if (!peers.length) return 0.5;
  let below = 0, tot = 0;
  peers.forEach((v, i) => { tot += weights[i]; if (v < value) below += weights[i]; else if (v === value) below += weights[i] / 2; });
  const p = tot > 0 ? below / tot : 0.5;
  const n = peers.length;
  return (n * p + CONFIG.peerShrinkN0 * 0.5) / (n + CONFIG.peerShrinkN0);
}

export interface Insight {
  kind: 'strength' | 'improve';
  code: string;
  title: string;
  message: string;
  impactWonPerDay?: number; // 고쳤을 때 예상 하루 이익 증가(원)
  priority: number;
}

const won = (v: number) => {
  const r = v < 100000 ? Math.round(v / 100) * 100 : Math.round(v / 1000) * 1000;
  return r >= 10000 ? `${(r / 10000).toFixed(r % 10000 === 0 ? 0 : 1)}만 원` : `${r.toLocaleString('ko-KR')}원`;
};
const pct = (v: number) => `${Math.round(v * 100)}%`;
const AGE_LABEL: Record<string, string> = { teen: '10대', '20s': '20대', '30s': '30대', '40s': '40대', '50s': '50대', '60plus': '60대 이상' };
const DOW_LABEL = ['월', '화', '수', '목', '금', '토', '일'];

export interface DiagnoseInput {
  target: NormalizedDay[];
  allStats: ReportStats[];
  model: FittedModel;
  stall: StallProfile;
  category?: CategoryProfile;
  fit: FitBreakdown;
  visitorAge: AgeDist;
  customerAge?: AgeDist;
}

export interface Diagnosis {
  stats: ReportStats;
  benchmark: { revenuePerDay: number; conversion: number; atv: number; exposurePerDay: number; peers: number };
  percentiles: { revenue: number; conversion: number; atv: number; exposure: number; margin: number };
  decomposition: { exposure: number; conversion: number; atv: number }; // 로그 격차
  placePerformance: number; // 같은 자리·업종 평균 사장님 대비 성과(로그). 양수면 기대 이상
  insights: Insight[];
}

export function diagnose(inp: DiagnoseInput): Diagnosis {
  const st = reportStats(inp.target);
  const peers = inp.allStats.filter((p) => p.category === st.category && p.reportId !== st.reportId);
  const sameMarket = inp.allStats.filter((p) => p.marketId === st.marketId && p.reportId !== st.reportId);
  const pw = peers.map((p) => p.weight);
  const bench = {
    revenuePerDay: peers.length ? wmedian(peers.map((p) => p.revenuePerDay), pw) : st.revenuePerDay,
    conversion: peers.length ? wmedian(peers.map((p) => p.conversion), pw) : st.conversion,
    atv: peers.length ? wmedian(peers.map((p) => p.atv), pw) : st.atv,
    exposurePerDay: sameMarket.length ? wmedian(sameMarket.map((p) => p.exposurePerDay), sameMarket.map((p) => p.weight)) : st.exposurePerDay,
    peers: peers.length,
  };
  const percentiles = {
    revenue: shrunkPercentile(st.revenuePerDay, peers.map((p) => p.revenuePerDay), pw),
    conversion: shrunkPercentile(st.conversion, peers.map((p) => p.conversion), pw),
    atv: shrunkPercentile(st.atv, peers.map((p) => p.atv), pw),
    exposure: shrunkPercentile(st.exposurePerDay, sameMarket.map((p) => p.exposurePerDay), sameMarket.map((p) => p.weight)),
    margin: shrunkPercentile(st.margin, peers.map((p) => p.margin), pw),
  };
  const ln = (a: number, b: number) => (a > 0 && b > 0 ? Math.log(a / b) : 0);
  const decomposition = {
    exposure: ln(st.exposurePerDay, bench.exposurePerDay),
    conversion: ln(st.conversion, bench.conversion),
    atv: ln(st.atv, bench.atv),
  };

  // 자리 성과: 실제 ln(조건 보정 매출) 평균 − "평균적인 사장님이 이 자리에서 냈을 값"
  const yBar = inp.target.reduce((s, d) => s + d.y * d.weight, 0) / Math.max(1e-9, inp.target.reduce((s, d) => s + d.weight, 0));
  const typical = predict(inp.model, { marketId: st.marketId, category: st.category, x: inp.target[0].x });
  const placePerformance = yBar - typical.mean;

  const ins: Insight[] = [];
  const add = (i: Insight) => ins.push(i);

  // ---- 개선점 ----
  if (percentiles.conversion < 0.35 && bench.conversion > st.conversion) {
    const gain = st.revenuePerDay * (bench.conversion / st.conversion - 1) * 0.5 * st.margin;
    add({ kind: 'improve', code: 'conversion', title: '지나가는 사람 대비 구매가 적어요',
      message: `좌판 앞을 지나간 사람 중 산 사람 비율이 같은 업종 하위 ${pct(percentiles.conversion)} 수준이에요. 시식, 큰 가격표, 대표 상품을 눈높이에 두는 것부터 바꿔 보세요.`,
      impactWonPerDay: gain, priority: gain });
  }
  if (percentiles.atv < 0.35 && bench.atv > st.atv) {
    const gain = (st.revenuePerDay / Math.max(1, st.atv)) * (bench.atv - st.atv) * 0.5 * st.margin;
    add({ kind: 'improve', code: 'atv', title: '한 사람당 결제 금액이 낮아요',
      message: `객단가가 ${won(st.atv)}으로 같은 업종 중간값 ${won(bench.atv)}보다 낮아요. 2개 묶음이나 세트 구성으로 객단가를 올려 보세요.`,
      impactWonPerDay: gain, priority: gain });
  }
  if (st.lostPerDay > st.revenuePerDay * 0.05 && st.soldOutDays > 0) {
    const gain = st.lostPerDay * st.margin * 0.7;
    const soldOuts = inp.target.filter((d) => d.flags.includes('soldout'));
    add({ kind: 'improve', code: 'stock', title: '일찍 다 팔려서 놓친 매출이 있어요',
      message: `${st.days}일 중 ${st.soldOutDays}일 품절됐고, 그 때문에 하루 약 ${won(st.lostPerDay)}을 못 팔았을 것으로 보여요. 준비량을 ${pct(Math.min(1, st.lostPerDay / Math.max(1, st.revenuePerDay)))} 정도 늘려 보세요.`,
      impactWonPerDay: gain, priority: gain * 1.1 });
    void soldOuts;
  }
  if (inp.category && st.margin < inp.category.typicalMargin - 0.08) {
    const gain = st.revenuePerDay * (inp.category.typicalMargin - st.margin) * 0.5;
    add({ kind: 'improve', code: 'margin', title: '재료비 비중이 높아요',
      message: `마진율이 ${pct(st.margin)}로 이 업종 보통 수준(${pct(inp.category.typicalMargin)})보다 낮아요. 재료 구매 단위나 가격을 점검해 보세요.`,
      impactWonPerDay: gain, priority: gain });
  }
  if (st.feeShare > 0.25) {
    add({ kind: 'improve', code: 'fee', title: '자리 사용료 비중이 커요',
      message: `매출의 ${pct(st.feeShare)}가 자리 사용료로 나갔어요. 손익이 맞으려면 하루 손님이 ${Math.ceil(st.breakEvenCustomers)}명은 넘어야 해요. 사람이 몰리는 요일만 예약하는 것도 방법이에요.`,
      priority: st.revenuePerDay * (st.feeShare - 0.25) });
  }
  if (percentiles.exposure < 0.3 && bench.exposurePerDay > st.exposurePerDay) {
    const POS = ['entrance', 'corner', 'side', 'inner'];
    const cur = POS.indexOf(inp.stall.position);
    const curTheta = cur >= 0 ? inp.model.theta[1 + cur] : 0;
    const lift = Math.exp(inp.model.theta[1] - curTheta) - 1;
    add({ kind: 'improve', code: 'position', title: '자리가 사람 눈에 덜 띄었어요',
      message: `같은 시장 다른 자리보다 앞을 지나간 사람이 적었어요. 같은 시장의 입구 쪽 자리는 지금 자리보다 매출이 약 ${pct(Math.max(0, lift))} 높게 나오는 편이에요.`,
      priority: st.revenuePerDay * Math.max(0, lift) * st.margin * 0.5 });
  }
  // 요일별 차이: 요일별 (y − 보고서 평균)
  {
    const by = new Map<number, number[]>();
    inp.target.forEach((d) => { const a = by.get(d.dow) ?? []; a.push(d.y); by.set(d.dow, a); });
    if (by.size >= 3) {
      const avg = [...by.entries()].map(([dow, v]) => [dow, v.reduce((s, x) => s + x, 0) / v.length] as const);
      const best = avg.reduce((a, b) => (b[1] > a[1] ? b : a));
      const worst = avg.reduce((a, b) => (b[1] < a[1] ? b : a));
      const gap = Math.exp(best[1] - worst[1]) - 1;
      if (gap > 0.25) add({ kind: 'improve', code: 'schedule', title: '요일마다 차이가 커요',
        message: `날씨·요일 영향을 빼고 봐도 ${DOW_LABEL[best[0]]}요일 성과가 ${DOW_LABEL[worst[0]]}요일보다 ${pct(gap)} 높았어요. 다음 예약은 잘 되는 요일 위주로 잡아 보세요.`,
        priority: st.revenuePerDay * 0.05 });
    }
  }
  if (inp.category && inp.fit.trend < 0.4) {
    const trendy = inp.category.trendiness >= 0.5;
    add({ kind: 'improve', code: 'trend_mismatch', title: '시장 분위기와 상품 성격이 달라요',
      message: trendy
        ? '이 시장은 익숙하고 친근한 상품이 잘 팔리는 편인데, 사장님 상품은 트렌디한 쪽이에요. 맛·가격은 익숙하게, 포장만 새롭게 바꿔 보거나 젊은 방문객이 많은 시장을 함께 살펴보세요.'
        : '이 시장은 새롭고 트렌디한 상품이 잘 팔리는 편인데, 사장님 상품은 익숙한 쪽이에요. 사진 찍기 좋은 포장이나 신메뉴 하나를 더해 보세요.',
      priority: st.revenuePerDay * (0.4 - inp.fit.trend) * 0.2 });
  }
  if (inp.customerAge && inp.fit.age < 0.75) {
    const mine = AGE_BUCKETS.reduce((a, b) => (inp.customerAge![b] > inp.customerAge![a] ? b : a));
    const theirs = AGE_BUCKETS.reduce((a, b) => (inp.visitorAge[b] > inp.visitorAge[a] ? b : a));
    if (mine !== theirs) add({ kind: 'improve', code: 'target', title: '손님층과 시장 방문객이 달라요',
      message: `이 시장은 ${AGE_LABEL[theirs]} 방문객이 가장 많은데, 사장님 손님은 ${AGE_LABEL[mine]}가 가장 많았어요. ${AGE_LABEL[theirs]}에게 익숙한 메뉴를 하나 추가하거나, ${AGE_LABEL[mine]}가 많은 시장을 함께 살펴보세요.`,
      priority: st.revenuePerDay * (0.75 - inp.fit.age) * 0.3 });
  }

  // ---- 잘 맞은 점 ----
  if (placePerformance > 0.15) add({ kind: 'strength', code: 'place', title: '이 자리와 잘 맞았어요',
    message: `같은 업종이 이 자리에서 보통 내는 성과보다 ${pct(Math.exp(placePerformance) - 1)} 높았어요.`, priority: 3 });
  if (percentiles.conversion >= 0.65) add({ kind: 'strength', code: 'conversion', title: '지나가던 사람을 잘 붙잡았어요',
    message: `구매 전환율이 같은 업종 상위 ${pct(1 - percentiles.conversion)}예요.`, priority: 2 });
  if (percentiles.atv >= 0.65) add({ kind: 'strength', code: 'atv', title: '객단가가 높아요',
    message: `한 사람당 ${won(st.atv)}으로 같은 업종 상위 ${pct(1 - percentiles.atv)}예요.`, priority: 2 });
  if (inp.fit.age >= 0.8) add({ kind: 'strength', code: 'age', title: '시장 방문객과 손님층이 잘 맞아요',
    message: '이 시장을 찾는 연령대와 사장님 상품을 사는 연령대가 많이 겹쳐요.', priority: 1.5 });
  if (inp.fit.trend >= 0.8) add({ kind: 'strength', code: 'trend', title: '시장 분위기와 상품이 잘 맞아요',
    message: '이 시장의 트렌드 성향과 상품 성격이 비슷해요.', priority: 1 });
  if (inp.fit.competition >= 0.9 && percentiles.revenue >= 0.5) add({ kind: 'strength', code: 'competition', title: '경쟁이 적은 자리였어요',
    message: '같은 업종 가게가 적어 손님이 분산되지 않았어요.', priority: 1 });

  ins.sort((a, b) => (a.kind === b.kind ? b.priority - a.priority : a.kind === 'strength' ? -1 : 1));
  return { stats: st, benchmark: bench, percentiles, decomposition, placePerformance, insights: ins };
}
