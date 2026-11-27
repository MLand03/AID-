import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { fetchBookings, fetchMyStall, fetchProfile, fetchRegions, fetchRequests, fetchStalls } from './lib/api'
import { loadRole, loadSession, saveRole, saveSession } from './lib/session'
import { BookingScreen } from './screens/BookingScreen'
import { ExploreScreen } from './screens/ExploreScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MapScreen } from './screens/MapScreen'
import { MyScreen } from './screens/MyScreen'
import { MyStallScreen } from './screens/MyStallScreen'
import { SplashScreen } from './screens/SplashScreen'
import type {
  Booking,
  MyStall,
  PriceUnit,
  ProfileStats,
  Region,
  RegionSummary,
  RentalRequest,
  Role,
  Session,
  Stall,
} from './types'

export default function App() {
  // 앱을 켤 때마다 로딩 영상을 한 번 보여 줘요. 그동안 뒤에서 화면과 데이터를 준비해요.
  const [splash, setSplash] = useState(true)
  const hideSplash = useCallback(() => setSplash(false), [])
  const [session, setSession] = useState<Session | null>(loadSession)
  const [role, setRole] = useState<Role>(loadRole)
  const [tab, setTab] = useState<Tab>('explore')
  const [unit, setUnit] = useState<PriceUnit>('week')
  const [region, setRegion] = useState<Region>('부산 전체')
  const [liked, setLiked] = useState<Set<string>>(new Set())

  // 서버에서 받는 데이터. 좌판·지도는 시연용 예시, 예약·내 좌판·MY는 DB 연결 전이라 비어 있어요.
  const [stalls, setStalls] = useState<Stall[]>([])
  const [sample, setSample] = useState(false)
  const [regions, setRegions] = useState<RegionSummary[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [myStall, setMyStall] = useState<MyStall | null>(null)
  const [requests, setRequests] = useState<RentalRequest[]>([])
  const [profile, setProfile] = useState<ProfileStats | null>(null)

  useEffect(() => {
    fetchStalls().then((r) => {
      setStalls(r.stalls)
      setSample(r.sample)
    })
    fetchRegions().then(setRegions)
    fetchBookings().then(setBookings)
    fetchMyStall().then(setMyStall)
    fetchRequests().then(setRequests)
    fetchProfile().then(setProfile)
  }, [])

  function login(s: Session | null) {
    saveSession(s)
    setSession(s)
    setTab('explore')
  }

  function changeRole(r: Role) {
    saveRole(r)
    setRole(r)
  }

  function toggleLike(id: string) {
    setLiked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="mx-auto flex h-full max-w-[480px] flex-col bg-white">
      {splash && <SplashScreen onDone={hideSplash} />}
      {!session ? (
        <LoginScreen onLogin={login} />
      ) : (
        <>
          {tab === 'explore' && (
            <ExploreScreen
              stalls={stalls}
              sample={sample}
              unit={unit}
              onUnitChange={setUnit}
              region={region}
              onRegionChange={setRegion}
              liked={liked}
              onToggleLike={toggleLike}
            />
          )}
          {tab === 'map' && <MapScreen regions={regions} unit={unit} onUnitChange={setUnit} />}
          {tab === 'booking' && <BookingScreen bookings={bookings} />}
          {/* 좌판 데이터가 도착하면 화면을 새로 그려서 휴가 날짜 등 입력칸을 채워요 */}
          {tab === 'mystall' && <MyStallScreen key={myStall?.id ?? 'none'} stall={myStall} requests={requests} />}
          {tab === 'my' && (
            <MyScreen
              session={session}
              profile={profile}
              role={role}
              onRoleChange={changeRole}
              likedCount={liked.size}
              stallCount={myStall ? 1 : 0}
              onLogout={() => login(null)}
            />
          )}
          <BottomNav tab={tab} onChange={setTab} />
        </>
      )}
    </div>
  )
}
