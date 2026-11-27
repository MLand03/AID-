-- 좌판기 데이터베이스 (Supabase SQL Editor에 통째로 붙여 넣고 Run)
-- 순서: 1) 이 파일(schema.sql)  2) seed.sql (시연용 예시 좌판)
--
-- 원칙
-- - '임대차'가 아니라 '공간 사용 예약'이에요. 한 번 예약은 1~30일까지만 돼요 (DB가 막아요).
-- - 같은 좌판, 같은 날짜에 확정 예약이 두 개 생기지 않게 DB가 막아요 (이중 예약 방지).
-- - 개인 정보(이름, 전화번호)는 본인만 보고 고칠 수 있어요 (RLS).
-- - 가격은 화면이 보낸 값을 믿지 않고, 예약을 만들 때 DB가 좌판 가격으로 다시 계산해요.

create extension if not exists btree_gist;

-- ─────────────────────────────────────────────
-- 1. 회원 프로필 (auth.users 와 1:1)
-- ─────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text,
  role text not null default 'host' check (role in ('host', 'merchant')), -- 팝업 호스트 / 시장 상인
  business_verified boolean not null default false, -- 사업자 인증 (운영자만 바꿔요)
  -- 내 상품 정보 (회원가입 직후 입력, MY 에서 수정) → 수익 계산과 예약 요청에 써요
  brand_name text check (brand_name is null or length(brand_name) <= 60),
  product_summary text check (product_summary is null or length(product_summary) <= 120),
  category text check (category is null or category in ('food', 'drink', 'goods', 'fashion')),
  price int check (price is null or price > 0),
  cost_rate numeric(4, 2) check (cost_rate is null or (cost_rate >= 0 and cost_rate < 1)),
  extra_per_day int check (extra_per_day is null or extra_per_day >= 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "본인 프로필 보기" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "본인 프로필 고치기" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- 본인이 고칠 수 있는 칸은 이름·전화번호·역할뿐이에요 (사업자 인증은 직접 못 바꿔요)
revoke update on public.profiles from authenticated, anon;
grant select on public.profiles to authenticated;
grant update (name, phone, role, brand_name, product_summary, category, price, cost_rate, extra_per_day) on public.profiles to authenticated;

-- 회원가입하면 프로필을 자동으로 만들어요 (가입할 때 넣은 이름을 옮겨요)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────
-- 2. 좌판
-- ─────────────────────────────────────────────
create table public.stalls (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null, -- 좌판을 올린 상인 (예시 좌판은 비어 있음)
  is_sample boolean not null default false, -- 시연용 예시 좌판
  kind text not null check (kind in ('vacation', 'vacant')), -- 휴가 대여 / 공실
  market text not null,
  district text not null, -- 예: 부산 중구
  region text not null, -- 지도에서 묶는 구역. 예: 부산진구
  province text not null check (province in ('충남', '부산', '울산', '경남')),
  spot text not null, -- 예: 야시장 골목 A-12
  size_pyeong numeric(4, 1) not null check (size_pyeong > 0),
  description text not null default '',
  available_from date not null,
  available_to date, -- 공실은 비어 있음(상시)
  min_days int not null default 1 check (min_days between 1 and 30),
  price_month int check (price_month is null or price_month > 0), -- 월 대여료 (화면 기준 가격)
  price_day int not null check (price_day >= 0), -- 하루 = 월 ÷ 30
  price_week int not null check (price_week >= 0),
  electricity boolean not null default false,
  water boolean not null default false,
  thumb_color text not null default '#0F6E8C',
  photo_url text, -- 상인이 찍어 올린 좌판 사진 (Storage 'stall-photos')
  lng double precision not null,
  lat double precision not null,
  owner_consent boolean not null default false, -- 점포 소유자 동의 확인 (전대 방지). 동의해야 목록에 보여요
  verified boolean not null default false, -- 상인회 확인 (운영자만 바꿔요)
  vacation_on boolean not null default false, -- 휴가 대여 모드
  prep_done int[] not null default '{}', -- 휴가 전 준비 체크리스트에서 끝낸 항목 번호
  created_at timestamptz not null default now(),
  check (available_to is null or available_to >= available_from)
);

create index stalls_owner_idx on public.stalls (owner_id);

alter table public.stalls enable row level security;
create policy "공개 좌판은 누구나 보기" on public.stalls for select to anon, authenticated
  using (is_sample or owner_consent or owner_id = auth.uid());
create policy "상인은 내 좌판 올리기" on public.stalls for insert to authenticated
  with check (owner_id = auth.uid() and owner_consent and not is_sample and not verified);
create policy "상인은 내 좌판 고치기" on public.stalls for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "상인은 내 좌판 지우기" on public.stalls for delete to authenticated
  using (owner_id = auth.uid());

revoke insert, update on public.stalls from authenticated, anon;
grant select on public.stalls to anon, authenticated;
grant delete on public.stalls to authenticated;
grant insert (owner_id, kind, market, district, region, province, spot, size_pyeong, description,
  available_from, available_to, min_days, price_day, price_week, electricity, water, thumb_color,
  lng, lat, owner_consent, photo_url, price_month) on public.stalls to authenticated;
grant update (kind, spot, size_pyeong, description, available_from, available_to, min_days,
  price_day, price_week, electricity, water, thumb_color, vacation_on, prep_done, photo_url, price_month) on public.stalls to authenticated;

-- 지도용 구역별 요약 (탐색 목록과 같은 기준: 공개 좌판 중 공실, 또는 휴가 대여 모드를 켠 좌판)
create view public.region_summary with (security_invoker = true) as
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

-- ─────────────────────────────────────────────
-- 3. 예약 (공간 사용 예약)
-- ─────────────────────────────────────────────
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  stall_id uuid not null references public.stalls (id) on delete cascade,
  host_id uuid not null references auth.users (id) on delete cascade, -- 예약한 팝업 호스트
  brand_name text not null check (length(brand_name) between 1 and 60),
  brand_summary text not null default '' check (length(brand_summary) <= 120),
  start_date date not null,
  end_date date not null,
  unit text not null check (unit in ('day', 'week')),
  unit_price int not null,
  units int not null check (units > 0),
  deposit int not null default 100000,
  status text not null default 'requested'
    check (status in ('requested', 'accepted', 'rejected', 'cancelled')),
  accepted_at timestamptz,
  contract_signed_at timestamptz,
  paid_at timestamptz,
  checked_in_at timestamptz,
  returned_at timestamptz,
  deposit_returned_at timestamptz,
  created_at timestamptz not null default now(),
  -- 공간 사용 예약 원칙: 한 번에 1~30일
  check (end_date >= start_date and end_date - start_date + 1 <= 30),
  -- 이중 예약 방지: 같은 좌판의 확정 예약끼리 날짜가 겹치면 안 돼요
  exclude using gist (stall_id with =, daterange(start_date, end_date, '[]') with &&)
    where (status = 'accepted')
);

