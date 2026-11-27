// 부산진구 유동인구(S-서비스) 데이터를 모아 public/data/crowd-busanjin.json 으로 저장해요.
// 출처: https://www.busanjin.go.kr/crowdflow/data.do (부산진구 밀집 지역 격자별 1분간 유동인구)
// 앱이 매번 부산진구 서버를 부르지 않도록, 한 번 모아서 정적 파일로 써요. 요청 사이에 쉬어 가며 받아요.
//
// 결과: 격자마다 요일(0=일~6=토) × 시각(10~19시)의 '1분 인원' 평균
// 실행: node tools/fetch-crowd.mjs [일수=14] [끝날짜=어제]
import { mkdirSync, writeFileSync } from 'node:fs'

const DAYS = Number(process.argv[2] ?? 14)
const end = process.argv[3] ? new Date(process.argv[3]) : new Date(Date.now() - 86400000)
const HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19] // 영업 시간 10:00~20:00
const BASE = 'https://www.busanjin.go.kr/crowdflow/dataApiList'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ymd = (d) => d.toISOString().slice(0, 10)

const grids = {} // id -> { lng, lat }
const sums = {} // id -> [weekday][hourIdx] 합계
const samples = Array.from({ length: 7 }, () => Array(HOURS.length).fill(0)) // 요일·시각별 조회 횟수

for (let i = 0; i < DAYS; i++) {
  const d = new Date(end.getTime() - i * 86400000)
  const wd = d.getUTCDay()
  for (let h = 0; h < HOURS.length; h++) {
    const t = String(HOURS[h]).padStart(2, '0') + ':00'
    const url = `${BASE}?stdDate=${ymd(d)}&stdTime=${t}`
    let rows = []
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'jwapangi-hackathon-data-collector' } })
      rows = await res.json()
    } catch (e) {
      console.error('실패', ymd(d), t, e.message)
      continue
    }
    samples[wd][h]++
    for (const r of rows) {
      grids[r.id] ??= { lng: +((r.lt_x + r.rb_x) / 2).toFixed(6), lat: +((r.lt_y + r.rb_y) / 2).toFixed(6) }
      sums[r.id] ??= Array.from({ length: 7 }, () => Array(HOURS.length).fill(0))
      sums[r.id][wd][h] += r.count
    }
    await sleep(350)
  }
  console.log('받음', ymd(d))
}

// 평균 = 합계 ÷ 조회 횟수 (그 시각에 안 잡힌 격자는 0명으로 봐요)
const profile = {}
for (const [id, byDay] of Object.entries(sums)) {
  profile[id] = byDay.map((hours, wd) => hours.map((s, h) => (samples[wd][h] ? +(s / samples[wd][h]).toFixed(2) : 0)))
}

mkdirSync('public/data', { recursive: true })
writeFileSync(
  'public/data/crowd-busanjin.json',
  JSON.stringify({
    source: '부산진구 S-서비스 유동인구분석 (busanjin.go.kr/crowdflow)',
    note: '격자(약 40m)별 1분간 유동인구, 요일(0=일)×시각 평균',
    collected: new Date().toISOString().slice(0, 10),
    range: { from: ymd(new Date(end.getTime() - (DAYS - 1) * 86400000)), to: ymd(end) },
    hours: HOURS,
    grids,
    profile,
  }),
)
console.log('격자', Object.keys(grids).length, '개 저장')
