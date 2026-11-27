// 시연 데이터로 결과 확인: npx tsx scripts/demo-report.ts
import { buildDemoEngine, DEMO_PLAN, DEMO_REPORT_ID } from '../../../src/lib/analytics/demo';

const t0 = Date.now();
const engine = buildDemoEngine();
console.log(`엔진 준비 ${Date.now() - t0}ms, 관측 ${engine.days.length}일`);
const r = engine.analyzeReport(DEMO_REPORT_ID, DEMO_PLAN);
const w = (v: number) => `${Math.round(v / 1000)}천원`;
console.log('== 요약 ==', { 하루매출: w(r.summary.revenuePerDay), 하루이익: w(r.summary.profitPerDay), 궁합: Math.round(r.fit.total * 100), 계절점수: Math.round(r.fit.season * 100) });
console.log('== 계절 ==');
console.log(r.season.measuredMessage);
console.log(r.season.plannedMessage);
console.log('== 잘 맞은 점 / 개선점 ==');
r.insights.forEach((i) => console.log(`${i.kind === 'strength' ? '▲' : '▼'} ${i.title}: ${i.message}`));
console.log('== 옮기면 ==');
r.recommendations.forEach((x) => console.log(`${x.marketName}: ${x.message}`));
r.explore.forEach((x) => console.log(`(참고) ${x.marketName}: ${x.message}`));
r.movers.forEach((m) => console.log(`동종: ${m.message}`));
console.log('== 안내 =='); r.notes.forEach((n) => console.log(n));

for (const plan of [{ category: 'dessert', plannedStart: '2026-12-19' }, { category: 'goods', plannedStart: '2027-07-25' }, { category: 'jeon', plannedStart: '2027-02-01', plannedDays: 5 }]) {
  console.log(`== 예약 전 추천: ${plan.category} ${plan.plannedStart} ==`);
  engine.rankMarkets(plan).slice(0, 4).forEach((m) => console.log(`${m.marketName} 궁합 ${Math.round(m.fit.total * 100)} 하루매출 ${w(m.revenuePerDay)} (${w(m.revenueInterval[0])}~${w(m.revenueInterval[1])}) 이익 ${w(m.profitPerDay)} | ${m.reasons.join(' / ')}`));
}
