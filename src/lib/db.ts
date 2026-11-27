// 앱이 데이터를 읽고 쓰는 곳은 모두 이 파일을 거쳐요.
// - Supabase 가 연결돼 있으면: Supabase DB (회원, 좌판, 예약, 찜, 프로필)
// - 연결 전이면: 시연용 예시 API(/api/stalls, /api/regions)만 읽고, 저장은 안 돼요
import { fetchRegions as fetchSampleRegions, fetchStalls as fetchSampleStalls } from './api'
import { MARKETS, THUMB_COLORS } from './markets'
import { addDays, parseDate, toYMD } from './rules'
import { supabase } from './supabase'
import type {
  Booking,
  BookingDraft,
  BookingStatus,
  MyStall,
  ProfileStats,
  RegionSummary,
  RentalRequest,
  Role,
  Session,
  Stall,
  StallDraft,
} from '../types'

export const NEED_SERVER = '서버(Supabase)를 연결하면 사용할 수 있어요'

// ── DB 한 줄 → 앱에서 쓰는 모양 ─────────────────────────

type Row = Record<string, unknown>
const str = (v: unknown) => (v == null ? '' : String(v))
const num = (v: unknown) => Number(v ?? 0)
const ymd = (v: unknown) => (v ? str(v).slice(0, 10) : null)

function toStall(r: Row): Stall {
  return {
    id: str(r.id),
    kind: r.kind as Stall['kind'],
    market: str(r.market),
    district: str(r.district),
    region: str(r.region),
    province: r.province as Stall['province'],
    spot: str(r.spot),
    sizePyeong: num(r.size_pyeong),
    description: str(r.description),
    availableFrom: str(r.available_from),
    availableTo: ymd(r.available_to),
    minDays: num(r.min_days),
    priceMonth: r.price_month != null ? num(r.price_month) : num(r.price_day) * 30,
    priceDay: num(r.price_day),
    priceWeek: num(r.price_week),
    electricity: Boolean(r.electricity),
    water: Boolean(r.water),
    thumbColor: str(r.thumb_color),
    lng: num(r.lng),
    lat: num(r.lat),
    isSample: Boolean(r.is_sample),
    ownerId: (r.owner_id as string | null) ?? null,
    photoUrl: (r.photo_url as string | null) ?? null,
  }
}

/** '야시장 골목 A-12' → ['야시장 골목', 'A-12'] */
function splitSpot(spot: string): [string, string] {
  const i = spot.lastIndexOf(' ')
  return i > 0 ? [spot.slice(0, i), spot.slice(i + 1)] : [spot, '']
}

function toBooking(r: Row): Booking {
  const s = (r.stalls ?? {}) as Row
  const [area, spotCode] = splitSpot(str(s.spot))
  const start = str(r.start_date)
  const end = str(r.end_date)
  return {
    id: str(r.id),
    code: str(r.code),
    status: r.status as BookingStatus,
    market: str(s.market),
    spotCode,
    area,
    sizePyeong: num(s.size_pyeong),
    kind: (s.kind as Booking['kind']) ?? 'vacant',
    thumbColor: str(s.thumb_color) || THUMB_COLORS[1],
    start,
    end,
    unit: r.unit as Booking['unit'],
    unitPrice: num(r.unit_price),
    units: num(r.units),
    deposit: num(r.deposit),
    paid: Boolean(r.paid_at),
    steps: [
      { label: '예약 확정', date: ymd(r.accepted_at), done: Boolean(r.accepted_at) },
      { label: '단기 사용계약 서명', date: ymd(r.contract_signed_at), done: Boolean(r.contract_signed_at) },
      { label: '대여료·보증금 결제', date: ymd(r.paid_at), done: Boolean(r.paid_at) },
      { label: '입점 (상인 짐 보관 확인)', date: start, done: Boolean(r.checked_in_at) },
      { label: '이용 후 사진 등록·원상복구 확인', date: end, done: Boolean(r.returned_at) },
      { label: '보증금 반환', date: toYMD(addDays(parseDate(end), 2)), done: Boolean(r.deposit_returned_at) },
    ],
  }
}

