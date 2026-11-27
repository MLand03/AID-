// 좌판기는 '임대차'가 아니라 '공간 사용 예약' 서비스예요.
// 점포 관리권은 임대인(상인·상인회)에게 남고, 이용자는 정해진 날짜에 좌판을 쓸 권리만 예약해요.
// 그래서 코드와 화면에서는 임대·임차·중개 대신 대여·사용·예약이라는 말을 써요.

/** 휴가 대여: 상인이 쉬는 기간에만 비는 좌판 / 공실: 상시로 비어 있는 좌판 */
export type StallKind = 'vacation' | 'vacant'

export type PriceUnit = 'day' | 'week'

export type Region = '부산 전체' | '울산 전체' | '경남 전체' | '부울경 전체'

export interface Stall {
  id: string
  kind: StallKind
  market: string // 시장 이름. 예: 부평깡통시장
  district: string // 예: 부산 중구
  spot: string // 좌판 위치. 예: 야시장 골목 A-12
  sizePyeong: number // 약 몇 평
  description: string // 한 줄 소개
  availableFrom: string // 사용 가능 시작일 (YYYY-MM-DD)
  availableTo: string | null // 사용 가능 종료일. 공실은 null(상시)
  minDays: number // 최소 사용 일수
  priceDay: number // 하루 사용료 (원)
  priceWeek: number // 일주일 사용료 (원)
  electricity: boolean
  water: boolean
  thumbColor: string // 사진 대신 쓰는 카드 색
  lng: number
  lat: number
}

/** 지도에 띄우는 구역별 요약 */
export interface RegionSummary {
  name: string // 예: 부산 중구
  lng: number
  lat: number
  count: number
  avgPriceDay: number
  avgPriceWeek: number
}

/** 로그인 상태. DB를 붙이기 전이라 게스트만 실제로 동작해요. */
export type Session = { type: 'guest' } | { type: 'member'; email: string }
