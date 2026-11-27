import { useCallback, useEffect, useState } from 'react'
import { BottomNav, type Tab } from './components/BottomNav'
import { fetchRegions, fetchStalls } from './lib/api'
import { loadSession, saveSession } from './lib/session'
import { ExploreScreen } from './screens/ExploreScreen'
import { LoginScreen } from './screens/LoginScreen'
import { MapScreen } from './screens/MapScreen'
import { PlaceholderScreen } from './screens/PlaceholderScreen'
import { SplashScreen } from './screens/SplashScreen'
import type { PriceUnit, Region, RegionSummary, Session, Stall } from './types'

export default function App() {
  // 앱을 켤 때마다 로딩 영상을 한 번 보여 줘요. 그동안 뒤에서 화면과 데이터를 준비해요.
  const [splash, setSplash] = useState(true)
  const hideSplash = useCallback(() => setSplash(false), [])
  const [session, setSession] = useState<Session | null>(loadSession)
  const [tab, setTab] = useState<Tab>('explore')
  const [unit, setUnit] = useState<PriceUnit>('week')
  const [region, setRegion] = useState<Region>('부산 전체')
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [stalls, setStalls] = useState<Stall[]>([])
  const [regions, setRegions] = useState<RegionSummary[]>([])

  useEffect(() => {
    fetchStalls().then(setStalls)
    fetchRegions().then(setRegions)
  }, [])

  function login(s: Session | null) {
    saveSession(s)
    setSession(s)
    setTab('explore')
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
              unit={unit}
              onUnitChange={setUnit}
              region={region}
              onRegionChange={setRegion}
              liked={liked}
              onToggleLike={toggleLike}
            />
          )}
          {tab === 'map' && <MapScreen regions={regions} unit={unit} onUnitChange={setUnit} />}
          {tab === 'booking' && <PlaceholderScreen title="예약" />}
          {tab === 'mystall' && <PlaceholderScreen title="내 좌판" />}
          {tab === 'my' && (
            <PlaceholderScreen title="MY">
              <p className="text-[13px] text-sub">
                {session.type === 'guest' ? '게스트로 둘러보는 중이에요.' : `${session.email}로 로그인했어요.`}
              </p>
              <button
                type="button"
                onClick={() => login(null)}
                className="h-[44px] rounded-[12px] border border-line-strong bg-white px-5 text-[14px] font-bold text-ink"
              >
                {session.type === 'guest' ? '로그인하러 가기' : '로그아웃'}
              </button>
            </PlaceholderScreen>
          )}
          <BottomNav tab={tab} onChange={setTab} />
        </>
      )}
    </div>
  )
}
