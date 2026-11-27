# 좌판기

- 부울경 전통시장 빈 좌판을 팝업 운영자가 1일~1개월 단위로 예약해 쓰는 모바일 앱
- 기획 문서: [docs/시장-팝업-공간임대-기획.md](docs/시장-팝업-공간임대-기획.md)

## 서비스 원칙: 임대차 중개가 아닌 공간 사용 예약

- 공인중개사 자격 없음 → 부동산 임대차 중개 대신 **공간 사용 예약** 서비스로 설계
- 1회 예약 가능 기간: **1일 ~ 30일 (최대 30일)** — 화면(`src/lib/rules.ts`)과 DB(`supabase/schema.sql`) 양쪽에서 제한
- 좌판 관리권(개폐, 시설 규칙)은 상인·상인회 보유, 이용자는 지정 날짜의 사용권만 예약
- 가격 표시 단위: **하루 / 주**
- 용어: 화면·코드 모두 임대·임차·중개 대신 **대여·사용·예약** 사용

## 현재 구현 범위

| 화면 | 상태 |
|---|---|
| 로딩·아이콘 | 자판기 공실 뽑기 애니메이션, 홈 화면 아이콘 |
| 로그인 | 회원가입(개인정보 동의)·로그인·비밀번호 재설정(메일 링크 → 새 비밀번호), **게스트 둘러보기** |
| 탐색(홈) | **내 조건 → 추천 등급 탭(전체/강력 추천/추천/조건부 추천/대안 제시, 글자색 진한 녹색→연한 녹색), 수익 높은 순**, 카드(추천 등급·시장·구·유동인구·가격), 카드 → **상세(수익 리포트 + 예약 요청)**. 크기·가격·전기수도 필터는 버튼만 존재 |
| 지도 | 구역별 평균 상자(겹침 자동 정리), 범례, 확대·축소. 확대 시 좌판별 가격은 미구현 |
| 예약 | 예정/진행 중/지난, 상인 확인 중·확정·거절 표시, 요청 취소. 상인 문의·입점 안내는 미구현 |
| 내 좌판 | 좌판 등록(소유자 동의 필수), 휴가 대여 모드·기간·준비 체크 저장, 공실은 상시 대여 표시, 요청 수락·거절 |
| MY | 프로필(이름·전화번호) 수정, 팝업 호스트/시장 상인 전환, 숫자. 메뉴 항목은 미구현 |
| 좌판 상세 | 미구현 (예약 요청 시트로 대신) |

- 탭을 옮기거나 앱으로 돌아올 때 데이터를 다시 불러와요 (실시간 알림은 아직 없음)

### 데이터

- Supabase 연결 시: 회원·좌판·예약·찜·프로필 모두 DB 저장
- **시연용 예시 좌판 22개** (`supabase/seed.sql`, `server/sample-data.js`)
  - 시장명은 실제 부울경 전통시장, 좌판·가격·기간은 예시 값 (앱 화면에도 예시로 표시)
  - 실제 출시 전 삭제: `delete from public.stalls where is_sample;`
- Supabase 미연결 시: 예시 API로 탐색·지도만 동작

### API 실행 위치

- 로컬: `server/index.js` (Express, 4000번 포트), `npm run dev`가 `/api` 요청을 이쪽으로 전달
- Vercel 배포: `api/stalls.js`, `api/regions.js`, 화면과 함께 자동 배포
- 두 경로 모두 같은 `server/sample-data.js` 참조

## 핵심 기술: 좌판 수익 예측 엔진 (`src/lib/profit.ts`)

팝업 운영자가 **내 조건**(기간·업종·객단가·원가율·하루 기타비용)을 넣으면 좌판마다 예상 순이익을 계산하고 **추천 등급**(강력 추천·추천·조건부 추천·대안 제시)을 매겨요.

| 단계 | 계산 |
|---|---|
| ① 지나가는 사람 | 좌판 반경 50m 격자의 1분간 유동인구(요일·시각 평균) × 60 ÷ 체류 5분 |
| ② 멈추는 사람 | ① × 1% |
| ③ 사는 사람 | ② × 업종별 구매율 (먹거리 20%, 음료 15%, 굿즈·소품 10%, 의류·잡화 8%), 하루 최대 300명 |
| ④ 순이익 | ③ × 객단가 × (1 − 원가율) − 대여료 − 기타비용, 기간 합계 |
| ⑤ 추천 등급 | 수익률(순이익 ÷ 투자금) 80% 이상 **강력 추천**, 30% 이상 **추천**, 0% 이상 **조건부 추천**, 손실이면 **대안 제시** |

