-- 업데이트 002: 부산진구 예시 좌판을 유동인구 격자 위치로 옮기고 6개를 더해요 (수익 등급 A~D 시연용)
-- 이미 seed.sql 을 실행한 프로젝트에서 SQL Editor 에 붙여 넣고 Run (한 번만).

update public.stalls set lng = 129.061932, lat = 35.160981, available_from = '2026-11-27', available_to = null
  where is_sample and market = '부전시장' and spot = '청과 골목 B-03';
update public.stalls set lng = 129.059237, lat = 35.155106, available_from = '2026-11-27', available_to = null
  where is_sample and market = '서면시장' and spot = '분식 골목 H-02';
update public.stalls set lng = 129.061033, lat = 35.160614, available_from = '2026-11-27', available_to = '2026-12-26'
  where is_sample and market = '부전시장' and spot = '반찬 골목 B-11';
update public.stalls set lng = 129.059237, lat = 35.156207, available_from = '2026-11-27', available_to = '2026-12-24'
  where is_sample and market = '서면시장' and spot = '포목 골목 H-09';

insert into public.stalls (is_sample, kind, market, district, region, province, spot, size_pyeong, description, available_from, available_to, min_days, price_day, price_week, electricity, water, thumb_color, lng, lat) values
  (true, 'vacant', '부전시장', '부산 부산진구', '부산진구', '부산', '입구 코너 B-01', 1.5, '부전역 쪽 시장 입구, 오가는 손님이 많아요', '2026-11-27', null, 3, 17000, 95000, true, false, '#B5530F', 129.060584, 35.159512),
  (true, 'vacant', '부전시장', '부산 부산진구', '부산진구', '부산', '잡곡 골목 B-20', 2, '시장 안쪽 조용한 골목, 단골 위주', '2026-11-27', null, 7, 12000, 70000, true, true, '#8A5A2B', 129.060135, 35.159145),
  (true, 'vacant', '서면시장', '부산 부산진구', '부산진구', '부산', '먹자골목 H-15', 1.5, '서면 1번가 뒤편, 저녁 손님 동선', '2026-11-27', null, 3, 15000, 85000, true, true, '#7E3A6E', 129.059237, 35.154371),
  (true, 'vacation', '서면시장', '부산 부산진구', '부산진구', '부산', '건어물 골목 H-21', 2, '시장 중간 골목, 평일 낮 손님이 꾸준해요', '2026-11-27', '2026-12-20', 1, 14000, 80000, true, false, '#0F6E8C', 129.058788, 35.155106),
  (true, 'vacant', '서면시장', '부산 부산진구', '부산진구', '부산', '안쪽 골목 H-30', 1.5, '시장 가장 안쪽, 임대료가 저렴해요', '2026-11-27', null, 7, 11000, 60000, false, false, '#4D7C0F', 129.057889, 35.15584),
  (true, 'vacant', '서면시장', '부산 부산진구', '부산진구', '부산', '주차장 쪽 H-33', 1.5, '주차장 출입구 옆, 차량 손님 위주', '2026-11-27', null, 7, 10000, 55000, true, false, '#2F4A7A', 129.058788, 35.156942);
