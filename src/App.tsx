import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookingSheet } from './components/BookingSheet'
import { NewPasswordSheet } from './components/NewPasswordSheet'
import { ProfitSettingsSheet } from './components/ProfitSettingsSheet'
import { BottomNav, type Tab } from './components/BottomNav'
import {
  currentSession,
  friendlyError,
  getMyStall,
  getProfile,
  listLikes,
  listMyBookings,
  listRegions,
  listRequests,
  listStalls,
  onAuthChange,
  setLike,
  signOut,
  updateProduct,
  updateProfile,
} from './lib/db'
import {
  averagePassersby,
  CATEGORIES,
  estimateProfit,
  loadCrowd,
  type Category,
  type CrowdData,
  type ProfitSettings,
} from './lib/profit'
import { loadProfitSettings, saveProfitSettings } from './lib/profitSettings'
import { loadRole, loadSession, saveRole, saveSession } from './lib/session'
import { isSupabaseReady, openedFromRecoveryLink } from './lib/supabase'
import { useNotice } from './lib/useNotice'
import { BookingScreen } from './screens/BookingScreen'
import { ExploreScreen, type StallInsight } from './screens/ExploreScreen'
import { LoginScreen } from './screens/LoginScreen'
import { autoSignIn } from './lib/autoLogin'
import { MapScreen } from './screens/MapScreen'
import { MyScreen } from './screens/MyScreen'
import { MyStallScreen } from './screens/MyStallScreen'
import { OnboardingScreen } from './screens/OnboardingScreen'
import { SplashScreen } from './screens/SplashScreen'
import type {
  Booking,
  MyStall,
  ProfileStats,
  Region,
  RegionSummary,
  RentalRequest,
  Role,
  Session,
  Stall,
} from './types'

