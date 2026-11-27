// 시연 결과를 미리 계산해서 src/lib/analytics/demoResult.ts 로 저장 (화면에서 엔진을 돌리면 몇 초 걸려서)
// 실행: npx tsx scripts/build-demo-result.ts
import { writeFileSync } from 'node:fs';
import { buildDemoEngine, DEMO_PLAN, DEMO_REPORT_ID } from '../../../src/lib/analytics/demo';

const e = buildDemoEngine();
const report = e.analyzeReport(DEMO_REPORT_ID, DEMO_PLAN);
const ranking = e.rankMarkets({ category: 'dessert', ...DEMO_PLAN });
const json = JSON.stringify({ report, ranking }, (_k, v) => (typeof v === 'number' && !Number.isFinite(v) ? null : typeof v === 'number' ? Math.round(v * 10000) / 10000 : v), 1);
writeFileSync(new URL('../../../src/lib/analytics/demoResult.ts', import.meta.url),
  `// 자동 생성(scripts/build-demo-result.ts). 시연용 가상 데이터로 계산한 결과\nimport type { InsightResult, MarketRanking } from './index';\n\nexport const DEMO_RESULT = ${json} as unknown as { report: InsightResult; ranking: MarketRanking[] };\n`);
console.log('saved');
