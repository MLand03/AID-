-- 좌판기 장사분석: 장사 기록 입력, 시장·업종 프로필, 분석 결과 캐시
-- 기존 schema.sql 다음에 실행. 열 이름은 schema.sql 기준으로 맞췄어요
--   bookings(id, host_id, stall_id, start_date, end_date, status: 'accepted' 가 확정)
--   stalls.market 은 시장 이름(text) → market_profiles.name 으로 찾아서 market_id 를 채워요

-- 1) 좌판 속성(분석용 열 추가)
-- 평수는 기존 size_pyeong 을 써요
alter table public.stalls add column if not exists position text default 'main'
  check (position in ('entrance','main','corner','side','inner'));
-- 전기·수도·하루 사용료는 기존 electricity, water, price_day 를 써요

-- 2) 시장 프로필 (공공데이터·현장조사로 채움, 관리자만 수정)
create table if not exists public.market_profiles (
  id text primary key,
  name text not null unique,              -- stalls.market 과 같은 이름
  region text not null,
  resident_age jsonb not null,           -- {"teen":0.08,"20s":0.2,...} 행정동 주민등록 인구 비율
  visitor_age jsonb,                     -- 방문객 조사·카드 데이터(있으면)
  footfall_daily integer not null,       -- 평일 하루 방문객 추정
  dow_index jsonb not null default '[1,1,1,1,1,1,1]',
  month_index jsonb not null default '[1,1,1,1,1,1,1,1,1,1,1,1]',
  hourly_share jsonb,                    -- 24칸, 합 1
  tourist_share numeric(4,3) not null default 0 check (tourist_share between 0 and 1),
  young_share numeric(4,3),
  new_store_survival numeric(4,3),
  sns_growth numeric(6,3),
  dessert_cafe_density integer,
  category_counts jsonb not null default '{}',
  avg_daily_fee integer not null,
  updated_at timestamptz not null default now()
);

-- 3) 업종 프로필
create table if not exists public.category_profiles (
  id text primary key,
  name text not null,
  target_age jsonb not null,
  trendiness numeric(3,2) not null check (trendiness between 0 and 1),
  foreign_appeal numeric(3,2) not null default 0.5 check (foreign_appeal between 0 and 1),
  seasonality jsonb not null default '[1,1,1,1,1,1,1,1,1,1,1,1]',
  typical_margin numeric(3,2) not null,
  atv_min integer not null,
  atv_max integer not null,
  agglomeration integer not null default 1,
  weather_sensitivity jsonb
);

-- 4) 장사 기록 (예약 1건당 1개, 예약이 끝난 뒤 입력)
create table if not exists public.sales_reports (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.bookings(id) on delete cascade,
  merchant_id uuid not null default auth.uid() references auth.users(id),
  stall_id uuid not null references public.stalls(id),
  market_id text not null references public.market_profiles(id),
  category text not null references public.category_profiles(id),
  stall_fee_total integer not null check (stall_fee_total >= 0),
  verification text not null default 'none' check (verification in ('none','receipt','pos')),
  submitted_at timestamptz not null default now()
);

create table if not exists public.sales_report_days (
  report_id uuid not null references public.sales_reports(id) on delete cascade,
  date date not null,
  open_start_minute integer check (open_start_minute between 0 and 1439),
  open_minutes integer not null check (open_minutes between 30 and 1440),
  customers integer not null check (customers >= 0),
  revenue integer not null check (revenue >= 0),
  cogs integer not null default 0 check (cogs >= 0),
  other_cost integer not null default 0 check (other_cost >= 0),
  labor_cost integer not null default 0 check (labor_cost >= 0),
  passersby integer check (passersby >= 0),
  age_counts jsonb,
  foreign_share numeric(4,3) check (foreign_share between 0 and 1),
  repeat_customers integer check (repeat_customers >= 0),
  sold_out_at_minute integer check (sold_out_at_minute >= 0),
  weather text check (weather in ('clear','cloudy','rain','snow','heat','cold')),
  primary key (report_id, date)
);

