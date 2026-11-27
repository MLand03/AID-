// 계절 보정 검증(가상 데이터): 같은 사장님이 같은 시장에서 다른 시기에 다시 장사한 경우,
// 이전 기록으로 다음 기록의 하루 매출을 맞혀 봄.  ① 그대로 씀  ② 예약 기간 기준 계절 보정
// 실행: npx tsx scripts/season-check.ts
import { buildDemoDataset } from '../../../src/lib/analytics/demo';
import { periodIndex } from '../../../src/lib/analytics/season';

const ds = buildDemoDataset();
const mk = new Map(ds.markets.map((m) => [m.id, m]));
const cat = new Map(ds.categories.map((c) => [c.id, c]));
const by = new Map<string, typeof ds.reports>();
ds.reports.forEach((r) => { const a = by.get(r.merchantId) ?? []; a.push(r); by.set(r.merchantId, a); });
const rpd = (r: (typeof ds.reports)[number]) => r.days.reduce((s, d) => s + d.revenue, 0) / r.days.length;
let n = 0, eNaive = 0, eSeason = 0;
by.forEach((list) => {
  list.sort((a, b) => a.days[0].date.localeCompare(b.days[0].date));
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    if (a.marketId !== b.marketId || a.stallId !== b.stallId) continue;
    const m = mk.get(a.marketId)!, c = cat.get(a.category);
    const shift = periodIndex(m, c, b.days.map((d) => d.date), ds.events) / periodIndex(m, c, a.days.map((d) => d.date), ds.events);
    const truth = Math.log(rpd(b));
    eNaive += Math.abs(Math.log(rpd(a)) - truth);
    eSeason += Math.abs(Math.log(rpd(a) * shift) - truth);
    n++;
  }
});
console.log(`같은 자리 재예약 ${n}건: 그대로 쓰면 평균 오차 ${(Math.expm1(eNaive / n) * 100).toFixed(0)}%, 계절·행사 보정하면 ${(Math.expm1(eSeason / n) * 100).toFixed(0)}%`);
