// ─────────────────────────────────────────────────────────────
// 좌판기 수익 예측 엔진 (MVP)
//
// 리테일 공식: 매출 = 방문객 × 구매 전환율 × 객단가
// 우리는 '방문객' 앞에 공공 유동인구 데이터를 붙여서, 좌판 위치마다·요일마다 다르게 계산해요.
//
//   ① 지나가는 사람  P = Σ(영업시간 h) c(요일, h) × 60 ÷ T
//   ② 멈추는 사람    V = P × α
//   ③ 사는 사람      B = min( V × β ÷ (1 + 0.2n), 하루 최대 판매량 )
//   ④ 하루 매출      S = B × 객단가
//   ⑤ 하루 순이익    S × (1 − 원가율) − 하루 대여료 − 하루 기타비용
//   ⑥ 총 순이익      예약 기간의 하루 순이익 합
//   ⑦ ROI           총 순이익 ÷ (총 대여료 + 총 재료비 + 총 기타비용)
//   ⑧ 등급           A ≥ 80%, B ≥ 30%, C ≥ 0%, D < 0%
//
// c(요일, h): 좌판 반경 50m 안 격자들의 '1분간 유동인구' 합 (최근 2주, 같은 요일·시각 평균)
// 데이터: 부산진구 S-서비스 유동인구분석 → tools/fetch-crowd.mjs 가 public/data/crowd-busanjin.json 으로 저장
// α·β 등은 처음엔 가정값이고, 팝업이 끝난 뒤 실제 손님 수로 보정할 값이에요.
// ─────────────────────────────────────────────────────────────
import { addDays, parseDate, toYMD } from './rules'
import type { Stall } from '../types'

/** 모든 가정값을 한곳에 모았어요. 발표·보정 때 여기만 바꾸면 돼요. */
export const ASSUMPTIONS = {
  radiusM: 50, // 좌판 주변 몇 m 안의 유동인구를 볼지
  dwellMin: 5, // 한 사람이 그 구역에 머무는 평균 시간(분) → 1분 인원을 통행량으로 바꿀 때 씀
  stopRate: 0.01, // α: 지나가는 사람 중 좌판 앞에 멈추는 비율
  competitionPenalty: 0.2, // 같은 업종 가게 1곳마다 줄어드는 정도
  maxSalesPerHour: 30, // 혼자 1시간에 팔 수 있는 최대 개수
  rangeLow: 0.5, // 보수적: α × 0.5
  rangeHigh: 1.5, // 낙관적: α × 1.5
}

export const GRADE_CUTS = { A: 0.8, B: 0.3, C: 0 } as const
export type Grade = 'A' | 'B' | 'C' | 'D'

export const CATEGORIES = {
  food: { label: '먹거리', buyRate: 0.2 },
  drink: { label: '음료', buyRate: 0.15 },
  goods: { label: '굿즈·소품', buyRate: 0.1 },
  fashion: { label: '의류·잡화', buyRate: 0.08 },
} as const
export type Category = keyof typeof CATEGORIES

/** 팝업 운영자가 정하는 조건 */
export interface ProfitSettings {
  category: Category
  price: number // 객단가 (손님 1명이 쓰는 돈)
  costRate: number // 원가율 0~1
  extraPerDay: number // 하루 기타비용 (포장, 교통 등)
  start: string // 사용 시작일
  end: string // 사용 마지막 날
}

export function defaultSettings(today = new Date()): ProfitSettings {
  return {
    category: 'food',
    price: 8000,
    costRate: 0.4,
    extraPerDay: 10000,
    start: toYMD(today),
    end: toYMD(addDays(today, 13)), // 2주
  }
}

// ── 유동인구 데이터 ──────────────────────────────────────

export interface CrowdData {
  source: string
  range: { from: string; to: string }
  hours: number[]
  grids: Record<string, { lng: number; lat: number }>
  profile: Record<string, number[][]> // 격자 → [요일 0~6][시각]
}

let crowdPromise: Promise<CrowdData | null> | null = null

export function loadCrowd(): Promise<CrowdData | null> {
  crowdPromise ??= fetch('/data/crowd-busanjin.json')
    .then((r) => (r.ok ? (r.json() as Promise<CrowdData>) : null))
    .catch(() => null)
  return crowdPromise
}

