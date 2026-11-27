-- 업데이트 001: 지도 구역 숫자를 탐색 목록과 맞춰요
-- 이미 schema.sql 을 실행한 프로젝트에서 SQL Editor 에 붙여 넣고 Run (한 번만).
-- 휴가 대여 모드를 꺼 둔 좌판은 목록에 안 보이는데, 지도 구역 개수에는 세어지던 문제를 고쳐요.
-- (schema.sql 에는 이미 반영돼 있어서, 새로 만드는 프로젝트는 실행하지 않아도 돼요)

create or replace view public.region_summary with (security_invoker = true) as
select
  region as name,
  province,
  count(*)::int as count,
  (round(avg(price_day) / 1000) * 1000)::int as avg_price_day,
  (round(avg(price_week) / 1000) * 1000)::int as avg_price_week,
  avg(lng) as lng,
  avg(lat) as lat
from public.stalls
where (is_sample or owner_consent)
  and (is_sample or kind = 'vacant' or vacation_on)
group by region, province;

grant select on public.region_summary to anon, authenticated;
