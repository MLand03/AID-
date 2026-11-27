// 계절성·성수기/비수기
//
// 하루 수요 지수 (요일 제외)
//   S(시장 m, 업종 c, 날짜 t) = 시장 월지수_m(월) × 업종 계절지수_c(월) × Π 행사배수(t)
//   행사배수 = 방문객 배수 × 업종 추가 배수   (해운대 여름 휴가철, 부산불꽃축제, 명절 대목 등)
//
// 기간 지수 (요일 포함):   P(m, c, 기간) = 평균_t [ 요일지수_m(t) × S(m, c, t) ]
// 1년 기준값:              Ā(m, c) = 평균_{1년 365일} S(m, c, t)
// 측정 시기 위치:          ρ = 평균_{기록한 날} S / Ā   → ρ ≤ 0.9 비수기, ρ ≥ 1.12 성수기
//
// 쓰는 곳
//   1) normalize: 조건 보정 계수에 행사배수를 곱함 → 축제 날 매출이 실력으로 잘못 잡히지 않음
//   2) fit: season = S(예약 기간 평균) / max_월(시장 월지수 × 업종 계절지수)
//   3) 예측: 예약 기간 기준 매출 = 기록 매출 × P(지금 시장, 예약 기간) / P(지금 시장, 기록 기간)
//            옮길 때 계절 항 = ln( P(B, 예약 기간) / P(A, 예약 기간) )
import { clamp, dateDow, dateMonth, mean } from './stats';
import type { CategoryProfile, MarketEvent, MarketProfile } from './types';

const FLAT12 = new Array(12).fill(1);
const MONTH_LABEL = (m: number) => `${m + 1}월`;

export const SEASON = {
  offPeak: 0.9, // 1년 평균의 90% 이하면 비수기
  peak: 1.12, // 112% 이상이면 성수기
  eventCap: [0.2, 2.5] as [number, number], // 행사배수 곱 상한·하한
};

export function addDays(date: string, k: number): string {
  return new Date(Date.parse(date + 'T00:00:00Z') + k * 86400000).toISOString().slice(0, 10);
}
export const dateRange = (start: string, days: number): string[] => Array.from({ length: Math.max(1, days) }, (_, k) => addDays(start, k));

function inEvent(e: MarketEvent, marketId: string, date: string): boolean {
  if (e.marketIds !== '*' && !e.marketIds.includes(marketId)) return false;
  if (e.start.length === 10) return date >= e.start && date <= e.end; // 그해만
  const md = date.slice(5);
  return e.start <= e.end ? md >= e.start && md <= e.end : md >= e.start || md <= e.end; // 12-20 ~ 01-05 처럼 해를 넘김
}

export function eventsOn(events: MarketEvent[] | undefined, marketId: string, date: string): MarketEvent[] {
  return (events ?? []).filter((e) => inEvent(e, marketId, date));
}

export function eventFactor(events: MarketEvent[] | undefined, marketId: string, category: string | undefined, date: string): number {
  let f = 1;
  for (const e of eventsOn(events, marketId, date)) f *= e.footfall * (category ? e.categoryBoost?.[category] ?? 1 : 1);
  return clamp(f, SEASON.eventCap[0], SEASON.eventCap[1]);
}

/** 월별 결합 지수 = 시장 월지수 × 업종 계절지수 */
export function monthJoint(market: MarketProfile, category?: CategoryProfile): number[] {
  const cs = category?.seasonality ?? FLAT12;
  return Array.from({ length: 12 }, (_, i) => (market.monthIndex[i] ?? 1) * (cs[i] ?? 1));
}

/** 하루 수요 지수 S (요일 제외) */
export function seasonIndex(market: MarketProfile, category: CategoryProfile | undefined, date: string, events?: MarketEvent[]): number {
  return monthJoint(market, category)[dateMonth(date)] * eventFactor(events, market.id, category?.id, date);
}

/** 기간 지수 P (요일 포함) */
export function periodIndex(market: MarketProfile, category: CategoryProfile | undefined, dates: string[], events?: MarketEvent[]): number {
  return mean(dates.map((d) => (market.dowIndex[dateDow(d)] ?? 1) * seasonIndex(market, category, d, events)));
}

const annualCache = new Map<string, number>();
/** 1년 평균 S (기록한 해 기준 365일) */
export function annualIndex(market: MarketProfile, category: CategoryProfile | undefined, year: number, events?: MarketEvent[]): number {
  const key = `${market.id}|${category?.id ?? '-'}|${year}|${events?.length ?? 0}`;
  const hit = annualCache.get(key);
  if (hit !== undefined) return hit;
  const v = mean(dateRange(`${year}-01-01`, 365).map((d) => seasonIndex(market, category, d, events)));
  annualCache.set(key, v);
  return v;
}

export interface SeasonContext {
  index: number; // 1년 평균 대비 (1.2 = 평소보다 손님 20% 많은 시기)
  label: 'peak' | 'normal' | 'off';
  months: number[]; // 기간에 걸친 달(0=1월)
  events: string[]; // 겹친 행사 이름
  peakMonths: number[]; // 이 시장·업종이 가장 잘 되는 달 3개
  offMonths: number[]; // 가장 안 되는 달 2개
}

export function seasonContext(market: MarketProfile, category: CategoryProfile | undefined, dates: string[], events?: MarketEvent[]): SeasonContext {
  const year = Number(dates[0].slice(0, 4));
  const idx = mean(dates.map((d) => seasonIndex(market, category, d, events))) / Math.max(1e-9, annualIndex(market, category, year, events));
  const joint = monthJoint(market, category);
  const order = joint.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const evNames = new Set<string>();
  dates.forEach((d) => eventsOn(events, market.id, d).forEach((e) => evNames.add(e.name)));
  return {
    index: idx,
    label: idx <= SEASON.offPeak ? 'off' : idx >= SEASON.peak ? 'peak' : 'normal',
    months: [...new Set(dates.map(dateMonth))],
    events: [...evNames],
    peakMonths: order.slice(0, 3).sort((a, b) => a - b),
    offMonths: order.slice(-2).sort((a, b) => a - b),
  };
}

const pctAbs = (v: number) => `${Math.abs(Math.round(v * 100))}%`;
const monthsText = (ms: number[]) => ms.map(MONTH_LABEL).join('·');

/** 측정 시기 진단 문구 */
export function measuredSeasonMessage(ctx: SeasonContext): string {
  const when = monthsText(ctx.months);
  const ev = ctx.events.length ? ` (${ctx.events.join(', ')} 기간 포함)` : '';
  if (ctx.label === 'off')
    return `이번 기록은 비수기인 ${when}에 측정됐어요${ev}. 이 시장·업종의 1년 평균보다 손님이 약 ${pctAbs(1 - ctx.index)} 적은 시기라, 실력보다 낮게 보였을 수 있어요. 분석은 시기 영향을 빼고 계산했어요.`;
  if (ctx.label === 'peak')
    return `이번 기록은 성수기인 ${when}에 측정됐어요${ev}. 1년 평균보다 손님이 약 ${pctAbs(ctx.index - 1)} 많은 시기라, 다른 달에는 이만큼 안 나올 수 있어요. 분석은 시기 영향을 빼고 계산했어요.`;
  return `이번 기록은 평소 수준의 시기(${when})에 측정됐어요${ev}.`;
}
