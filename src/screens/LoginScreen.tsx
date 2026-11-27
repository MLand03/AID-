import { useState } from 'react'
import type { Session } from '../types'

// 로그인 화면 틀. DB를 붙이기 전이라 이메일 로그인은 아직 동작하지 않고, 게스트로만 들어갈 수 있어요.
export function LoginScreen({ onLogin }: { onLogin: (s: Session) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-white px-6 pt-20 pb-8">
      <h1 className="text-[34px] font-black tracking-tight text-brand">좌판기</h1>
      <p className="mt-1.5 text-[15px] text-sub">부울경 시장 좌판 대여</p>

      <form
        className="mt-12 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setNotice('로그인은 서버 연결 후 사용할 수 있어요. 지금은 게스트로 둘러보세요.')
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-body">이메일</span>
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            className="h-[50px] rounded-[14px] border border-line-strong bg-field px-4 text-[15.5px] text-ink outline-none placeholder:text-faint focus:border-brand"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold text-body">비밀번호</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            className="h-[50px] rounded-[14px] border border-line-strong bg-field px-4 text-[15.5px] text-ink outline-none placeholder:text-faint focus:border-brand"
          />
        </label>
        <button type="submit" className="mt-3 h-[52px] rounded-[14px] bg-brand text-[16px] font-bold text-white">
          로그인
        </button>
        {notice && <p className="text-center text-[13px] text-brand">{notice}</p>}
      </form>

      <div className="mt-5 flex justify-center gap-4 text-[13px] text-sub">
        <button type="button" onClick={() => setNotice('회원가입은 서버 연결 후 사용할 수 있어요.')}>
          회원가입
        </button>
        <span className="text-line-strong">|</span>
        <button type="button" onClick={() => setNotice('비밀번호 찾기는 서버 연결 후 사용할 수 있어요.')}>
          비밀번호 찾기
        </button>
      </div>

      <div className="mt-auto pt-10">
        <button
          type="button"
          onClick={() => onLogin({ type: 'guest' })}
          className="h-[52px] w-full rounded-[14px] border border-line-strong bg-white text-[16px] font-bold text-ink"
        >
          게스트로 둘러보기
        </button>
        <p className="mt-2.5 text-center text-[12px] text-sub">게스트는 둘러보기만 할 수 있어요. 예약은 로그인 후 가능해요.</p>
      </div>
    </div>
  )
}
