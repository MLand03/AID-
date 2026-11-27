-- 업데이트 007: 가격을 월 단위로 바꿔요
-- 이미 만든 프로젝트에서 SQL Editor 에 붙여 넣고 Run (한 번만). 006 을 먼저 실행해야 해요.
-- 1) stalls.price_month(월 대여료) 칸 추가, 기존 좌판은 하루 × 30 으로 채움
-- 2) 예약 대여료 = 하루 대여료(월 ÷ 30) × 사용 일수 (주 단위 계산 없앰)
-- 3) 지도 구역 요약에 월 평균 추가
-- 4) 홍성군 예시 좌판 16개 가격: 월 50만~70만원 사이 무작위

alter table public.stalls add column if not exists price_month int check (price_month is null or price_month > 0);
update public.stalls set price_month = price_day * 30 where price_month is null;
grant insert (price_month) on public.stalls to authenticated;
grant update (price_month) on public.stalls to authenticated;

create or replace function public.prepare_booking()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  s public.stalls;
  days int;
begin
  select * into s from public.stalls where id = new.stall_id;
  if s.id is null then raise exception '좌판을 찾을 수 없어요'; end if;
  if s.owner_id = auth.uid() then raise exception '내 좌판은 예약할 수 없어요'; end if;
  days := new.end_date - new.start_date + 1;
  if days < s.min_days then raise exception '이 좌판은 최소 %일부터 예약할 수 있어요', s.min_days; end if;
  if new.start_date < s.available_from or (s.available_to is not null and new.end_date > s.available_to) then
    raise exception '대여 가능한 기간이 아니에요';
  end if;
  new.host_id := auth.uid();
  new.status := 'requested';
  -- 대여료 = 하루 대여료(월 대여료 ÷ 30) × 사용 일수
  new.unit := 'day';
  new.units := days;
  new.unit_price := coalesce(round(s.price_month / 30.0)::int, s.price_day);
  new.deposit := 100000;
  new.code := 'JP-' || to_char(new.start_date, 'MMDD') || '-' || lpad((floor(random() * 10000))::int::text, 4, '0');
  return new;
end;
$$;

create or replace view public.region_summary with (security_invoker = true) as
select
  region as name,
  province,
  count(*)::int as count,
  (round(avg(price_day) / 1000) * 1000)::int as avg_price_day,
  (round(avg(price_week) / 1000) * 1000)::int as avg_price_week,
  avg(lng) as lng,
  avg(lat) as lat,
  (round(avg(coalesce(price_month, price_day * 30)) / 10000) * 10000)::int as avg_price_month
from public.stalls
where (is_sample or owner_consent)
  and (is_sample or kind = 'vacant' or vacation_on)
group by region, province;

grant select on public.region_summary to anon, authenticated;

update public.stalls set price_month = 640000, price_day = 21333, price_week = 149331 where is_sample and market = '홍성전통시장' and spot = '입구 코너 A-01';
update public.stalls set price_month = 580000, price_day = 19333, price_week = 135331 where is_sample and market = '홍성전통시장' and spot = '안쪽 골목 A-23';
update public.stalls set price_month = 530000, price_day = 17667, price_week = 123669 where is_sample and market = '홍성상설시장' and spot = '중앙 통로 B-07';
update public.stalls set price_month = 700000, price_day = 23333, price_week = 163331 where is_sample and market = '홍성상설시장' and spot = '안쪽 골목 B-15';
update public.stalls set price_month = 650000, price_day = 21667, price_week = 151669 where is_sample and market = '명동상가' and spot = '메인 거리 F-02';
update public.stalls set price_month = 590000, price_day = 19667, price_week = 137669 where is_sample and market = '명동상가' and spot = '안쪽 골목 F-11';
update public.stalls set price_month = 540000, price_day = 18000, price_week = 126000 where is_sample and market = '월산상가' and spot = '코너 G-05';
update public.stalls set price_month = 670000, price_day = 22333, price_week = 156331 where is_sample and market = '월산상가' and spot = '중앙 G-09';
update public.stalls set price_month = 620000, price_day = 20667, price_week = 144669 where is_sample and market = '광천전통시장' and spot = '입구 C-01';
update public.stalls set price_month = 700000, price_day = 23333, price_week = 163331 where is_sample and market = '광천전통시장' and spot = '안쪽 골목 C-18';
update public.stalls set price_month = 540000, price_day = 18000, price_week = 126000 where is_sample and market = '광천문화시장' and spot = '중앙 광장 D-03';
update public.stalls set price_month = 600000, price_day = 20000, price_week = 140000 where is_sample and market = '광천문화시장' and spot = '입구 D-01';
update public.stalls set price_month = 650000, price_day = 21667, price_week = 151669 where is_sample and market = '갈산전통시장' and spot = '장터 입구 E-01';
update public.stalls set price_month = 690000, price_day = 23000, price_week = 161000 where is_sample and market = '갈산전통시장' and spot = '중앙 E-07';
update public.stalls set price_month = 530000, price_day = 17667, price_week = 123669 where is_sample and market = '남당항상가' and spot = '항구 앞 H-01';
update public.stalls set price_month = 590000, price_day = 19667, price_week = 137669 where is_sample and market = '남당항상가' and spot = '수산물 골목 H-06';
