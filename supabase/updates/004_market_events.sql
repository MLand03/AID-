-- 좌판기 장사분석: 시장 행사·명절·휴가철 (계절성 보정용). 20261127_sales_analytics.sql 다음에 실행
-- start_key/end_key: 'MM-DD' 면 매년 반복, 'YYYY-MM-DD' 면 그해만(설·추석)
create table if not exists public.market_events (
  id text primary key,
  name text not null,
  market_ids jsonb,                        -- ["haeundae","gukje"], null 이면 모든 시장
  start_key text not null check (start_key ~ '^(\d{4}-)?\d{2}-\d{2}$'),
  end_key text not null check (end_key ~ '^(\d{4}-)?\d{2}-\d{2}$'),
  footfall numeric(4,2) not null default 1 check (footfall between 0.1 and 3),
  category_boost jsonb,                    -- {"jeon":1.5,"side":1.4}
  kind text not null default 'festival' check (kind in ('festival','holiday','vacation','closed')),
  updated_at timestamptz not null default now()
);
alter table public.market_events enable row level security;
drop policy if exists "market_events 읽기" on public.market_events;
create policy "market_events 읽기" on public.market_events for select using (true);
-- 쓰기 정책 없음 = 관리자(service role)만 수정
