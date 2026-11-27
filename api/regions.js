// Vercel에 배포되는 API: GET /api/regions (지도용 구역별 요약)
import { regions } from '../server/sample-data.js'

export default function handler(_req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 's-maxage=60')
  res.end(JSON.stringify({ sample: true, regions }))
}
