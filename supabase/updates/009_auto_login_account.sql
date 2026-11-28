-- 업데이트 009: 자동 로그인 기본 계정의 정보 (앱을 열면 이 계정으로 바로 로그인돼요)
-- 먼저 Supabase 대시보드 > Authentication > Users > Add user > Create new user 에서
--   이메일 demo@jwapangi.app / 비밀번호 jwapangi-demo-2026 / Auto Confirm User 체크 로 계정을 만든 뒤
-- 이 SQL 을 SQL Editor 에 붙여 넣고 Run.
update public.profiles as p
set name = '좌판기 회원',
    brand_name = '말랑 디저트',
    product_summary = '수제 마카롱·쿠키',
    category = 'food',
    price = 8000,
    cost_rate = 0.4,
    extra_per_day = 20000
from auth.users as u
where u.id = p.id and u.email = 'demo@jwapangi.app';

select p.id, p.name, p.brand_name from public.profiles p join auth.users u on u.id = p.id where u.email = 'demo@jwapangi.app';
