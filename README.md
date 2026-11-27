# 좌판기

- 부울경 전통시장 빈 좌판을 팝업 운영자가 1일~1개월 단위로 예약해 쓰는 모바일 앱
- 기획 문서: [docs/시장-팝업-공간임대-기획.md](docs/시장-팝업-공간임대-기획.md)

## 서비스 원칙: 임대차 중개가 아닌 공간 사용 예약

- 공인중개사 자격 없음 → 부동산 임대차 중개 대신 **공간 사용 예약** 서비스로 설계
- 1회 예약 가능 기간: **1일 ~ 30일 이상** (`src/lib/rules.ts`)
- 좌판 관리권(개폐, 시설 규칙)은 상인·상인회 보유, 이용자는 지정 날짜의 사용권만 예약
- 가격 표시 단위: **하루 / 주**
- 용어: 화면·코드 모두 임대·임차·중개 대신 **대여·사용·예약** 사용

## 현재 구현 범위 (틀)

| 화면 | 상태 |
|---|---|
| 로그인 | 화면만 구현. 이메일 로그인은 DB 연결 후 동작. **게스트 둘러보기** 동작 |
| 탐색(홈) | 디자인 반영 완료. 지역 선택, 검색, 종류 탭, 하루/주 단위 전환 동작. 날짜·크기·가격 필터는 버튼만 존재 |
| 지도 | 검색창, 구역별 평균 상자, 범례, 확대·축소, 안내 구현. 구역 상자 클릭 시 확대 |
| 예약 / 내 좌판 / MY | 자리만 확보 (미정) |
| 좌판 상세 | 미구현 |

### 데이터

- 탐색·지도: **시연용 예시 좌판 22개** 표시 (`server/sample-data.js`)
- 시장명은 실제 부울경 전통시장, 좌판·가격·기간은 예시 값 (앱 화면에도 예시로 표시)
- 예약·내 좌판·MY: DB 연결 전이라 빈 상태

### API 실행 위치

- 로컬: `server/index.js` (Express, 4000번 포트), `npm run dev`가 `/api` 요청을 이쪽으로 전달
- Vercel 배포: `api/stalls.js`, `api/regions.js`, 화면과 함께 자동 배포
- 두 경로 모두 같은 `server/sample-data.js` 참조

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
