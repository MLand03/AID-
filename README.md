# 좌판기

부울경 전통시장의 빈 좌판을 팝업 운영자가 하루~한 달 단위로 예약해서 쓰는 모바일 앱이에요.

- 기획: [docs/시장-팝업-공간임대-기획.md](docs/시장-팝업-공간임대-기획.md)

## 서비스 원칙: 임대차가 아니라 공간 사용 예약

우리는 공인중개사 자격이 없어요. 그래서 부동산 임대차를 중개하지 않고, **공간 사용 예약** 서비스로 만들어요.

- 한 번에 예약할 수 있는 기간은 **1일 ~ 30일**이에요 (`src/lib/rules.ts`).
- 좌판 관리권(열고 닫기, 시설 규칙)은 상인·상인회에 남아요. 이용자는 정해진 날짜에 쓸 권리만 예약해요.
- 가격은 **하루 / 주** 두 단위로 보여 줘요.
- 화면과 코드에서는 임대·임차·중개 대신 **대여·사용·예약**이라는 말을 써요.

## 지금 있는 것 (틀)

| 화면 | 상태 |
|---|---|
| 로그인 | 화면만 있어요. 이메일 로그인은 DB 연결 후 동작해요. **게스트로 둘러보기**는 동작해요. |
| 탐색(홈) | 디자인대로 만들었어요. 지역 선택, 검색, 종류 탭, 하루/주 단위 전환이 동작해요. 날짜·크기·가격 필터는 버튼만 있어요. |
| 지도 | 검색창, 구역별 평균 상자, 범례, 확대·축소, 안내가 있어요. 구역 상자를 누르면 확대돼요. |
| 예약 / 내 좌판 / MY | 자리만 있어요 (미정). |
| 좌판 상세 | 아직 없어요. |

**데이터:** 탐색·지도에는 **시연용 예시 좌판 22개**(`server/sample-data.js`)가 나와요. 시장 이름은 실제 부울경 전통시장이지만 좌판·가격·기간은 예시 값이고, 앱 화면에도 그렇게 표시해요. 예약·내 좌판·MY는 DB 연결 전이라 비어 있어요.

**API가 도는 곳:**
- 내 컴퓨터: `server/index.js` (Express, 4000번) — `npm run dev`가 `/api`를 여기로 넘겨요.
- Vercel 배포: `api/stalls.js`, `api/regions.js` — Vercel이 화면과 함께 자동으로 배포해요. 둘 다 같은 `server/sample-data.js`를 읽어요.

## 서버: Supabase 연결하기

DB·로그인은 Supabase를 써요. 연결 전에는 앱이 시연용 예시 데이터로만 돌고, 회원가입·예약·내 좌판 저장은 안 돼요.

1. supabase.com 에서 프로젝트를 만들어요 (Region: Northeast Asia (Seoul) 추천).
2. **SQL Editor** 에 `supabase/schema.sql` 을 통째로 붙여 넣고 Run → 이어서 `supabase/seed.sql` 도 Run.
3. **Authentication → Sign In / Providers → Email**: 해커톤 시연용이면 *Confirm email* 을 끄면 가입하자마자 로그인돼요. 켜 두면 메일 인증 후 로그인해요.
4. **Project Settings → API** 의 *Project URL* 과 *anon public* 키를
   - 내 컴퓨터: `.env.example` 을 복사해 `.env.local` 로 만들고 채워요 (GitHub에 안 올라가요).
   - Vercel: Project → Settings → Environment Variables 에 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` 로 넣고 다시 배포해요.

| 표 | 들어 있는 것 | 누가 볼 수 있나 (RLS) |
|---|---|---|
| `profiles` | 이름, 전화번호, 역할, 사업자 인증 | 본인만 |
| `stalls` | 좌판 (예시 좌판 포함) | 누구나. 소유자 동의 없는 좌판은 안 보임 |
| `bookings` | 예약 요청·확정 | 예약한 호스트와 그 좌판 상인만 |
| `likes` | 찜 | 본인만 |

DB가 지켜 주는 규칙: 예약 1~30일, 가격은 DB가 다시 계산, 확정 예약끼리 날짜 겹침 금지(이중 예약 방지), 내 좌판은 예약 불가, 사업자·상인회 인증은 본인이 못 바꿈.

## 실행

```
npm install
npm --prefix server install
npm run dev:server   # API 서버 (http://localhost:4000)
npm run dev          # 화면 (http://localhost:5173)
```

화면을 확인할 때만 `DEMO_DATA=파일경로 npm run dev:server`로 임시 데이터 파일(`{ "stalls": [], "regions": [] }` 형식)을 넣을 수 있어요. 이 파일은 저장소에 올리지 않아요.

## 스택

React 19 + TypeScript + Vite + Tailwind CSS 4, MapLibre GL JS + OpenFreeMap, Node.js(Express). 앱 포장은 다음 단계에서 Capacitor로 해요.
