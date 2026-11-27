// 시연용 예시 좌판 데이터
// 실제 등록된 좌판이 아니에요. 시장 이름과 위치는 실제 부울경 전통시장을 썼지만,
// 좌판 번호·가격·기간은 화면 시연을 위해 만든 값이에요. DB를 연결하면 이 파일 대신 DB에서 읽어요.
// 로컬 Express 서버(server/index.js)와 Vercel API(api/*.js)가 같이 써요.

// region: 지도에서 묶는 구역 이름 / province: 지역 선택(부산·울산·경남 전체)용
const MARKETS = {
  부평깡통시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0262, lat: 35.1015 },
  자갈치시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0306, lat: 35.0966 },
  국제시장: { district: '부산 중구', region: '부산 중구', province: '부산', lng: 129.0283, lat: 35.1013 },
  부전시장: { district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0606, lat: 35.1617 },
  서면시장: { district: '부산 부산진구', region: '부산진구', province: '부산', lng: 129.0593, lat: 35.1556 },
  해운대시장: { district: '부산 해운대구', region: '해운대구', province: '부산', lng: 129.1617, lat: 35.1617 },
  울산중앙시장: { district: '울산 중구', region: '울산 중구', province: '울산', lng: 129.3189, lat: 35.5552 },
  학성새벽시장: { district: '울산 중구', region: '울산 중구', province: '울산', lng: 129.3388, lat: 35.5555 },
  양산남부시장: { district: '경남 양산시', region: '양산', province: '경남', lng: 129.0378, lat: 35.3381 },
  김해동상시장: { district: '경남 김해시', region: '김해', province: '경남', lng: 128.8809, lat: 35.2335 },
  마산어시장: { district: '경남 창원시 마산합포구', region: '창원 마산', province: '경남', lng: 128.5733, lat: 35.2035 },
}

const COLORS = { orange: '#B5530F', teal: '#0F6E8C', green: '#4D7C0F', plum: '#7E3A6E', navy: '#2F4A7A', brown: '#8A5A2B' }

