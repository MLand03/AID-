// 시연용 예시 좌판 데이터
// 실제 등록된 좌판이 아니에요. 방문객 수는 실측 '홍성군 시장별 방문객(2019)' 자료를 시연용으로 부울경 시장 이름에 대입한 값이고,
// 좌판 번호·가격·기간은 화면 시연을 위해 만든 값이에요. 시장 좌표는 지도 표시용 대략 위치예요.
// DB를 연결하면 이 파일 대신 DB에서 읽어요 (supabase/seed.sql 도 이 파일로 만들어요).
// 로컬 Express 서버(server/index.js)와 Vercel API(api/*.js)가 같이 써요.

// region: 지도에서 묶는 구역 이름 / province: 지역 선택용
const MARKETS = {
  부전시장: { district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0606, lat: 35.1617 }, // 방문객 수치 원천: 명동상가
  서면시장: { district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0593, lat: 35.1556 }, // 방문객 수치 원천: 월산상가
  부평깡통시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0262, lat: 35.1015 }, // 방문객 수치 원천: 홍성전통시장
  국제시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0283, lat: 35.1013 }, // 방문객 수치 원천: 광천문화시장
  자갈치시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0306, lat: 35.0966 }, // 방문객 수치 원천: 광천전통시장
  해운대시장: { district: '부산 해운대구', region: '해운대구', province: '부산', lng: 129.1617, lat: 35.1617 }, // 방문객 수치 원천: 갈산전통시장
  울산중앙시장: { district: '울산 중구', region: '울산 중구', province: '울산', lng: 129.3189, lat: 35.5552 }, // 방문객 수치 원천: 홍성상설시장
  마산어시장: { district: '경남 창원시 마산합포구', region: '창원 마산', province: '경남', lng: 128.5733, lat: 35.2035 }, // 방문객 수치 원천: 남당항상가
}

const COLORS = { orange: '#B5530F', teal: '#0F6E8C', green: '#4D7C0F', plum: '#7E3A6E', navy: '#2F4A7A', brown: '#8A5A2B' }

// [id, 시장, 종류, 좌판 위치(입구·코너 / 중앙 / 안쪽), 평수, 한 줄 소개, 시작, 끝(공실은 null), 최소 일수, (안 씀), (안 씀), 전기, 수도, 색]
// 가격은 아래 monthlyPrice() 가 정해요: 월 50만~70만원 사이 무작위(좌판 id 로 고정), 하루 = 월 ÷ 30
const ROWS = [
  ['h01', '부평깡통시장', 'vacant', '입구 코너 A-01', 2, '야시장 입구 옆, 저녁마다 붐벼서 먹거리 팝업에 좋아요', '2026-11-27', null, 3, 14000, 80000, true, true, COLORS.orange],
  ['h02', '부평깡통시장', 'vacation', '안쪽 골목 A-23', 1.5, '단골 위주 조용한 골목, 상인 휴가 기간만 대여', '2026-11-27', '2026-12-27', 1, 11000, 60000, true, false, COLORS.green],
  ['h03', '울산중앙시장', 'vacant', '중앙 통로 B-07', 2, '상설 매장 사이 통로, 평일 손님이 꾸준해요', '2026-11-27', null, 7, 10000, 55000, true, true, COLORS.teal],
  ['h04', '울산중앙시장', 'vacant', '안쪽 골목 B-15', 1.5, '시장 가장 안쪽, 대여료가 저렴해요', '2026-11-27', null, 7, 7000, 40000, false, false, COLORS.brown],
  ['h05', '부전시장', 'vacant', '메인 거리 F-02', 2, '부전역 앞 중심가, 하루 방문객이 가장 많은 시장', '2026-11-27', null, 3, 16000, 90000, true, true, COLORS.plum],
  ['h06', '부전시장', 'vacation', '안쪽 골목 F-11', 1.5, '메인 거리 뒤편 골목, 휴가 기간 대여', '2026-11-27', '2026-12-20', 1, 12000, 65000, true, false, COLORS.navy],
  ['h07', '서면시장', 'vacant', '코너 G-05', 2, '교차로 코너 자리, 지나가는 손님이 많아요', '2026-11-27', null, 3, 16000, 90000, true, true, COLORS.orange],
  ['h08', '서면시장', 'vacant', '중앙 G-09', 1.5, '상가 중앙 통로, 생활용품·간식에 어울려요', '2026-11-27', null, 7, 12000, 65000, true, false, COLORS.teal],
  ['h09', '자갈치시장', 'vacant', '입구 C-01', 2, '건어물 골목으로 들어가는 입구, 관광객 동선', '2026-11-27', null, 3, 9000, 50000, true, true, COLORS.green],
  ['h10', '자갈치시장', 'vacation', '안쪽 골목 C-18', 1.5, '건어물 가게 사이 안쪽 자리, 휴가 기간 대여', '2026-11-27', '2026-12-31', 1, 7000, 40000, false, true, COLORS.brown],
  ['h11', '국제시장', 'vacant', '중앙 광장 D-03', 2, '영화 거리 쪽 광장 옆, 관광객이 많아요', '2026-11-27', null, 3, 13000, 75000, true, true, COLORS.plum],
  ['h12', '국제시장', 'vacant', '입구 D-01', 1.5, '주차장 쪽 입구, 주말 가족 손님이 많아요', '2026-11-27', null, 3, 12000, 65000, true, false, COLORS.navy],
  ['h13', '해운대시장', 'vacant', '장터 입구 E-01', 2, '해수욕장 쪽 입구, 주말 손님이 크게 늘어요', '2026-11-27', null, 3, 9000, 50000, true, true, COLORS.orange],
  ['h14', '해운대시장', 'vacation', '중앙 E-07', 1.5, '장터 중앙 자리, 휴가 기간 대여', '2026-11-27', '2026-12-24', 1, 11000, 60000, true, false, COLORS.teal],
  ['h15', '마산어시장', 'vacant', '항구 앞 H-01', 2, '항구 바로 앞, 주말 관광객이 평일의 두 배', '2026-11-27', null, 1, 18000, 105000, true, true, COLORS.navy],
  ['h16', '마산어시장', 'vacant', '수산물 골목 H-06', 2, '수산물 식당가 사이, 주말 저녁 손님 동선', '2026-11-27', null, 3, 14000, 80000, true, true, COLORS.green],
]