export default function App() {
  // 앱을 켤 때마다 로딩 화면을 한 번 보여 줘요. 그동안 뒤에서 화면과 데이터를 준비해요.
  const [splash, setSplash] = useState(true)
  const hideSplash = useCallback(() => setSplash(false), [])
  // 회원은 Supabase 로그인 상태를, 게스트는 이 기기에 저장한 상태를 써요
  const [session, setSession] = useState<Session | null>(() => (isSupabaseReady ? null : loadSession()))
  const [authChecked, setAuthChecked] = useState(!isSupabaseReady)
  const [role, setRole] = useState<Role>(loadRole)
  const [tab, setTab] = useState<Tab>('explore')
  const [region, setRegion] = useState<Region>('전체 지역')
  const [notice, showNotice] = useNotice()

  // 누구나 보는 데이터
  const [stalls, setStalls] = useState<Stall[]>([])
  const [sample, setSample] = useState(false)
  const [regions, setRegions] = useState<RegionSummary[]>([])
  // 로그인한 사람의 데이터
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [bookings, setBookings] = useState<Booking[]>([])
  const [myStall, setMyStall] = useState<MyStall | null>(null)
  const [requests, setRequests] = useState<RentalRequest[]>([])
  const [profile, setProfile] = useState<ProfileStats | null>(null)
  const [opened, setOpened] = useState<Stall | null>(null) // 예약 요청 시트를 연 좌판
  const [recovering, setRecovering] = useState(openedFromRecoveryLink) // 비밀번호 재설정 링크로 들어옴

  // 수익 예측: 유동인구 데이터 + 팝업 운영자의 '내 상품 정보' → 좌판마다 예상 순수익과 추천 등급
  const [crowd, setCrowd] = useState<CrowdData | null>(null)
  const [profitSettings, setProfitSettings] = useState<ProfitSettings>(loadProfitSettings)
  const [editingSettings, setEditingSettings] = useState(false)
  // 회원가입 직후: 내 상품 정보 입력 화면 (값은 가입할 때 넣은 이름)
  const [onboarding, setOnboarding] = useState<string | null>(null)
  useEffect(() => {
    loadCrowd().then(setCrowd)
  }, [])
  const insights = useMemo(() => {
    const out: Record<string, StallInsight> = {}
    for (const s of stalls) {
      out[s.id] = { estimate: estimateProfit(s, profitSettings, crowd), passersby: averagePassersby(s, crowd) }
    }
    return out
  }, [stalls, profitSettings, crowd])
  const crowdRange = crowd ? crowd.source : ''

  /** 내 상품 정보 저장: 이 기기 + (회원이면) 서버 프로필. 저장하면 모든 좌판 추천 등급이 다시 계산돼요 */
  async function saveSettings(s: ProfitSettings) {
    if (userId) await updateProduct(userId, s).catch((e) => Promise.reject(new Error(friendlyError(e))))
    saveProfitSettings(s)
    setProfitSettings(s)
    setEditingSettings(false)
  }

  const userId = session?.type === 'member' ? session.userId : null

  const loadPublic = useCallback(() => {
    listStalls()
      .then((r) => {
        setStalls(r.stalls)
        setSample(r.sample)
      })
      .catch((e) => showNotice(friendlyError(e)))
    listRegions()
      .then(setRegions)
      .catch(() => {})
  }, [showNotice])

  const loadMine = useCallback(async () => {
    if (!userId) return
    try {
      const [likes, mine, stall, prof] = await Promise.all([
        listLikes(),
        listMyBookings(userId),
        getMyStall(userId),
        getProfile(userId),
      ])
      setLiked(likes)
      setBookings(mine)
      setMyStall(stall)
      setProfile(prof)
      if (prof?.role) setRole(prof.role)
      // 서버에 저장된 내 상품 정보가 있으면 그걸로 맞춰요 (기간은 이 기기 값 유지)
      if (prof && (prof.brandName || prof.price)) {
        setProfitSettings((prev) => {
          const next: ProfitSettings = {
            ...prev,
            brandName: prof.brandName ?? prev.brandName,
            summary: prof.productSummary ?? prev.summary,
            category: prof.category && prof.category in CATEGORIES ? (prof.category as Category) : prev.category,
            price: prof.price ?? prev.price,
            costRate: prof.costRate ?? prev.costRate,
            extraPerDay: prof.extraPerDay ?? prev.extraPerDay,
          }
          saveProfitSettings(next)
          return next
        })
      }
      setRequests(stall ? await listRequests(stall.id) : [])
    } catch (e) {
      showNotice(friendlyError(e))
    }
  }, [userId, showNotice])

  // 처음 켤 때: Supabase 로그인 상태 확인 + 로그인/로그아웃을 따라가요
  useEffect(() => {
    if (!isSupabaseReady) return
    ;(async () => {
      let s = await currentSession()
      // 로그인돼 있지 않으면 기본 계정으로 자동 로그인 (로그인 화면 없이 바로 시작)
      if (!s) {
        try {
          await autoSignIn()
          s = await currentSession()
        } catch (e) {
          console.warn('자동 로그인 실패', e)
        }
      }
      setSession(s ?? loadSession())
      setAuthChecked(true)
    })()
    return onAuthChange((s, recovery) => {
      if (recovery) setRecovering(true)
      if (s) setSession(s)
      else setSession((prev) => (prev?.type === 'member' ? null : prev))
    })
  }, [])

  useEffect(() => {
    loadPublic()
  }, [loadPublic])

  useEffect(() => {
    loadMine()
  }, [loadMine])

  // 다른 앱을 보다가 돌아오면 새 요청·수락 결과를 다시 불러와요
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      loadPublic()
      loadMine()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [loadPublic, loadMine])

  // 탭을 옮길 때마다 그 탭에 필요한 데이터를 새로 불러와요
  function changeTab(t: Tab) {
    setTab(t)
    if (t === 'explore' || t === 'map') loadPublic()
    else loadMine()
  }

  function enterAsGuest(s: Session) {
    saveSession(s)
    setSession(s)
    setTab('explore')
  }

  async function logout() {
    // 로그아웃하면 내 정보는 화면에서 바로 지워요
    setLiked(new Set())
    setBookings([])
    setMyStall(null)
    setRequests([])
    setProfile(null)
    saveSession(null)
    if (session?.type === 'member') await signOut()
    setSession(null)
    setTab('explore')
  }

  function goLogin() {
    setOpened(null)
    logout()
  }

  function changeRole(r: Role) {
    saveRole(r)
    setRole(r)
    if (userId) updateProfile(userId, { role: r }).catch((e) => showNotice(friendlyError(e)))
  }

  async function toggleLike(id: string) {
    if (!userId) {
      showNotice('로그인하면 찜할 수 있어요')
      return
    }
    const on = !liked.has(id)
    setLiked((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
    try {
      await setLike(id, on)
    } catch (e) {
      showNotice(friendlyError(e))
      loadMine()
    }
  }

  const ready = authChecked

  return (
    <div className="mx-auto flex h-full max-w-[480px] flex-col bg-white">
      {splash && <SplashScreen onDone={hideSplash} />}
      {!ready ? null : !session ? (
        <LoginScreen onGuest={enterAsGuest} onSignedUp={(name) => setOnboarding(name)} />
      ) : onboarding !== null ? (
        <OnboardingScreen
          name={onboarding}
          value={profitSettings}
          onSave={async (s) => {
            await saveSettings(s)
            setOnboarding(null)
            setTab('explore')
            showNotice('내 상품 기준으로 좌판을 추천 순서대로 정렬했어요')
          }}
          onSkip={() => setOnboarding(null)}
        />
      ) : (
        <>
          {tab === 'explore' && (
            <ExploreScreen
              stalls={stalls}
              insights={insights}
              settings={profitSettings}
              onOpenSettings={() => setEditingSettings(true)}
              sample={sample}
              region={region}
              onRegionChange={setRegion}
              liked={liked}
              onToggleLike={toggleLike}
              onOpenStall={setOpened}
            />
          )}
          {tab === 'map' && <MapScreen regions={regions} />}
          {tab === 'booking' && <BookingScreen bookings={bookings} loggedIn={Boolean(userId)} onChanged={loadMine} />}
          {/* 좌판 데이터가 도착하면 화면을 새로 그려서 휴가 날짜 등 입력칸을 채워요 */}
          {tab === 'mystall' && (
            <MyStallScreen
              key={myStall?.id ?? 'none'}
              session={session}
              stall={myStall}
              requests={requests}
              onChanged={() => {
                loadMine()
                loadPublic()
              }}
              onNeedLogin={goLogin}
            />
          )}
          {tab === 'my' && (
            <MyScreen
              session={session}
              profile={profile}
              role={role}
              onRoleChange={changeRole}
              likedCount={liked.size}
              stallCount={myStall ? 1 : 0}
              onLogout={logout}
              onProfileChanged={loadMine}
              product={profitSettings}
              onEditProduct={() => setEditingSettings(true)}
            />
          )}
          <BottomNav tab={tab} onChange={changeTab} />
          {opened && (
            <BookingSheet
              stall={opened}
              session={session}
              settings={profitSettings}
              estimate={insights[opened.id]?.estimate ?? null}
              passersby={insights[opened.id]?.passersby ?? null}
              crowdRange={crowdRange}
              onEditSettings={() => setEditingSettings(true)}
              onClose={() => setOpened(null)}
              onNeedLogin={goLogin}
              onDone={() => {
                setOpened(null)
                showNotice('예약 요청을 보냈어요. 예약 탭에서 확인할 수 있어요')
                loadMine()
              }}
            />
          )}
          {editingSettings && (
            <ProfitSettingsSheet value={profitSettings} onClose={() => setEditingSettings(false)} onSave={saveSettings} />
          )}
          {recovering && session.type === 'member' && (
            <NewPasswordSheet
              onClose={() => setRecovering(false)}
              onDone={() => {
                setRecovering(false)
                showNotice('새 비밀번호로 바꿨어요')
              }}
            />
          )}
          {notice}
        </>
      )}
    </div>
  )
}
