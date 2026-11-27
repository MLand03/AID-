import type { Province } from '../types'

// 좌판을 등록할 수 있는 부울경 전통시장 목록 (좌판 등록 화면에서 골라요)
// server/sample-data.js 의 MARKETS 와 이름·좌표가 같아야 해요. 시장을 늘리면 두 곳 모두 고쳐 주세요.
export interface MarketInfo {
  name: string
  district: string
  region: string
  province: Province
  lng: number
  lat: number
}

export const MARKETS: MarketInfo[] = [
  // 부울경. 부평깡통·자갈치·국제·부전·서면·해운대·울산중앙·마산어시장 8곳은 방문객 수치(시연용)가 있어서 추천 등급이 나와요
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