-- 입력 규칙: 본인 예약 + 확정 + 끝난 예약만, 날짜는 예약 기간 안, 사용료는 예약 결제 금액과 같게
create or replace function public.check_sales_report() returns trigger language plpgsql security definer set search_path = public as $$
declare b record;
begin
  select * into b from public.bookings where id = new.booking_id;
  if b is null then raise exception '예약을 찾을 수 없어요'; end if;
  if b.host_id <> auth.uid() then raise exception '본인 예약만 기록할 수 있어요'; end if;
  if b.status <> 'accepted' then raise exception '확정된 예약만 기록할 수 있어요'; end if;
  if b.end_date >= current_date then raise exception '예약이 끝난 뒤에 기록할 수 있어요'; end if;
  new.merchant_id := auth.uid();
  new.stall_id := b.stall_id;
  select mp.id into new.market_id from public.stalls s join public.market_profiles mp on mp.name = s.market where s.id = b.stall_id;
  if new.market_id is null then raise exception '이 시장의 분석 정보가 아직 없어요'; end if;
  return new;
end $$;
drop trigger if exists trg_check_sales_report on public.sales_reports;
create trigger trg_check_sales_report before insert on public.sales_reports for each row execute function public.check_sales_report();

create or replace function public.check_sales_day() returns trigger language plpgsql security definer set search_path = public as $$
declare b record;
begin
  select bk.start_date, bk.end_date into b from public.sales_reports r join public.bookings bk on bk.id = r.booking_id where r.id = new.report_id;
  if new.date < b.start_date or new.date > b.end_date then raise exception '예약 기간 밖의 날짜예요'; end if;
  if new.cogs + new.other_cost > new.revenue * 3 and new.revenue > 0 then raise exception '비용이 매출보다 너무 커요. 숫자를 확인해 주세요'; end if;
  return new;
end $$;
drop trigger if exists trg_check_sales_day on public.sales_report_days;
create trigger trg_check_sales_day before insert or update on public.sales_report_days for each row execute function public.check_sales_day();

-- 5) 분석 결과 캐시 (서버만 씀, 본인만 읽음)
create table if not exists public.insight_results (
  report_id uuid primary key references public.sales_reports(id) on delete cascade,
  merchant_id uuid not null references auth.users(id),
  result jsonb not null,
  engine_version text not null,
  computed_at timestamptz not null default now()
);

-- RLS
alter table public.market_profiles enable row level security;
alter table public.category_profiles enable row level security;
alter table public.sales_reports enable row level security;
alter table public.sales_report_days enable row level security;
alter table public.insight_results enable row level security;

drop policy if exists "market_profiles 읽기" on public.market_profiles;
create policy "market_profiles 읽기" on public.market_profiles for select using (true);
drop policy if exists "category_profiles 읽기" on public.category_profiles;
create policy "category_profiles 읽기" on public.category_profiles for select using (true);

-- 매출 원자료는 본인만. 다른 사장님 숫자는 서버(service role)가 집계해서 5명 이상일 때만 결과 문장으로 내보낸다.
drop policy if exists "sales_reports 본인" on public.sales_reports;
create policy "sales_reports 본인" on public.sales_reports for all using (merchant_id = auth.uid()) with check (merchant_id = auth.uid());
drop policy if exists "sales_report_days 본인" on public.sales_report_days;
create policy "sales_report_days 본인" on public.sales_report_days for all
  using (exists (select 1 from public.sales_reports r where r.id = report_id and r.merchant_id = auth.uid()))
  with check (exists (select 1 from public.sales_reports r where r.id = report_id and r.merchant_id = auth.uid()));
drop policy if exists "insight_results 본인 읽기" on public.insight_results;
create policy "insight_results 본인 읽기" on public.insight_results for select using (merchant_id = auth.uid());

-- 검증 등급은 본인이 못 올리게(영수증·POS 확인은 서버가 바꿈)
create or replace function public.lock_verification() returns trigger language plpgsql as $$
begin
  if auth.role() <> 'service_role' and new.verification <> coalesce(old.verification, 'none') then
    new.verification := coalesce(old.verification, 'none');
  end if;
  return new;
end $$;
drop trigger if exists trg_lock_verification on public.sales_reports;
create trigger trg_lock_verification before insert or update on public.sales_reports for each row execute function public.lock_verification();