// [id, 시장, 종류, 좌판 위치, 평수, 한 줄 소개, 시작, 끝(공실은 null), 최소 일수, 하루, 주, 전기, 수도, 색]
const ROWS = [
  ['s01', '부평깡통시장', 'vacation', '야시장 골목 A-12', 2, '저녁 야시장 동선 한가운데, 먹거리 팝업에 적합', '2026-12-01', '2026-12-28', 1, 25000, 140000, true, true, COLORS.orange],
  ['s02', '자갈치시장', 'vacant', '건어물 골목 C-07', 1.5, '관광객 많은 남포 쪽 입구, 기념품·굿즈 팝업 추천', '2026-11-27', null, 7, 20000, 110000, true, false, COLORS.teal],
  ['s03', '부전시장', 'vacant', '청과 골목 B-03', 3, '부전역 도보 3분, 넓은 자리라 2팀 공동 운영 가능', '2026-11-27', null, 7, 18000, 100000, true, true, COLORS.green, [129.061932, 35.160981]],
  ['s04', '국제시장', 'vacation', '먹자골목 D-21', 1.5, '주말 관광객 동선, 간식·음료 팝업에 좋아요', '2026-12-10', '2026-12-31', 1, 22000, 120000, true, true, COLORS.plum],
  ['s05', '부평깡통시장', 'vacant', '잡화 골목 E-04', 2, '야시장 입구 쪽 코너 자리, 소품·액세서리 추천', '2026-11-27', null, 3, 17000, 95000, true, false, COLORS.navy],
  ['s06', '자갈치시장', 'vacation', '활어 골목 F-15', 2.5, '바다 쪽 출구 앞, 부산 기념 굿즈 팝업 추천', '2026-12-05', '2026-12-26', 1, 21000, 115000, true, true, COLORS.brown],
  ['s07', '국제시장', 'vacant', '구제 골목 G-09', 1, '빈티지·구제 상점 사이, 작은 디자인 상품에 적합', '2026-11-27', null, 7, 15000, 85000, false, false, COLORS.teal],
  ['s08', '서면시장', 'vacant', '분식 골목 H-02', 2, '서면 번화가와 연결, 직장인 점심 동선', '2026-11-27', null, 7, 16000, 90000, true, true, COLORS.orange, [129.059237, 35.155106]],
  ['s09', '부전시장', 'vacation', '반찬 골목 B-11', 2, '아침 장보기 손님 많은 자리, 식품 팝업 추천', '2026-11-27', '2026-12-26', 1, 16000, 90000, true, true, COLORS.green, [129.061033, 35.160614]],
  ['s10', '해운대시장', 'vacant', '먹거리 골목 K-05', 2, '해운대 해수욕장 도보 5분, 관광객 많은 자리', '2026-11-27', null, 3, 28000, 160000, true, true, COLORS.navy],
  ['s11', '해운대시장', 'vacation', '입구 코너 K-01', 1.5, '시장 입구 첫 자리, 브랜드 홍보 팝업에 좋아요', '2026-12-20', '2027-01-10', 1, 25000, 140000, true, false, COLORS.plum],
  ['s12', '울산중앙시장', 'vacant', '중앙 통로 U-08', 2, '젊음의 거리와 가까워 청년 손님이 많아요', '2026-11-27', null, 7, 19000, 105000, true, true, COLORS.teal],
  ['s13', '울산중앙시장', 'vacation', '야시장 골목 U-15', 1.5, '주말 야시장 운영 구역, 먹거리 팝업 추천', '2026-12-06', '2026-12-27', 1, 20000, 110000, true, true, COLORS.orange],
  ['s14', '학성새벽시장', 'vacant', '새벽 장터 W-03', 2, '이른 아침 장보기 손님, 농산물 가공품에 적합', '2026-11-27', null, 7, 18000, 100000, true, false, COLORS.green],
  ['s15', '양산남부시장', 'vacant', '중앙 골목 Y-06', 2, '양산 원도심 장날에 손님이 크게 늘어요', '2026-11-27', null, 7, 14000, 75000, true, true, COLORS.brown],
  ['s16', '양산남부시장', 'vacation', '장터 입구 Y-01', 1.5, '장날(5·10일) 유동 인구가 많은 입구 자리', '2026-12-08', '2026-12-29', 1, 14000, 75000, true, false, COLORS.navy],
  ['s17', '김해동상시장', 'vacant', '다문화 골목 J-04', 2, '세계 음식 거리와 맞닿아 이색 먹거리에 좋아요', '2026-11-27', null, 7, 16000, 90000, true, true, COLORS.plum],
  ['s18', '김해동상시장', 'vacation', '청과 골목 J-10', 2, '주말 가족 손님 동선, 체험형 팝업 추천', '2026-12-12', '2027-01-02', 1, 16000, 90000, true, true, COLORS.orange],
  ['s19', '김해동상시장', 'vacant', '입구 코너 J-01', 1.5, '버스 정류장 바로 앞, 지나가는 손님이 많아요', '2026-11-27', null, 3, 16000, 90000, true, false, COLORS.teal],
  ['s20', '마산어시장', 'vacant', '건어물 골목 M-07', 2, '마산항 쪽 관광객 동선, 수산 가공품에 적합', '2026-11-27', null, 7, 15000, 85000, true, true, COLORS.green],
  ['s21', '마산어시장', 'vacation', '회 골목 M-12', 2, '주말 저녁 손님이 많은 자리, 주류 제외 먹거리 추천', '2026-12-15', '2027-01-05', 1, 15000, 85000, true, true, COLORS.brown],
  ['s22', '서면시장', 'vacation', '포목 골목 H-09', 1.5, '한복·원단 가게 사이, 수공예 팝업에 어울려요', '2026-11-27', '2026-12-24', 1, 17000, 95000, true, false, COLORS.navy, [129.059237, 35.156207]],
  // 부산진구 추가 예시 (유동인구 데이터가 있는 곳이라 수익 등급을 매길 수 있어요)
  ['s23', '부전시장', 'vacant', '입구 코너 B-01', 1.5, '부전역 쪽 시장 입구, 오가는 손님이 많아요', '2026-11-27', null, 3, 17000, 95000, true, false, COLORS.orange, [129.060584, 35.159512]],
  ['s24', '부전시장', 'vacant', '잡곡 골목 B-20', 2, '시장 안쪽 조용한 골목, 단골 위주', '2026-11-27', null, 7, 12000, 70000, true, true, COLORS.brown, [129.060135, 35.159145]],
  ['s25', '서면시장', 'vacant', '먹자골목 H-15', 1.5, '서면 1번가 뒤편, 저녁 손님 동선', '2026-11-27', null, 3, 15000, 85000, true, true, COLORS.plum, [129.059237, 35.154371]],
  ['s26', '서면시장', 'vacation', '건어물 골목 H-21', 2, '시장 중간 골목, 평일 낮 손님이 꾸준해요', '2026-11-27', '2026-12-20', 1, 14000, 80000, true, false, COLORS.teal, [129.058788, 35.155106]],
  ['s27', '서면시장', 'vacant', '안쪽 골목 H-30', 1.5, '시장 가장 안쪽, 임대료가 저렴해요', '2026-11-27', null, 7, 11000, 60000, false, false, COLORS.green, [129.057889, 35.15584]],
  ['s28', '서면시장', 'vacant', '주차장 쪽 H-33', 1.5, '주차장 출입구 옆, 차량 손님 위주', '2026-11-27', null, 7, 10000, 55000, true, false, COLORS.navy, [129.058788, 35.156942]],
]

export const stalls = ROWS.map(
  ([id, market, kind, spot, sizePyeong, description, availableFrom, availableTo, minDays, priceDay, priceWeek, electricity, water, thumbColor, pos], i) => {
    const m = MARKETS[market]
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
      priceDay,
      priceWeek,
      electricity,
      water,
      thumbColor,
      // 부산진구 좌판은 실제 유동인구 격자가 있는 위치에 놓아요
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
    avgPriceDay: avg(g.items.map((s) => s.priceDay)),
    avgPriceWeek: avg(g.items.map((s) => s.priceWeek)),
    lng: g.items.reduce((a, s) => a + s.lng, 0) / g.items.length,
    lat: g.items.reduce((a, s) => a + s.lat, 0) / g.items.length,
  }))
}

export const regions = summarizeRegions(stalls)
