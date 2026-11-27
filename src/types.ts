// 좌판기는 '임대차'가 아니라 '공간 사용 예약' 서비스예요.
// 점포 관리권은 임대인(상인·상인회)에게 남고, 이용자는 정해진 날짜에 좌판을 쓸 권리만 예약해요.
// 그래서 코드와 화면에서는 임대·임차·중개 대신 대여·사용·예약이라는 말을 써요.

/** 휴가 대여: 상인이 쉬는 기간에만 비는 좌판 / 공실: 상시로 비어 있는 좌판 */
export type StallKind = 'vacation' | 'vacant'

export type PriceUnit = 'day' | 'week'

export type Region = '전체 지역' | '충남 전체' | '부울경 전체' | '부산 전체' | '울산 전체' | '경남 전체'

export type Province = '충남' | '부산' | '울산' | '경남'

export interface Stall {
  id: string
  kind: StallKind
  market: string // 시장 이름. 예: 부평깡통시장
  district: string // 예: 부산 중구
  region?: string // 지도에서 묶는 구역. 예: 부산진구, 김해
  province?: Province
  spot: string // 좌판 위치. 예: 야시장 골목 A-12
  sizePyeong: number // 약 몇 평
  description: string // 한 줄 소개
  availableFrom: string // 사용 가능 시작일 (YYYY-MM-DD)
  availableTo: string | null // 사용 가능 종료일. 공실은 null(상시)
  minDays: number // 최소 사용 일수
  priceMonth: number // 월 대여료 (원) - 화면에 보여 주는 기준 가격
  priceDay: number // 하루 대여료 = 월 대여료 ÷ 30 (예약 금액은 하루 × 사용 일수)
  priceWeek: number // (예전 값, 안 씀)
  electricity: boolean
  water: boolean
  thumbColor: string // 사진 대신 쓰는 카드 색
  lng: number
  lat: number
  isSample?: boolean // 시연용 예시 좌판
  ownerId?: string | null
  photoUrl?: string | null // 좌판 사진
}

/** 지도에 띄우는 구역별 요약 */
export interface RegionSummary {
  name: string // 예: 부산 중구
  lng: number
  lat: number
  count: number
  avgPriceMonth: number
  avgPriceDay: number
  avgPriceWeek: number
}

/** 로그인 상태. member 는 Supabase 회원, guest 는 둘러보기만 */
export type Session = { type: 'guest' } | { type: 'member'; userId: string; email: string }

/** 앱 안에서의 역할. 팝업 호스트 = 좌판을 빌려 쓰는 사람, 시장 상인 = 좌판을 빌려주는 사람 */
export type Role = 'host' | 'merchant'

export type BookingStatus = 'requested' | 'accepted' | 'rejected' | 'cancelled'

/** 예약 진행 단계 하나 */
export interface BookingStep {
  label: string // 예: 단기 사용계약 서명
  date: string | null // 끝났거나 예정된 날짜 (YYYY-MM-DD)
  done: boolean
}

/** 팝업 호스트의 예약 한 건 */
export interface Booking {
  id: string
  code: string // 예약번호. 예: JP-1201-0412
  status: BookingStatus
  market: string
  spotCode: string // 예: A-12
  area: string // 예: 야시장 골목
  sizePyeong: number
  kind: StallKind
  thumbColor: string
  start: string // 사용 시작일
  end: string // 사용 마지막 날
  unit: PriceUnit
  unitPrice: number // 단위당 대여료
  units: number // 몇 주 / 며칠
  deposit: number // 보증금 (이용 후 반환)
  paid: boolean
  steps: BookingStep[]
}

/** 시장 상인의 내 좌판 */
export interface MyStall {
  id: string
  kind: StallKind
  market: string
  spotCode: string
  area: string
  sizePyeong: number
  electricity: boolean
  water: boolean
  thumbColor: string
  photoUrl?: string | null
  verified: boolean // 상인회 확인 완료
  priceMonth: number
  priceWeek: number
  priceDay: number
  vacation: { on: boolean; start: string; end: string }
  minDays: number // 최소 대여 일수
  prepDone: number[] // 휴가 전 준비에서 끝낸 항목 번호
}

/** 내 좌판에 들어온 대여 요청 */
export interface RentalRequest {
  id: string
  status: BookingStatus
  brand: string // 예: 핸드메이드 키링 '조개껍질'
  summary: string // 예: 부산 관광 기념 키링·스티커
  start: string
  end: string
  unit: PriceUnit
  units: number
  total: number
}

/** MY 화면 정보 */
export interface ProfileStats {
  name: string
  phone?: string | null
  role?: Role
  businessVerified: boolean
  // 내 상품 정보 (회원가입 직후 입력, MY 에서 수정)
  brandName?: string | null
  productSummary?: string | null
  category?: string | null
  price?: number | null
  costRate?: number | null
  extraPerDay?: number | null
  usedPopups: number
  reviews: number
  lentCount: number
}

/** 예약 요청을 보낼 때 */
export interface BookingDraft {
  stallId: string
  brandName: string
  brandSummary: string
  start: string
  end: string
}

/** 내 좌판 등록할 때 */
export interface StallDraft {
  market: string
  kind: StallKind
  spot: string
  sizePyeong: number
  description: string
  availableFrom: string
  availableTo: string | null
  minDays: number
  priceMonth: number // 월 대여료 (하루 = ÷ 30)
  electricity: boolean
  water: boolean
  ownerConsent: boolean
  photo?: File | null // 직접 찍은 좌판 사진
}