/** 이 좌판이 유동인구 데이터가 있는 지역인지 (지금은 부산진구만) */
export function hasCrowdData(stall: Pick<Stall, 'district'>) {
  return stall.district.includes('부산진구')
}

function distanceM(lng1: number, lat1: number, lng2: number, lat2: number) {
  const dx = (lng1 - lng2) * Math.cos((lat1 * Math.PI) / 180) * 111320
  const dy = (lat1 - lat2) * 110540
  return Math.hypot(dx, dy)
}

/** 좌판 주변의 요일별 '1분 인원 하루 합' (영업시간 각 시각 값을 더한 것). 데이터가 없으면 null */
export function crowdIndexByWeekday(stall: Stall, data: CrowdData | null): number[] | null {
  if (!data || !hasCrowdData(stall)) return null
  const near = Object.entries(data.grids)
    .filter(([, g]) => distanceM(g.lng, g.lat, stall.lng, stall.lat) <= ASSUMPTIONS.radiusM)
    .map(([id]) => id)
  return [0, 1, 2, 3, 4, 5, 6].map((wd) =>
    near.reduce((sum, id) => sum + (data.profile[id]?.[wd] ?? []).reduce((a, b) => a + b, 0), 0),
  )
}

/** 하루에 좌판 앞을 지나가는 사람 (① P) */
export function passersbyFromIndex(index: number) {
  return (index * 60) / ASSUMPTIONS.dwellMin
}

/** 카드에 보여 줄 하루 평균 유동인구 */
export function averagePassersby(stall: Stall, data: CrowdData | null): number | null {
  const idx = crowdIndexByWeekday(stall, data)
  if (!idx) return null
  return passersbyFromIndex(idx.reduce((a, b) => a + b, 0) / 7)
}

// ── 수익 계산 ────────────────────────────────────────────

export interface DayEstimate {
  date: string
  weekday: number
  passersby: number
  buyers: number
  sales: number
  net: number
}

export interface ProfitEstimate {
  grade: Grade
  roi: number
  net: number // 총 순이익 (기본)
  netLow: number // 보수적
  netHigh: number // 낙관적
  sales: number // 총 매출
  invest: number // 총 투자금 (대여료 + 재료비 + 기타비용)
  rentTotal: number
  days: DayEstimate[]
  avgPassersby: number
  avgBuyers: number
  breakEvenBuyers: number // 하루 몇 명이 사면 본전인지
  rentUnit: 'week' | 'day'
}

export function gradeOf(roi: number): Grade {
  if (roi >= GRADE_CUTS.A) return 'A'
  if (roi >= GRADE_CUTS.B) return 'B'
  if (roi >= GRADE_CUTS.C) return 'C'
  return 'D'
}

export function periodDays(start: string, end: string): string[] {
  const out: string[] = []
  if (!start || !end || end < start) return out
  for (let d = parseDate(start); toYMD(d) <= end && out.length < 60; d = addDays(d, 1)) out.push(toYMD(d))
  return out
}

/** 좌판 대여료: DB 예약 규칙과 같아요 (7일 단위면 주 가격, 아니면 하루 가격 × 일수) */
export function rentFor(stall: Pick<Stall, 'priceDay' | 'priceWeek'>, days: number) {
  if (days > 0 && days % 7 === 0) return { total: (days / 7) * stall.priceWeek, unit: 'week' as const }
  return { total: days * stall.priceDay, unit: 'day' as const }
}

function run(stall: Stall, s: ProfitSettings, index: number[], dates: string[], stopRate: number) {
  const n = dates.length
  const rent = rentFor(stall, n)
  const rentDay = rent.total / n
  const buyRate = CATEGORIES[s.category].buyRate
  const cap = ASSUMPTIONS.maxSalesPerHour * 10 // 영업 10시간
  const competitors = 0 // 같은 업종 가게 수 (데이터 연결 전이라 0)
  const days: DayEstimate[] = dates.map((date) => {
    const weekday = parseDate(date).getDay()
    const passersby = passersbyFromIndex(index[weekday])
    const buyers = Math.min(
      (passersby * stopRate * buyRate) / (1 + ASSUMPTIONS.competitionPenalty * competitors),
      cap,
    )
    const sales = buyers * s.price
    const net = sales * (1 - s.costRate) - rentDay - s.extraPerDay
    return { date, weekday, passersby, buyers, sales, net }
  })
  const sales = days.reduce((a, d) => a + d.sales, 0)
  const net = days.reduce((a, d) => a + d.net, 0)
  const invest = rent.total + sales * s.costRate + s.extraPerDay * n
  return { days, sales, net, invest, rent }
}