function toMyStall(r: Row): MyStall {
  const [area, spotCode] = splitSpot(str(r.spot))
  const from = str(r.available_from)
  return {
    id: str(r.id),
    kind: r.kind as MyStall['kind'],
    market: str(r.market),
    spotCode,
    area,
    sizePyeong: num(r.size_pyeong),
    electricity: Boolean(r.electricity),
    water: Boolean(r.water),
    thumbColor: str(r.thumb_color),
    photoUrl: (r.photo_url as string | null) ?? null,
    verified: Boolean(r.verified),
    priceMonth: r.price_month != null ? num(r.price_month) : num(r.price_day) * 30,
    priceWeek: num(r.price_week),
    priceDay: num(r.price_day),
    vacation: { on: Boolean(r.vacation_on), start: from, end: ymd(r.available_to) ?? toYMD(addDays(parseDate(from), 27)) },
    minDays: num(r.min_days) || 1,
    prepDone: Array.isArray(r.prep_done) ? (r.prep_done as number[]) : [],
  }
}

function toRequest(r: Row): RentalRequest {
  return {
    id: str(r.id),
    status: r.status as BookingStatus,
    brand: str(r.brand_name),
    summary: str(r.brand_summary),
    start: str(r.start_date),
    end: str(r.end_date),
    unit: r.unit as RentalRequest['unit'],
    units: num(r.units),
    total: num(r.unit_price) * num(r.units),
  }
}

/** DB 오류를 사람이 읽을 수 있는 말로 */
export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String(e.message) : String(e)
  if (/exclu|conflicting key|bookings_stall_id/i.test(msg)) return '이미 확정된 예약과 날짜가 겹쳐요'
  if (/Invalid login credentials/i.test(msg)) return '이메일 또는 비밀번호가 맞지 않아요'
  if (/Email not confirmed/i.test(msg)) return '메일함에서 인증 링크를 먼저 눌러 주세요'
  if (/already registered|already been registered/i.test(msg)) return '이미 가입된 이메일이에요'
  if (/Password should be at least/i.test(msg)) return '비밀번호는 6자 이상이어야 해요'
  if (/invalid.*email|email.*invalid/i.test(msg)) return '이메일 주소를 다시 확인해 주세요'
  if (/rate limit/i.test(msg)) return '잠시 후 다시 시도해 주세요'
  if (/check constraint/i.test(msg)) return '입력한 값을 다시 확인해 주세요 (예약은 1~30일)'
  return msg
}

function must<R extends { data: unknown; error: unknown }>(res: R): NonNullable<R['data']> {
  if (res.error) throw new Error(friendlyError(res.error))
  return res.data as NonNullable<R['data']>
}

// ── 로그인·회원가입 ─────────────────────────────────

export async function currentSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  const u = data.session?.user
  return u ? { type: 'member', userId: u.id, email: u.email ?? '' } : null
}

/** 로그인 상태가 바뀔 때. recovery 는 비밀번호 재설정 메일의 링크로 들어온 경우예요 */
export function onAuthChange(cb: (s: Session | null, recovery: boolean) => void) {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    const u = session?.user
    cb(u ? { type: 'member', userId: u.id, email: u.email ?? '' } : null, event === 'PASSWORD_RECOVERY')
  })
  return () => data.subscription.unsubscribe()
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.auth.signInWithPassword({ email, password }))
}

/** 가입 후 바로 로그인되면 true, 메일 인증이 필요하면 false */
export async function signUp(email: string, password: string, name: string): Promise<boolean> {
  if (!supabase) throw new Error(NEED_SERVER)
  const data = must(await supabase.auth.signUp({ email, password, options: { data: { name } } }))
  return Boolean(data.session)
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut()
}

export async function updatePassword(password: string) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.auth.updateUser({ password }))
}

export async function sendPasswordReset(email: string) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }))
}

// ── 좌판·지도 (누구나) ──────────────────────────────

