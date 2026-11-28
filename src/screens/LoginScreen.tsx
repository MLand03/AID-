import { useState, type FormEvent } from 'react'
import { Field } from '../components/ui'
import { friendlyError, sendPasswordReset, signIn, signUp } from '../lib/db'
import { autoSignIn } from '../lib/autoLogin'
import { inputClass, primaryButton } from '../lib/styles'
import { isSupabaseReady } from '../lib/supabase'
import type { Session } from '../types'

// 회원가입(앱을 처음 켜면 이 화면부터) · 로그인 · 비밀번호 찾기
// 회원 정보는 Supabase Auth 에 저장돼요. 비밀번호는 Supabase 가 암호화해서 보관하고, 앱은 볼 수 없어요.
// 게스트로 둘러보기는 서버 없이도 돼요.

type Mode = 'login' | 'signup' | 'reset'

export function LoginScreen({
  onGuest,
  onSignedUp,
}: {
  onGuest: (s: Session) => void
  onSignedUp: (name: string) => void // 가입하고 바로 로그인되면 → 내 상품 정보 입력 화면으로
}) {
  const [mode, setMode] = useState<Mode>('signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  function switchMode(m: Mode) {
    setMode(m)
    setError('')
    setNotice('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!isSupabaseReady) {
      setError('아직 서버가 연결되지 않았어요. 지금은 게스트로 둘러보세요.')
      return
    }
    // 아무것도 입력하지 않고 누르면 기본 계정으로 로그인
    if (mode !== 'reset' && !name.trim() && !email.trim() && !password && !password2) return quickLogin()
    if (mode === 'signup') {
      if (!name.trim()) return setError('이름을 입력해 주세요')
      if (password.length < 6) return setError('비밀번호는 6자 이상이어야 해요')
      if (password !== password2) return setError('비밀번호가 서로 달라요')
      if (!agree) return setError('개인정보 수집·이용에 동의해 주세요')
    }
    setBusy(true)
    try {
      if (mode === 'login') {
        await signIn(email.trim(), password)
        // 로그인되면 App 이 바로 다음 화면으로 넘겨요
      } else if (mode === 'signup') {
        const loggedIn = await signUp(email.trim(), password, name.trim())
        if (loggedIn) onSignedUp(name.trim())
        else {
          setNotice('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.')
          switchMode('login')
          setNotice('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.')
        }
      } else {
        await sendPasswordReset(email.trim())
        setNotice('비밀번호를 다시 정하는 링크를 메일로 보냈어요.')
      }
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  async function quickLogin() {
    setError('')
    setNotice('')
    if (!isSupabaseReady) return setError('아직 서버가 연결되지 않았어요. 지금은 게스트로 둘러보세요.')
    setBusy(true)
    try {
      await autoSignIn()
      // 시연용: 바로 시작해도 회원가입 직후처럼 '내 상품 정보' 입력 화면부터 보여 줘요
      onSignedUp('')
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const title = { login: '로그인', signup: '회원가입', reset: '비밀번호 찾기' }[mode]

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white px-6 pt-16 pb-8">
      <h1 className="text-[34px] font-black tracking-tight text-brand">좌판기</h1>
      <p className="mt-1.5 text-[15px] text-sub">{mode === 'login' ? '부울경 시장 좌판 대여' : title}</p>

      <form className="mt-10 flex flex-col gap-3" onSubmit={submit} noValidate>
        {mode === 'signup' && (
          <Field label="이름">
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="홍길동" className={inputClass} />
          </Field>
        )}
        <Field label="이메일">
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            className={inputClass}
          />
        </Field>
        {mode !== 'reset' && (
          <Field label="비밀번호" hint={mode === 'signup' ? '6자 이상' : undefined}>
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호"
              className={inputClass}
            />
          </Field>
        )}
        {mode === 'signup' && (
          <>
            <Field label="비밀번호 확인">
              <input
                type="password"
                autoComplete="new-password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                placeholder="한 번 더 입력"
                className={inputClass}
              />
            </Field>
            <label className="mt-1 flex items-start gap-2.5 text-[13px] leading-relaxed text-body">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-4 accent-[#2d5b8a]" />
              <span>
                <b>[필수] 개인정보 수집·이용 동의</b>
                <br />
                이름, 이메일, 내 상품 정보(브랜드·판매 상품·가격), (선택) 전화번호를 회원 관리·좌판 추천·예약 확인에만 써요. 탈퇴를 요청하면 지워요.
              </span>
            </label>
          </>
        )}

        <button type="submit" disabled={busy} className={`mt-3 ${primaryButton}`}>
          {busy ? '잠시만요…' : mode === 'reset' ? '재설정 메일 보내기' : title}
        </button>
        {error && <p className="text-center text-[13px] text-brand">{error}</p>}
        {notice && <p className="text-center text-[13px] text-ok">{notice}</p>}
      </form>

      <div className="mt-5 flex justify-center gap-4 text-[13px] text-sub">
        {mode === 'signup' ? (
          <button type="button" onClick={() => switchMode('login')}>
            이미 계정이 있어요 · <b className="text-ink">로그인</b>
          </button>
        ) : mode === 'login' ? (
          <>
            <button type="button" onClick={() => switchMode('signup')}>
              회원가입
            </button>
            <span className="text-line-strong">|</span>
            <button type="button" onClick={() => switchMode('reset')}>
              비밀번호 찾기
            </button>
          </>
        ) : (
          <button type="button" onClick={() => switchMode('login')}>
            로그인으로 돌아가기
          </button>
        )}
      </div>

      <div className="mt-auto pt-10">
        <button type="button" disabled={busy} onClick={quickLogin} className={`mb-2.5 ${primaryButton}`}>
          바로 시작하기
        </button>
        <button
          type="button"
          onClick={() => onGuest({ type: 'guest' })}
          className="h-[52px] w-full rounded-[14px] border border-line-strong bg-white text-[16px] font-bold text-ink"
        >
          게스트로 둘러보기
        </button>
        <p className="mt-2.5 text-center text-[12px] text-sub">게스트는 둘러보기만 할 수 있어요. 예약은 로그인 후 가능해요.</p>
      </div>
    </div>
  )
}
