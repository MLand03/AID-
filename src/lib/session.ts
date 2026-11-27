import type { Role, Session } from '../types'

// DB를 붙이기 전이라 로그인 상태는 이 기기(localStorage)에만 저장해요.
const KEY = 'jwapangi.session'

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function saveSession(session: Session | null) {
  if (session) localStorage.setItem(KEY, JSON.stringify(session))
  else localStorage.removeItem(KEY)
}

// 팝업 호스트 / 시장 상인 중 마지막으로 고른 역할도 이 기기에 기억해요.
const ROLE_KEY = 'jwapangi.role'

export function loadRole(): Role {
  return localStorage.getItem(ROLE_KEY) === 'merchant' ? 'merchant' : 'host'
}

export function saveRole(role: Role) {
  localStorage.setItem(ROLE_KEY, role)
}