export async function listStalls(): Promise<{ stalls: Stall[]; sample: boolean }> {
  if (!supabase) return fetchSampleStalls()
  const rows = must(await supabase.from('stalls').select('*').order('created_at', { ascending: false }))
  // 휴가 대여 좌판은 상인이 휴가 대여 모드를 켰을 때만 보여요
  const stalls = (rows as Row[])
    .filter((r) => r.is_sample || r.kind === 'vacant' || r.vacation_on)
    .map(toStall)
  return { stalls, sample: stalls.some((s) => s.isSample) }
}

export async function listRegions(): Promise<RegionSummary[]> {
  if (!supabase) return fetchSampleRegions()
  const rows = must(await supabase.from('region_summary').select('*'))
  return (rows as Row[]).map((r) => ({
    name: str(r.name),
    lng: num(r.lng),
    lat: num(r.lat),
    count: num(r.count),
    avgPriceMonth: r.avg_price_month != null ? num(r.avg_price_month) : num(r.avg_price_day) * 30,
    avgPriceDay: num(r.avg_price_day),
    avgPriceWeek: num(r.avg_price_week),
  }))
}

// ── 찜 ───────────────────────────────────────────

export async function listLikes(): Promise<Set<string>> {
  if (!supabase) return new Set()
  const rows = must(await supabase.from('likes').select('stall_id'))
  return new Set((rows as Row[]).map((r) => str(r.stall_id)))
}

export async function setLike(stallId: string, on: boolean) {
  if (!supabase) return
  if (on) must(await supabase.from('likes').insert({ stall_id: stallId }))
  else must(await supabase.from('likes').delete().eq('stall_id', stallId))
}

// ── 예약 (팝업 호스트) ───────────────────────────────

export async function listMyBookings(userId: string): Promise<Booking[]> {
  if (!supabase) return []
  const rows = must(
    await supabase
      .from('bookings')
      .select('*, stalls(market, spot, size_pyeong, kind, thumb_color)')
      .eq('host_id', userId)
      .order('start_date', { ascending: true }),
  )
  return (rows as Row[]).map(toBooking)
}

export async function requestBooking(d: BookingDraft) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(
    await supabase.from('bookings').insert({
      stall_id: d.stallId,
      brand_name: d.brandName,
      brand_summary: d.brandSummary,
      start_date: d.start,
      end_date: d.end,
    }),
  )
}

export async function cancelBooking(id: string) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id))
}

// ── 내 좌판 (시장 상인) ──────────────────────────────

export async function getMyStall(userId: string): Promise<MyStall | null> {
  if (!supabase) return null
  const rows = must(await supabase.from('stalls').select('*').eq('owner_id', userId).limit(1))
  const r = (rows as Row[])[0]
  return r ? toMyStall(r) : null
}

export async function createStall(userId: string, d: StallDraft): Promise<MyStall> {
  if (!supabase) throw new Error(NEED_SERVER)
  const m = MARKETS.find((x) => x.name === d.market)
  if (!m) throw new Error('시장을 골라 주세요')
  const photoUrl = d.photo ? await uploadStallPhoto(userId, d.photo) : null
  const row = must(
    await supabase
      .from('stalls')
      .insert({
        owner_id: userId,
        kind: d.kind,
        market: m.name,
        district: m.district,
        region: m.region,
        province: m.province,
        spot: d.spot,
        size_pyeong: d.sizePyeong,
        description: d.description,
        available_from: d.availableFrom,
        available_to: d.availableTo,
        min_days: d.minDays,
        price_month: d.priceMonth,
        price_day: Math.round(d.priceMonth / 30),
        price_week: Math.round(d.priceMonth / 30) * 7,
        electricity: d.electricity,
        water: d.water,
        thumb_color: THUMB_COLORS[Math.floor(Math.random() * THUMB_COLORS.length)],
        lng: m.lng + (Math.random() - 0.5) * 0.001,
        lat: m.lat + (Math.random() - 0.5) * 0.001,
        owner_consent: d.ownerConsent,
        photo_url: photoUrl,
      })
      .select('*')
      .single(),
  )
  return toMyStall(row as Row)
}