create index bookings_host_idx on public.bookings (host_id);
create index bookings_stall_idx on public.bookings (stall_id);

-- 예약을 만들 때: 예약자·가격·예약번호를 DB가 정해요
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

create trigger before_booking_insert
  before insert on public.bookings
  for each row execute function public.prepare_booking();

-- 상태가 바뀔 때: 수락한 시각을 남겨요
create or replace function public.stamp_booking()
returns trigger language plpgsql set search_path = '' as $$
begin
  -- 끝난 요청(거절·취소)은 다시 바꿀 수 없고, 수락·거절은 '요청' 상태에서만 할 수 있어요
  if old.status in ('rejected', 'cancelled') then
    raise exception '이미 끝난 요청이에요';
  end if;
  if new.status in ('accepted', 'rejected') and old.status <> 'requested' then
    raise exception '요청 상태에서만 수락·거절할 수 있어요';
  end if;
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    new.accepted_at := now();
  end if;
  return new;
end;
$$;

create trigger before_booking_update
  before update on public.bookings
  for each row execute function public.stamp_booking();

alter table public.bookings enable row level security;
create policy "내 예약과 내 좌판에 온 예약 보기" on public.bookings for select to authenticated
  using (
    host_id = auth.uid()
    or exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
  );
create policy "로그인하면 예약 요청" on public.bookings for insert to authenticated
  with check (true); -- 예약자는 트리거가 auth.uid()로 정해요
create policy "호스트는 내 예약 취소" on public.bookings for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid() and status = 'cancelled');
create policy "상인은 요청 수락·거절" on public.bookings for update to authenticated
  using (exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid()))
  with check (
    status in ('accepted', 'rejected')
    and exists (select 1 from public.stalls s where s.id = stall_id and s.owner_id = auth.uid())
  );

revoke insert, update on public.bookings from authenticated, anon;
grant select on public.bookings to authenticated;
grant insert (stall_id, brand_name, brand_summary, start_date, end_date) on public.bookings to authenticated;
grant update (status) on public.bookings to authenticated;

-- 좌판 주인이 '들어온 요청'에 예약자 브랜드를 보려면 bookings 만으로 충분해요 (개인 정보는 안 보여요)

-- ─────────────────────────────────────────────
-- 4. 찜
-- ─────────────────────────────────────────────
create table public.likes (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  stall_id uuid not null references public.stalls (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, stall_id)
);

alter table public.likes enable row level security;
create policy "내 찜 보기" on public.likes for select to authenticated using (user_id = auth.uid());
create policy "내 찜 추가" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "내 찜 지우기" on public.likes for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.likes to authenticated;

-- ─────────────────────────────────────────────
-- 5. 좌판 사진 저장소 (누구나 보기, 로그인한 사람은 자기 폴더에만 올리기)
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('stall-photos', 'stall-photos', true)
on conflict (id) do nothing;

create policy "좌판 사진 누구나 보기" on storage.objects for select to anon, authenticated
  using (bucket_id = 'stall-photos');
create policy "내 폴더에 좌판 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'stall-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "내 좌판 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'stall-photos' and (storage.foldername(name))[1] = auth.uid()::text);
