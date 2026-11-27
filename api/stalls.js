// Vercel에 배포되는 API: GET /api/stalls
// 지금은 시연용 예시 데이터를 돌려줘요. DB를 연결하면 여기서 DB를 읽어요.
import { stalls } from '../server/sample-data.js'

export default function handler(_req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 's-maxage=60')
  res.end(JSON.stringify({ sample: true, stalls }))
}
