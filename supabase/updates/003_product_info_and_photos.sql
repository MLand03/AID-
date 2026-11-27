-- 업데이트 003: 회원의 '내 상품 정보' 저장 + 좌판 사진
-- 이미 schema.sql 을 실행한 프로젝트에서 SQL Editor 에 붙여 넣고 Run (한 번만).
--
-- 1) profiles: 회원가입 때 입력하는 팝업 브랜드·판매 상품·가격 조건 (MY 에서 수정)
--    → 예약 요청 때 브랜드 이름·판매 상품을 다시 쓰지 않아도 돼요
-- 2) stalls.photo_url: 상인이 찍어 올린 좌판 사진 주소
-- 3) Storage 'stall-photos' 버킷: 누구나 사진을 볼 수 있고, 로그인한 사람은 자기 폴더에만 올릴 수 있어요

-- 1) 내 상품 정보 ------------------------------------------------
alter table public.profiles
  add column if not exists brand_name text check (brand_name is null or length(brand_name) <= 60),
  add column if not exists product_summary text check (product_summary is null or length(product_summary) <= 120),
  add column if not exists category text check (category is null or category in ('food', 'drink', 'goods', 'fashion')),
  add column if not exists price int check (price is null or price > 0),
  add column if not exists cost_rate numeric(4, 2) check (cost_rate is null or (cost_rate >= 0 and cost_rate < 1)),
  add column if not exists extra_per_day int check (extra_per_day is null or extra_per_day >= 0);

grant update (brand_name, product_summary, category, price, cost_rate, extra_per_day) on public.profiles to authenticated;

-- 2) 좌판 사진 ---------------------------------------------------
alter table public.stalls add column if not exists photo_url text;
grant insert (photo_url) on public.stalls to authenticated;
grant update (photo_url) on public.stalls to authenticated;

-- 3) 사진 저장소 -------------------------------------------------
insert into storage.buckets (id, name, public)
values ('stall-photos', 'stall-photos', true)
on conflict (id) do nothing;

drop policy if exists "좌판 사진 누구나 보기" on storage.objects;
create policy "좌판 사진 누구나 보기" on storage.objects for select to anon, authenticated
  using (bucket_id = 'stall-photos');

drop policy if exists "내 폴더에 좌판 사진 올리기" on storage.objects;
create policy "내 폴더에 좌판 사진 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'stall-photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "내 좌판 사진 지우기" on storage.objects;
create policy "내 좌판 사진 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'stall-photos' and (storage.foldername(name))[1] = auth.uid()::text);
