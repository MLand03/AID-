import type { Session } from '../types'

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
