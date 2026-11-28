-- 업데이트 010: 자동 로그인 계정(demo@jwapangi.app)에 시연 데이터 채우기
-- 009 를 먼저 실행하고, 이 SQL 전체를 SQL Editor 에 붙여 넣고 Run.
-- 여러 번 실행해도 돼요 (이 계정의 예약·좌판·찜을 지우고 다시 만들어요). 날짜는 2026-11-28 기준.
--
-- 예약 탭 (내가 예약한 좌판)
--   진행 중: 서면시장 11.24~11.30 (확정·결제·입점 완료)
--   예정:    해운대시장 12.05~12.11 (확정·결제 완료), 국제시장 12.19~12.25 (상인 확인 중)
--   지난:    부평깡통시장 11.10~11.16 (보증금 반환까지 완료), 자갈치시장 10.20~10.26 (완료),
--            울산중앙시장 11.02~11.06 (상인 거절), 마산어시장 12.01~12.03 (요청 취소)
-- 내 좌판 탭 (내가 올린 좌판): 부전시장 휴가 대여 12.01~12.14, 휴가 모드 켜짐, 준비 체크 2개 완료
--   받은 요청: 확인 대기 1건, 수락 1건, 거절 1건 (예약자는 로그인 안 되는 예시 계정 3개)
-- 찜: 해운대·서면·국제시장 예시 좌판

do $$
declare
  me uuid;
  my_stall uuid;
  host_a uuid := '00000000-0000-4000-a000-00000000000a';
  host_b uuid := '00000000-0000-4000-a000-00000000000b';
  host_c uuid := '00000000-0000-4000-a000-00000000000c';
