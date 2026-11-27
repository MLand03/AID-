// 시연용 예시 좌판 데이터
// 실제 등록된 좌판이 아니에요. 시장 이름과 방문객 수는 실제 '홍성군 시장별 방문객(2019)' 자료의 시장을 썼지만,
// 좌판 번호·가격·기간은 화면 시연을 위해 만든 값이에요. 시장 좌표는 지도 표시용 대략 위치예요.
// DB를 연결하면 이 파일 대신 DB에서 읽어요 (supabase/seed.sql 도 이 파일로 만들어요).
// 로컬 Express 서버(server/index.js)와 Vercel API(api/*.js)가 같이 써요.

// region: 지도에서 묶는 구역 이름 / province: 지역 선택용
const MARKETS = {
  홍성전통시장: { district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6634, lat: 36.6006 },
  홍성상설시장: { district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6642, lat: 36.5998 },
  명동상가: { district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6612, lat: 36.6016 },
  월산상가: { district: '충남 홍성군', region: '홍성읍', province: '충남', lng: 126.6565, lat: 36.5978 },
  광천전통시장: { district: '충남 홍성군', region: '광천읍', province: '충남', lng: 126.6267, lat: 36.5017 },
  광천문화시장: { district: '충남 홍성군', region: '광천읍', province: '충남', lng: 126.6249, lat: 36.5031 },
  갈산전통시장: { district: '충남 홍성군', region: '갈산면', province: '충남', lng: 126.546, lat: 36.599 },
  남당항상가: { district: '충남 홍성군', region: '서부면 남당항', province: '충남', lng: 126.471, lat: 36.536 },
}

const COLORS = { orange: '#B5530F', teal: '#0F6E8C', green: '#4D7C0F', plum: '#7E3A6E', navy: '#2F4A7A', brown: '#8A5A2B' }

// [id, 시장, 종류, 좌판 위치(입구·코너 / 중앙 / 안쪽), 평수, 한 줄 소개, 시작, 끝(공실은 null), 최소 일수, (안 씀), (안 씀), 전기, 수도, 색]
// 가격은 아래 monthlyPrice() 가 정해요: 월 50만~70만원 사이 무작위(좌판 id 로 고정), 하루 = 월 ÷ 30
const ROWS = [
  ['h01', '홍성전통시장', 'vacant', '입구 코너 A-01', 2, '장날마다 붐비는 시장 정문 옆, 먹거리 팝업에 좋아요', '2026-11-27', null, 3, 14000, 80000, true, true, COLORS.orange],
  ['h02', '홍성전통시장', 'vacation', '안쪽 골목 A-23', 1.5, '단골 위주 조용한 골목, 상인 휴가 기간만 대여', '2026-11-27', '2026-12-27', 1, 11000, 60000, true, false, COLORS.green],
  ['h03', '홍성상설시장', 'vacant', '중앙 통로 B-07', 2, '상설 매장 사이 통로, 평일 손님이 꾸준해요', '2026-11-27', null, 7, 10000, 55000, true, true, COLORS.teal],
  ['h04', '홍성상설시장', 'vacant', '안쪽 골목 B-15', 1.5, '시장 가장 안쪽, 대여료가 저렴해요', '2026-11-27', null, 7, 7000, 40000, false, false, COLORS.brown],
  ['h05', '명동상가', 'vacant', '메인 거리 F-02', 2, '홍성읍 중심가, 하루 방문객이 가장 많은 상가', '2026-11-27', null, 3, 16000, 90000, true, true, COLORS.plum],
  ['h06', '명동상가', 'vacation', '안쪽 골목 F-11', 1.5, '메인 거리 뒤편 골목, 휴가 기간 대여', '2026-11-27', '2026-12-20', 1, 12000, 65000, true, false, COLORS.navy],
  ['h07', '월산상가', 'vacant', '코너 G-05', 2, '교차로 코너 자리, 지나가는 손님이 많아요', '2026-11-27', null, 3, 16000, 90000, true, true, COLORS.orange],
  ['h08', '월산상가', 'vacant', '중앙 G-09', 1.5, '상가 중앙 통로, 생활용품·간식에 어울려요', '2026-11-27', null, 7, 12000, 65000, true, false, COLORS.teal],
  ['h09', '광천전통시장', 'vacant', '입구 C-01', 2, '젓갈 골목으로 들어가는 입구, 장날 손님 동선', '2026-11-27', null, 3, 9000, 50000, true, true, COLORS.green],
  ['h10', '광천전통시장', 'vacation', '안쪽 골목 C-18', 1.5, '젓갈 가게 사이 안쪽 자리, 휴가 기간 대여', '2026-11-27', '2026-12-31', 1, 7000, 40000, false, true, COLORS.brown],
  ['h11', '광천문화시장', 'vacant', '중앙 광장 D-03', 2, '공연·행사가 열리는 시장 광장 옆', '2026-11-27', null, 3, 13000, 75000, true, true, COLORS.plum],
  ['h12', '광천문화시장', 'vacant', '입구 D-01', 1.5, '주차장 쪽 입구, 주말 가족 손님이 많아요', '2026-11-27', null, 3, 12000, 65000, true, false, COLORS.navy],
  ['h13', '갈산전통시장', 'vacant', '장터 입구 E-01', 2, '면 소재지 장터 입구, 주말 손님이 크게 늘어요', '2026-11-27', null, 3, 9000, 50000, true, true, COLORS.orange],
  ['h14', '갈산전통시장', 'vacation', '중앙 E-07', 1.5, '장터 중앙 자리, 휴가 기간 대여', '2026-11-27', '2026-12-24', 1, 11000, 60000, true, false, COLORS.teal],
  ['h15', '남당항상가', 'vacant', '항구 앞 H-01', 2, '항구 바로 앞, 주말 관광객이 평일의 두 배', '2026-11-27', null, 1, 18000, 105000, true, true, COLORS.navy],
  ['h16', '남당항상가', 'vacant', '수산물 골목 H-06', 2, '수산물 식당가 사이, 주말 저녁 손님 동선', '2026-11-27', null, 3, 14000, 80000, true, true, COLORS.green],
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
