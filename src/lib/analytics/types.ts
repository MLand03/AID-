// 좌판기 장사분석 엔진: 데이터 타입
// 사용자 화면에는 결과 문장과 숫자만 보여 주고, 이 타입과 수식은 서버에서만 쓴다.

export const AGE_BUCKETS = ['teen', '20s', '30s', '40s', '50s', '60plus'] as const;
export type AgeBucket = (typeof AGE_BUCKETS)[number];
export type AgeDist = Record<AgeBucket, number>;

export type Weather = 'clear' | 'cloudy' | 'rain' | 'snow' | 'heat' | 'cold';
export type StallPosition = 'entrance' | 'main' | 'corner' | 'side' | 'inner';
export type Verification = 'none' | 'receipt' | 'pos';

/** 예약이 끝난 뒤 사장님이 하루 단위로 입력하는 장사 기록 */
export interface DailyEntry {
  date: string; // YYYY-MM-DD
  openStartMinute?: number; // 문 연 시각 (자정 기준 분). 예: 10시 = 600
  openMinutes: number; // 실제 장사한 시간(분)
  customers: number; // 결제 건수
  revenue: number; // 매출(원)
  cogs: number; // 재료·원가(원)
  otherCost?: number; // 포장·운반 등 기타 변동비(원)
  laborCost?: number; // 본인 외 인건비(원)
  passersby?: number; // 직접 센 지나간 사람 수(선택)
  ageCounts?: Partial<Record<AgeBucket, number>>; // 손님 연령대(눈대중 가능)
  foreignShare?: number; // 외국인 손님 비율 0~1
  repeatCustomers?: number; // 다시 온 손님 수
  soldOutAtMinute?: number; // 문 연 뒤 몇 분에 다 팔렸는지(품절 없으면 비움)
  weather?: Weather;
}

export interface SalesReport {
  id: string;
  bookingId: string;
  merchantId: string; // 팝업 운영자(호스트)
  stallId: string;
  marketId: string;
  category: string; // 업종 코드
  stallFeeTotal: number; // 예약 결제 금액(사용료 합계)
  days: DailyEntry[];
  verification: Verification;
  submittedAt: string; // ISO
}

export interface MarketProfile {
  id: string;
  name: string;
  region: string;
  residentAge: AgeDist; // 행정동 주민등록 인구 연령 비율
  visitorAge?: AgeDist; // 방문객 조사·카드 데이터 등(있으면)
  footfallDaily: number; // 평일 평균 하루 방문객 추정
  dowIndex: number[]; // 요일 지수 7개(월~일, 평균 1)
  monthIndex: number[]; // 월 지수 12개(평균 1)
  hourlyShare?: number[]; // 시간대별 방문 비율 24개(합 1)
  touristShare: number; // 외지·외국인 관광객 비율 0~1
  youngShare?: number; // 방문객 중 20~39세 비율(없으면 연령 분포로 계산)
  newStoreSurvival?: number; // 최근 신규 점포 1년 생존율 0~1
  snsGrowth?: number; // SNS 언급량 전년 대비 증가율(0.2 = 20%)
  dessertCafeDensity?: number; // 반경 500m 디저트·카페 수
  categoryCounts: Record<string, number>; // 시장 안 동일 업종 점포 수
  avgDailyFee: number; // 평균 하루 사용료(원)
}

export interface StallProfile {
  id: string;
  marketId: string;
  areaPyeong: number;
  position: StallPosition;
  hasPower: boolean;
  hasWater: boolean;
  dailyFee: number; // 하루 사용료(원)
}

export interface CategoryProfile {
  id: string;
  name: string;
  targetAge: AgeDist; // 이 업종을 주로 사는 연령 분포
  trendiness: number; // 0(익숙함)~1(트렌디)
  foreignAppeal: number; // 0~1 외국인 선호도
  seasonality: number[]; // 월별 지수 12개(평균 1)
  typicalMargin: number; // 업종 평균 마진율 0~1
  atvBand: [number, number]; // 정상 객단가 범위(원)
  agglomeration: number; // 같은 업종이 몇 곳까지는 오히려 도움이 되는지(먹거리 골목 효과)
  weatherSensitivity?: Partial<Record<Weather, number>>;
}

/**
 * 시장 행사·명절·휴가철 (월 지수만으로는 안 잡히는 날짜 단위 성수기/비수기)
 *   start/end: 'MM-DD' 면 매년 반복, 'YYYY-MM-DD' 면 그해만(설·추석처럼 음력 날짜)
 *   footfall: 그 기간 방문객 배수(1.3 = +30%, 0.4 = 대부분 쉬는 날)
 *   categoryBoost: 업종별 추가 배수(명절 전 전·반찬 수요 등)
 */
export interface MarketEvent {
  id: string;
  name: string;
  marketIds: string[] | '*'; // '*' = 모든 시장
  start: string;
  end: string;
  footfall: number;
  categoryBoost?: Record<string, number>;
  kind: 'festival' | 'holiday' | 'vacation' | 'closed';
}

export interface Dataset {
  reports: SalesReport[];
  markets: MarketProfile[];
  stalls: StallProfile[];
  categories: CategoryProfile[];
  events?: MarketEvent[];
}

/** 정규화를 거친 하루 단위 관측치 */
export interface NormalizedDay {
  reportId: string;
  merchantId: string;
  marketId: string;
  stallId: string;
  category: string;
  date: string;
  dow: number; // 0=월
  month: number; // 0=1월
  dayIndex: number; // 예약 기간 안에서 몇 번째 날(0부터)
  revenue: number;
  latentRevenue: number; // 품절 보정한 수요
  lostSales: number;
  customers: number;
  atv: number;
  exposure: number; // 좌판 앞 노출 인원 추정
  conversion: number;
  timeIndex: number; // 요일·월·날씨·시간 보정 계수
  normRevenue: number; // 조건 보정 매출
  y: number; // ln(조건 보정 매출)
  profit: number;
  margin: number;
  fee: number;
  laborCost: number;
  weight: number; // 최종 관측 가중치
  flags: string[];
  x: number[]; // 자리 공변량
}
