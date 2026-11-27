import type { PriceUnit } from '../types'

// 공간 사용 예약 원칙
// - 한 번에 예약할 수 있는 기간은 1일 ~ 30일이에요. 그보다 길면 사실상 임대차로 볼 수 있어서 막아요.
// - 최소 사용 기간은 좌판마다 임대인이 정해요 (아직 기본값 미정, 지금은 1일).
export const MIN_USE_DAYS = 1
export const MAX_USE_DAYS = 30

export function formatPrice(won: number) {
  const man = won / 10000
  return `${Number.isInteger(man) ? man : man.toFixed(1)}만원`
}

export function formatShortPrice(won: number) {
  const man = won / 10000
  return `${Number.isInteger(man) ? man : man.toFixed(1)}만`
}

export const unitLabel: Record<PriceUnit, string> = { day: '일', week: '주' }

/** 하루 대여료 = 월 대여료 ÷ 30 (원 단위 반올림). 예약 대여료 = 하루 대여료 × 사용 일수 */
export function dailyRent(stall: { priceMonth?: number; priceDay: number }) {
  return stall.priceMonth ? Math.round(stall.priceMonth / 30) : stall.priceDay
}

/** 21,333원 처럼 원 단위까지 */
export function formatWonExact(won: number) {
  return `${Math.round(won).toLocaleString()}원`
}

export function formatMD(date: Date) {
  return `${date.getMonth() + 1}.${date.getDate()}`
}

export function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** '2026-12-01' → Date (시간대 영향 없이 그 날짜 0시) */
export function parseDate(ymd: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toYMD(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

/** 12.1 (월) */
export function formatMDW(ymd: string) {
  const d = parseDate(ymd)
  return `${formatMD(d)} (${WEEKDAYS[d.getDay()]})`
}

export function startOfToday() {
  const t = new Date()
  return new Date(t.getFullYear(), t.getMonth(), t.getDate())
}

/** 두 날짜 사이 일수 (b - a) */
export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

/** 시작일부터 마지막 날까지 포함한 사용 일수 */
export function countUseDays(start: string, end: string) {
  return daysBetween(parseDate(start), parseDate(end)) + 1
}

/** 2주, 3일처럼 기간 표시 */
export function formatUnits(unit: PriceUnit, units: number) {
  return `${units}${unit === 'week' ? '주' : '일'}`
}

/** 아직 서버가 없는 버튼을 눌렀을 때 붙이는 안내 문구 */
export const SOON = '서버를 연결하면 사용할 수 있어요'
