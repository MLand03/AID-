import { useState } from 'react'
import { friendlyError, updatePassword } from '../lib/db'
import { inputClass, primaryButton } from '../lib/styles'
import { BottomSheet, Field } from './ui'

// 비밀번호 재설정 메일의 링크를 눌러 앱에 들어오면 열리는 시트
// Supabase 가 링크로 잠깐 로그인시켜 주고, 여기서 새 비밀번호를 저장해요.
export function NewPasswordSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [password, setPassword] = useState('')
  const [password2, setPassword2] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save() {
    setError('')
    if (password.length < 6) return setError('비밀번호는 6자 이상이어야 해요')
    if (password !== password2) return setError('비밀번호가 서로 달라요')
    setBusy(true)
    try {
      await updatePassword(password)
      onDone()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet title="새 비밀번호 정하기" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <p className="text-[13.5px] text-sub">재설정 링크로 들어왔어요. 앞으로 쓸 새 비밀번호를 입력해 주세요.</p>
        <Field label="새 비밀번호" hint="6자 이상">
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
        <Field label="새 비밀번호 확인">
          <input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} className={inputClass} />
        </Field>
        {error && <p className="text-center text-[13px] text-brand">{error}</p>}
        <button type="button" disabled={busy} onClick={save} className={primaryButton}>
          {busy ? '저장하는 중…' : '새 비밀번호 저장'}
        </button>
      </div>
    </BottomSheet>
  )
}
