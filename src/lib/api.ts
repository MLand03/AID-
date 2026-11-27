import type { RegionSummary, Stall } from '../types'

// Node 서버(/server)에서 데이터를 받아요. 서버가 꺼져 있으면 빈 목록을 돌려줘요.
async function getJson<T>(path: string, key: string): Promise<T[]> {
  try {
    const res = await fetch(path)
    if (!res.ok) return []
    const body = await res.json()
    return Array.isArray(body[key]) ? body[key] : []
  } catch {
    return []
  }
}

export const fetchStalls = () => getJson<Stall>('/api/stalls', 'stalls')
export const fetchRegions = () => getJson<RegionSummary>('/api/regions', 'regions')
