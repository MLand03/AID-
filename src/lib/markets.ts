import type { Province } from '../types'

// 좌판을 등록할 수 있는 부울경 전통시장 목록 (좌판 등록 화면에서 골라요)
// 홍성군 시장은 server/sample-data.js 의 MARKETS 와 같은 값이에요. 시장을 늘리면 두 곳 모두 고쳐 주세요.
export interface MarketInfo {
  name: string
  district: string
  region: string
  province: Province
  lng: number
  lat: number
}

export const MARKETS: MarketInfo[] = [
  // 홍성군 (시장별 방문객 데이터가 있어서 수익 계산·추천 등급이 나와요. 좌표는 지도 표시용 대략 위치)
  { name: '홍성전통시장', district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6634, lat: 36.6006 },
  { name: '홍성상설시장', district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6642, lat: 36.5998 },
  { name: '명동상가', district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6612, lat: 36.6016 },
  { name: '월산상가', district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6565, lat: 36.5978 },
  { name: '광천전통시장', district: '충남 홍성군', region: '광천읍', province: '충남', lng: 126.6267, lat: 36.5017 },
  { name: '광천문화시장', district: '충남 홍성군', region: '광천읍', province: '충남', lng: 126.6249, lat: 36.5031 },
  { name: '갈산전통시장', district: '충남 홍성군', region: '갈산면', province: '충남', lng: 126.546, lat: 36.599 },
  { name: '남당항상가', district: '충남 홍성군', region: '서부면 남당항', province: '충남', lng: 126.471, lat: 36.536 },
  // 부울경 (방문객 데이터 준비 중)
  { name: '부평깡통시장', district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0262, lat: 35.1015 },
  { name: '자갈치시장', district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0306, lat: 35.0966 },
  { name: '국제시장', district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0283, lat: 35.1013 },
  { name: '부전시장', district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0606, lat: 35.1617 },
  { name: '서면시장', district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0593, lat: 35.1556 },
  { name: '해운대시장', district: '부산 해운대구', region: '해운대구', province: '부산', lng: 129.1617, lat: 35.1617 },
  { name: '울산중앙시장', district: '울산 중구', region: '울산 중구', province: '울산', lng: 129.3189, lat: 35.5552 },
  { name: '학성새벽시장', district: '울산 중구', region: '울산 중구', province: '울산', lng: 129.3388, lat: 35.5555 },
  { name: '양산남부시장', district: '경남 양산시', region: '양산', province: '경남', lng: 129.0378, lat: 35.3381 },
  { name: '김해동상시장', district: '경남 김해시', region: '김해', province: '경남', lng: 128.8809, lat: 35.2335 },
  { name: '마산어시장', district: '경남 창원시 마산합포구', region: '창원 마산', province: '경남', lng: 128.5733, lat: 35.2035 },
]

export const THUMB_COLORS = ['#B5530F', '#0F6E8C', '#4D7C0F', '#7E3A6E', '#2F4A7A', '#8A5A2B']