- 범위: 멈춤 비율 0.5배(보수) ~ 1.5배(낙관)
- 데이터: 부산진구 S-서비스 유동인구분석 → `node tools/fetch-crowd.mjs 14` 로 `public/data/crowd-busanjin.json` 생성
- 지금은 **부산진구(부전·서면시장)만** 등급 제공, 다른 지역은 "데이터 준비 중"
- 가정값(멈춤·구매 비율 등)은 `ASSUMPTIONS` 한곳에 있고, 팝업 실적으로 보정할 예정

## 서버: Supabase 연결

- DB·로그인: Supabase 사용
- 연결 전: 시연용 예시 데이터로만 동작, 회원가입·예약·내 좌판 저장 불가

### 연결 순서

1. supabase.com 프로젝트 생성 (Region: Northeast Asia (Seoul) 권장)
2. **SQL Editor**에서 `supabase/schema.sql` 전체 실행 → 이어서 `supabase/seed.sql` 실행
3. **Authentication → Sign In / Providers → Email** 설정
   - 해커톤 시연용: *Confirm email* 끄기 → 가입 즉시 로그인
   - 켜둘 경우: 메일 인증 후 로그인
4. **Project Settings → API**의 *Project URL*, *anon public* 키 입력
   - 로컬: `.env.example`을 `.env.local`로 복사 후 입력 (GitHub 업로드 제외)
   - Vercel: Project → Settings → Environment Variables에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 등록 후 재배포

### 이미 만든 프로젝트 업데이트

`schema.sql`을 실행한 뒤 바뀐 내용은 `supabase/updates/`에 번호순으로 있어요. SQL Editor에서 **안 돌린 번호만** 한 번씩 실행.

| 파일 | 내용 |
|---|---|
| `001_region_summary_match_list.sql` | 지도 구역 숫자를 탐색 목록과 맞춤 (휴가 모드 끈 좌판 제외) |
| `002_busanjin_sample_stalls.sql` | 부산진구 예시 좌판을 유동인구 격자 위치로 옮기고 6개 추가 (추천 등급 시연용) |

### 비밀번호 재설정 메일 설정

- **Authentication → URL Configuration**
  - *Site URL*: 배포 주소 (예: `https://○○.vercel.app`)
  - *Redirect URLs*: `http://localhost:5173/**`, `https://○○.vercel.app/**` 추가
- 안 하면 재설정 메일 링크가 엉뚱한 주소(localhost:3000 등)로 열려요

### 테이블

| 표 | 내용 | 열람 권한 (RLS) |
|---|---|---|
| `profiles` | 이름, 전화번호, 역할, 사업자 인증 | 본인만 |
| `stalls` | 좌판 (예시 좌판 포함) | 전체 공개. 소유자 동의 없는 좌판은 비공개 |
| `bookings` | 예약 요청·확정 | 예약한 호스트, 해당 좌판 상인만 |
| `likes` | 찜 | 본인만 |

### DB 단 규칙

- 예약 기간 1~30일 제한
- 가격은 DB에서 재계산
- 확정 예약 간 날짜 중복 금지 (이중 예약 방지)
- 본인 좌판 예약 불가
- 사업자·상인회 인증 정보는 본인 수정 불가

## 실행

```
npm install
npm --prefix server install
npm run dev:server   # API 서버 (http://localhost:4000)
npm run dev          # 화면 (http://localhost:5173)
```

- 화면 확인용 임시 데이터: `DEMO_DATA=파일경로 npm run dev:server`
  - 파일 형식: `{ "stalls": [], "regions": [] }`
  - 저장소 업로드 금지

## 스택

- 프론트엔드: React 19, TypeScript, Vite, Tailwind CSS 4
- 지도: MapLibre GL JS, OpenFreeMap
- 서버: Node.js (Express), Supabase (DB·인증)
- 배포: Vercel
- 앱 패키징: Capacitor (다음 단계 예정)
