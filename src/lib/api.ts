import type { Booking, MyStall, ProfileStats, RegionSummary, RentalRequest, Stall } from '../types'

// Node 서버(/server)에서 데이터를 받아요. 서버가 꺼져 있거나 DB가 없으면 빈 값을 돌려줘요.
async function getBody(path: string): Promise<Record<string, unknown>> {
  try {
    const res = await fetch(path)
    if (!res.ok) return {}
    return await res.json()
  } catch {
    return {}
  }
}

async function getList<T>(path: string, key: string): Promise<T[]> {
  const body = await getBody(path)
  return Array.isArray(body[key]) ? (body[key] as T[]) : []
}

async function getOne<T>(path: string, key: string): Promise<T | null> {
  const body = await getBody(path)
  return (body[key] as T | undefined) ?? null
}

/** 좌판 목록 + 시연용 예시 데이터인지 여부 */
export async function fetchStalls(): Promise<{ stalls: Stall[]; sample: boolean }> {
  const body = await getBody('/api/stalls')
  return { stalls: Array.isArray(body.stalls) ? (body.stalls as Stall[]) : [], sample: body.sample === true }
}
export const fetchRegions = () => getList<RegionSummary>('/api/regions', 'regions')
export const fetchBookings = () => getList<Booking>('/api/bookings', 'bookings')
export const fetchMyStall = () => getOne<MyStall>('/api/my-stall', 'stall')
export const fetchRequests = () => getList<RentalRequest>('/api/requests', 'requests')
export const fetchProfile = () => getOne<ProfileStats>('/api/profile', 'profile')
