import type { RegionSummary, Stall } from '../types'

// 시연용 예시 API (Supabase 연결 전에만 써요). 서버가 꺼져 있으면 빈 값을 돌려줘요.
async function getBody(path: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(path)
    if (!res.ok) return {}
    return await res.json()
  } catch {
    return {}
  }
}

/** 좌판 목록 + 시연용 예시 데이터인지 여부 */
export async function fetchStalls(): Promise<{ stalls: Stall[]; sample: boolean }> {
  const body = await getBody('/api/stalls')
  const stalls = Array.isArray(body.stalls) ? (body.stalls as Stall[]) : []
  return { stalls: stalls.map((s) => ({ ...s, isSample: body.sample === true })), sample: body.sample === true }
}

export async function fetchRegions(): Promise<RegionSummary[]> {
  const body = await getBody('/api/regions')
  return Array.isArray(body.regions) ? (body.regions as RegionSummary[]) : []
}