export async function updateMyStall(
  id: string,
  patch: { vacationOn?: boolean; start?: string; end?: string; prepDone?: number[] },
) {
  if (!supabase) throw new Error(NEED_SERVER)
  const body: Row = {}
  if (patch.vacationOn !== undefined) body.vacation_on = patch.vacationOn
  if (patch.start !== undefined) body.available_from = patch.start
  if (patch.end !== undefined) body.available_to = patch.end
  if (patch.prepDone !== undefined) body.prep_done = patch.prepDone
  must(await supabase.from('stalls').update(body).eq('id', id))
}

export async function listRequests(stallId: string): Promise<RentalRequest[]> {
  if (!supabase) return []
  const rows = must(
    await supabase
      .from('bookings')
      .select('*')
      .eq('stall_id', stallId)
      .in('status', ['requested', 'accepted', 'rejected'])
      .order('start_date', { ascending: true }),
  )
  return (rows as Row[]).map(toRequest)
}

export async function decideRequest(id: string, status: 'accepted' | 'rejected') {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.from('bookings').update({ status }).eq('id', id))
}

// ── MY (프로필) ────────────────────────────────────

export async function getProfile(userId: string): Promise<ProfileStats | null> {
  if (!supabase) return null
  const p = must(await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()) as Row | null
  const today = toYMD(new Date())
  const used = await supabase
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('host_id', userId)
    .eq('status', 'accepted')
    .lt('end_date', today)
  const mine = must(await supabase.from('stalls').select('id').eq('owner_id', userId)) as Row[]
  let lent = 0
  if (mine.length > 0) {
    const r = await supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .in(
        'stall_id',
        mine.map((s) => str(s.id)),
      )
      .eq('status', 'accepted')
    lent = r.count ?? 0
  }
  return {
    name: str(p?.name),
    phone: (p?.phone as string | null) ?? null,
    role: (p?.role as Role) ?? 'host',
    businessVerified: Boolean(p?.business_verified),
    brandName: (p?.brand_name as string | null) ?? null,
    productSummary: (p?.product_summary as string | null) ?? null,
    category: (p?.category as string | null) ?? null,
    price: p?.price != null ? num(p.price) : null,
    costRate: p?.cost_rate != null ? num(p.cost_rate) : null,
    extraPerDay: p?.extra_per_day != null ? num(p.extra_per_day) : null,
    usedPopups: used.count ?? 0,
    reviews: 0, // 리뷰 기능은 아직 없어요
    lentCount: lent,
  }
}

export async function updateProfile(userId: string, patch: { name?: string; phone?: string | null; role?: Role }) {
  if (!supabase) throw new Error(NEED_SERVER)
  must(await supabase.from('profiles').update(patch).eq('id', userId))
}

/** 내 상품 정보 저장 (브랜드·판매 상품·업종·객단가·원가율·기타비용) */
export async function updateProduct(
  userId: string,
  p: { brandName: string; summary: string; category: string; price: number; costRate: number; extraPerDay: number },
) {
  if (!supabase) return // 서버 연결 전에는 이 기기에만 저장돼요
  must(
    await supabase
      .from('profiles')
      .update({
        brand_name: p.brandName || null,
        product_summary: p.summary || null,
        category: p.category,
        price: p.price,
        cost_rate: p.costRate,
        extra_per_day: p.extraPerDay,
      })
      .eq('id', userId),
  )
}

// ── 좌판 사진 ─────────────────────────────────────────

/** 좌판 사진을 Storage('stall-photos/내아이디/...')에 올리고 공개 주소를 돌려줘요 */
export async function uploadStallPhoto(userId: string, file: File): Promise<string> {
  if (!supabase) throw new Error(NEED_SERVER)
  if (!file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요')
  if (file.size > 8 * 1024 * 1024) throw new Error('사진은 8MB 이하로 올려 주세요')
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
  const path = `${userId}/${Date.now()}.${ext}`
  must(await supabase.storage.from('stall-photos').upload(path, file, { contentType: file.type, upsert: false }))
  return supabase.storage.from('stall-photos').getPublicUrl(path).data.publicUrl
}