/** 월 대여료: 50만~70만원 사이 1만원 단위 무작위. 좌판 id 로 정해서 매번 같은 값이 나와요 */
export function monthlyPrice(id) {
  let h = 2166136261
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
  return (50 + (h % 21)) * 10000
}

/** 하루 대여료 = 월 대여료 ÷ 30 (원 단위 반올림) */
export const dailyFromMonthly = (month) => Math.round(month / 30)

export const stalls = ROWS.map(
  ([id, market, kind, spot, sizePyeong, description, availableFrom, availableTo, minDays, , , electricity, water, thumbColor, pos], i) => {
    const m = MARKETS[market]
    const priceMonth = monthlyPrice(id)
    const priceDay = dailyFromMonthly(priceMonth)
    // 같은 시장 안의 좌판끼리 지도에서 살짝 떨어져 보이게 해요
    const jitter = ((i % 5) - 2) * 0.0004
    return {
      id,
      kind,
      market,
      district: m.district,
      region: m.region,
      province: m.province,
      spot,
      sizePyeong,
      description,
      availableFrom,
      availableTo,
      minDays,
      priceMonth,
      priceDay,
      priceWeek: priceDay * 7,
      electricity,
      water,
      thumbColor,
      lng: pos ? pos[0] : m.lng + jitter,
      lat: pos ? pos[1] : m.lat - jitter,
    }
  },
)

/** 지도용 구역별 요약: 좌판 수, 평균 하루·주 대여료, 구역 중심 좌표 */
export function summarizeRegions(list) {
  const groups = new Map()
  for (const s of list) {
    const g = groups.get(s.region) ?? { name: s.region, province: s.province, items: [] }
    g.items.push(s)
    groups.set(s.region, g)
  }
  const avg = (arr) => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length / 1000) * 1000
  return [...groups.values()].map((g) => ({
    name: g.name,
    province: g.province,
    count: g.items.length,
    avgPriceMonth: avg(g.items.map((s) => s.priceMonth)),
    avgPriceDay: avg(g.items.map((s) => s.priceDay)),
    avgPriceWeek: avg(g.items.map((s) => s.priceWeek)),
    lng: g.items.reduce((a, s) => a + s.lng, 0) / g.items.length,
    lat: g.items.reduce((a, s) => a + s.lat, 0) / g.items.length,
  }))
}

export const regions = summarizeRegions(stalls)