/** 좌판 하나의 예상 수익과 등급. 데이터가 없거나 기간이 1~30일이 아니면 null */
export function estimateProfit(stall: Stall, s: ProfitSettings, data: CrowdData | null): ProfitEstimate | null {
  const index = crowdIndexByWeekday(stall, data)
  const dates = periodDays(s.start, s.end)
  if (!index || dates.length < 1 || dates.length > 30) return null
  const base = run(stall, s, index, dates, ASSUMPTIONS.stopRate)
  const low = run(stall, s, index, dates, ASSUMPTIONS.stopRate * ASSUMPTIONS.rangeLow)
  const high = run(stall, s, index, dates, ASSUMPTIONS.stopRate * ASSUMPTIONS.rangeHigh)
  const roi = base.invest > 0 ? base.net / base.invest : 0
  const n = dates.length
  const margin = s.price * (1 - s.costRate)
  return {
    grade: gradeOf(roi),
    roi,
    net: base.net,
    netLow: low.net,
    netHigh: high.net,
    sales: base.sales,
    invest: base.invest,
    rentTotal: base.rent.total,
    rentUnit: base.rent.unit,
    days: base.days,
    avgPassersby: base.days.reduce((a, d) => a + d.passersby, 0) / n,
    avgBuyers: base.days.reduce((a, d) => a + d.buyers, 0) / n,
    breakEvenBuyers: margin > 0 ? Math.ceil((base.rent.total / n + s.extraPerDay) / margin) : Infinity,
  }
}

/** 화면에 보여 주는 추천 등급 이름 (안쪽 코드는 A~D 를 그대로 써요) */
export const GRADE_LABEL: Record<Grade, string> = {
  A: '강력 추천',
  B: '추천',
  C: '조건부 추천',
  D: '대안 제시',
}

export const GRADE_TEXT: Record<Grade, string> = {
  A: '투자 대비 높은 수익을 기대할 수 있어요',
  B: '수익을 기대할 수 있어요',
  C: '본전 근처예요. 날짜·가격을 조정하면 좋아져요',
  D: '손실이 예상돼요. 다른 좌판이나 조건을 추천해요',
}

/** 사람 수를 '1.2만 명' 처럼 */
export function formatPeople(n: number) {
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}만 명`
  if (n >= 1000) return `${Math.round(n / 100) / 10}천 명`
  return `${Math.round(n)}명`
}

/** 돈을 '131만원', '-4.8만원' 처럼 */
export function formatWon(n: number) {
  const man = n / 10000
  const abs = Math.abs(man)
  const text = abs >= 100 ? Math.round(abs).toString() : abs.toFixed(1).replace(/\.0$/, '')
  return `${n < 0 ? '-' : ''}${text}만원`
}

/** 등급별 색: 강력 추천(진한 녹색) → 대안 제시(연한 녹색)로 점점 연해져요 */
export const GRADE_COLOR: Record<Grade, string> = {
  A: '#14632f',
  B: '#2f8a4c',
  C: '#7dbf8e',
  D: '#cfe7d5',
}

/** 등급 색 위에 올리는 글자색 (연한 녹색 위에는 진한 녹색 글자) */
export const GRADE_INK: Record<Grade, string> = {
  A: '#ffffff',
  B: '#ffffff',
  C: '#0f3d1e',
  D: '#1f5a33',
}

/** 탭 글자색: 강력 추천(진한 녹색) → 대안 제시(연한 녹색). 회색 바탕에서도 읽히게 가장 연한 색도 너무 옅지 않게 했어요 */
export const GRADE_TEXT_COLOR: Record<Grade, string> = {
  A: '#0e4f24',
  B: '#1d6f37',
  C: '#348a4d',
  D: '#5a9f6c',
}