begin
  select id into me from auth.users where email = 'demo@jwapangi.app';
  if me is null then raise exception '먼저 대시보드에서 demo@jwapangi.app 계정을 만들어 주세요'; end if;

  -- 받은 요청을 보낼 예시 예약자 (로그인 안 되는 계정)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (host_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'host-a@example.invalid', '', now(),
     '{"provider":"email","providers":["email"]}', '{"name":"김민지"}', now(), now()),
    (host_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'host-b@example.invalid', '', now(),
     '{"provider":"email","providers":["email"]}', '{"name":"박준호"}', now(), now()),
    (host_c, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'host-c@example.invalid', '', now(),
     '{"provider":"email","providers":["email"]}', '{"name":"이서연"}', now(), now())
  on conflict (id) do nothing;

  -- 다시 실행할 때를 위해 이 계정 데이터 비우기
  delete from public.bookings where host_id = me or stall_id in (select id from public.stalls where owner_id = me);
  delete from public.stalls where owner_id = me;
  delete from public.likes where user_id = me;

  -- 내 좌판: 부전시장 휴가 대여 (위치는 부전시장 예시 좌판 근처)
  insert into public.stalls (owner_id, kind, market, district, region, province, spot, size_pyeong, description,
                             available_from, available_to, min_days, price_month, price_day, price_week,
                             electricity, water, thumb_color, lng, lat, owner_consent, verified, vacation_on, prep_done)
  select me, 'vacation', s.market, s.district, s.region, s.province, '반찬 골목 J-08', 2.5,
         '30년 된 반찬 가게 자리예요. 연말 휴가 동안 빌려 드려요.',
         '2026-12-01', '2026-12-14', 3, 600000, 20000, 140000,
         true, true, '#2D5B8A', s.lng + 0.0004, s.lat - 0.0003, true, true, true, '{1,2}'
  from public.stalls s where s.is_sample and s.market = '부전시장' order by s.spot limit 1
  returning id into my_stall;
  if my_stall is null then raise exception '부전시장 예시 좌판이 없어요. 008 을 먼저 실행해 주세요'; end if;

  -- 예약 트리거(예약자=로그인한 사람, 상태=요청)를 잠깐 끄고 상태별 예약을 바로 넣어요
  alter table public.bookings disable trigger before_booking_insert;

  insert into public.bookings (code, stall_id, host_id, brand_name, brand_summary, start_date, end_date,
                               unit, unit_price, units, deposit, status,
                               accepted_at, contract_signed_at, paid_at, checked_in_at, returned_at, deposit_returned_at, created_at)
  select 'JP-' || to_char(v.s::date, 'MMDD') || '-' || v.n, st.id, me, '말랑 디저트', '수제 마카롱·쿠키',
         v.s::date, v.e::date, 'day', round(coalesce(st.price_month, st.price_day * 30) / 30.0)::int, v.e::date - v.s::date + 1, 100000, v.status,
         v.acc::timestamptz, v.sign::timestamptz, v.paid::timestamptz, v.inn::timestamptz, v.ret::timestamptz, v.dep::timestamptz, v.created::timestamptz
  from (values
    -- 진행 중
    ('서면시장',     '2026-11-24', '2026-11-30', 'accepted',  '2026-11-18', '2026-11-19', '2026-11-19', '2026-11-24', null,         null,         '2026-11-17', '1124'),
    -- 예정
    ('해운대시장',   '2026-12-05', '2026-12-11', 'accepted',  '2026-11-25', '2026-11-26', '2026-11-26', null,         null,         null,         '2026-11-24', '3051'),
    ('국제시장',     '2026-12-19', '2026-12-25', 'requested', null,         null,         null,         null,         null,         null,         '2026-11-27', '7719'),
    -- 지난
    ('부평깡통시장', '2026-11-10', '2026-11-16', 'accepted',  '2026-11-03', '2026-11-04', '2026-11-04', '2026-11-10', '2026-11-16', '2026-11-18', '2026-11-02', '4410'),
    ('자갈치시장',   '2026-10-20', '2026-10-26', 'accepted',  '2026-10-12', '2026-10-13', '2026-10-13', '2026-10-20', '2026-10-26', '2026-10-28', '2026-10-11', '2620'),
    ('울산중앙시장', '2026-11-02', '2026-11-06', 'rejected',  null,         null,         null,         null,         null,         null,         '2026-10-28', '5802'),
    ('마산어시장',   '2026-12-01', '2026-12-03', 'cancelled', null,         null,         null,         null,         null,         null,         '2026-11-20', '9101')
  ) as v(market, s, e, status, acc, sign, paid, inn, ret, dep, created, n)
  cross join lateral (
    select id, price_month, price_day from public.stalls where is_sample and market = v.market order by spot limit 1
  ) st;

  -- 내 좌판에 들어온 요청
  insert into public.bookings (code, stall_id, host_id, brand_name, brand_summary, start_date, end_date,
                               unit, unit_price, units, deposit, status, accepted_at, created_at)
  values
    ('JP-1201-1301', my_stall, host_a, '부산 쿠키랩', '버터쿠키·휘낭시에', '2026-12-01', '2026-12-04', 'day', 20000, 4, 100000, 'requested', null, '2026-11-27'),
    ('JP-1208-1302', my_stall, host_b, '오늘의 떡', '수제 답례떡·약과', '2026-12-08', '2026-12-12', 'day', 20000, 5, 100000, 'accepted', '2026-11-26', '2026-11-25'),
    ('JP-1203-1303', my_stall, host_c, '빈티지 소품샵', '엽서·키링·빈티지 그릇', '2026-12-03', '2026-12-06', 'day', 20000, 4, 100000, 'rejected', null, '2026-11-24');

  alter table public.bookings enable trigger before_booking_insert;

  -- 찜
  insert into public.likes (user_id, stall_id)
  select me, id from public.stalls
  where is_sample and market in ('해운대시장', '서면시장', '국제시장')
  on conflict do nothing;
end $$;

-- 확인
select b.code, s.market, b.start_date, b.end_date, b.status, coalesce(s.owner_id = u.id, false) as 내좌판에_온요청
from public.bookings b join public.stalls s on s.id = b.stall_id, auth.users u
where u.email = 'demo@jwapangi.app' and (b.host_id = u.id or s.owner_id = u.id)
order by b.start_date;
