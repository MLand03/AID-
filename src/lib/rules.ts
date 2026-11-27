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

export function formatMD(date: Date) {
  return `${date.getMonth() + 1}.${date.getDate()}`
}

export function addDays(date: Date, days: number) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}
