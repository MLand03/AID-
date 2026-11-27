// 좌판기 API 서버 (틀만 있어요. 데이터와 DB는 아직 연결하지 않았어요.)
import cors from 'cors'
import express from 'express'
import { readFileSync } from 'node:fs'
import { regions, stalls } from './sample-data.js'

// 화면 확인용: DEMO_DATA=파일경로 로 실행하면 그 JSON({ stalls, regions, bookings, myStall, requests, profile })을 돌려줘요. 저장소에는 데이터를 넣지 않아요.
const demo = process.env.DEMO_DATA ? JSON.parse(readFileSync(process.env.DEMO_DATA, 'utf8')) : {}

const app = express()
app.use(cors())
app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ ok: true }))

// 좌판 목록. 지금은 시연용 예시 데이터(sample-data.js), 나중에 DB에서 읽어요.
app.get('/api/stalls', (_req, res) => res.json({ sample: true, stalls: demo.stalls ?? stalls }))

// 지도용 구역별 요약(평균 대여료, 좌판 수). 나중에 DB에서 계산해요.
app.get('/api/regions', (_req, res) => res.json({ sample: true, regions: demo.regions ?? regions }))

// 예약 탭: 팝업 호스트의 예약 목록
app.get('/api/bookings', (_req, res) => res.json({ bookings: demo.bookings ?? [] }))

// 내 좌판 탭: 시장 상인의 좌판과 들어온 대여 요청
app.get('/api/my-stall', (_req, res) => res.json({ stall: demo.myStall ?? null }))
app.get('/api/requests', (_req, res) => res.json({ requests: demo.requests ?? [] }))

// MY 탭: 이름과 숫자들
app.get('/api/profile', (_req, res) => res.json({ profile: demo.profile ?? null }))

const port = Number(process.env.PORT ?? 4000)
app.listen(port, () => console.log(`좌판기 API: http://localhost:${port}`))
