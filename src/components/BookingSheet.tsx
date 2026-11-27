import { useState } from 'react'
import { friendlyError, requestBooking } from '../lib/db'
import { addDays, countUseDays, formatPrice, MAX_USE_DAYS, parseDate, toYMD } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import type { Session, Stall } from '../types'
import { BottomSheet, Field } from './ui'

// 좌판 카드를 누르면 열리는 '예약 요청' 시트
// 공간 사용 예약: 1~30일. 가격은 화면에서 보여 주기만 하고, 실제 금액은 DB가 좌판 가격으로 다시 계산해요.
// 요청을 보내면 상인이 수락해야 예약이 확정돼요.

const DEPOSIT = 100000

export function BookingSheet({
  stall,
  session,
  onClose,
  onDone,
  onNeedLogin,
}: {
  stall: Stall
  session: Session
  onClose: () => void
  onDone: () => void
  onNeedLogin: () => void
}) {
  const [today] = useState(() => toYMD(new Date()))
  const first = stall.availableFrom > today ? stall.availableFrom : today
  const lastAllowed = stall.availableTo ?? toYMD(addDays(parseDate(first), 180))
  const defaultEnd = toYMD(addDays(parseDate(first), Math.max(stall.minDays, 7) - 1))
  const [start, setStart] = useState(first)
  const [end, setEnd] = useState(defaultEnd > lastAllowed ? lastAllowed : defaultEnd)
  const [brand, setBrand] = useState('')
  const [summary, setSummary] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const days = start && end ? countUseDays(start, end) : 0
  const byWeek = days > 0 && days % 7 === 0
  const fee = byWeek ? (days / 7) * stall.priceWeek : days * stall.priceDay

  let problem = ''
  if (days < 1) problem = '마지막 날은 시작일과 같거나 뒤여야 해요'
  else if (days > MAX_USE_DAYS) problem = `한 번에 최대 ${MAX_USE_DAYS}일까지 예약할 수 있어요`
  else if (days < stall.minDays) problem = `이 좌판은 최소 ${stall.minDays}일부터 예약할 수 있어요`
  else if (start < stall.availableFrom || end > lastAllowed) problem = '대여 가능한 기간 안에서 골라 주세요'

  async function submit() {
    setError('')
    if (session.type === 'guest') return onNeedLogin()
    if (problem) return setError(problem)
    if (!brand.trim()) return setError('브랜드(팝업) 이름을 입력해 주세요')
    setBusy(true)
    try {
      await requestBooking({ stallId: stall.id, brandName: brand.trim(), brandSummary: summary.trim(), start, end })
      onDone()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <BottomSheet title="예약 요청" onClose={onClose}>
      <div className="flex gap-3 rounded-[14px] bg-canvas p-3">
        <div className="size-[52px] shrink-0 rounded-[12px]" style={{ background: stall.thumbColor }} />
        <div className="min-w-0">
          <p className="text-[16px] font-bold text-ink">{stall.market}</p>
          <p className="text-[13px] text-sub">
            {stall.spot} · 약 {stall.sizePyeong}평 · 전기 {stall.electricity ? 'O' : 'X'} · 수도 {stall.water ? 'O' : 'X'}
          </p>
          {stall.isSample && <p className="mt-0.5 text-[12px] text-brand">시연용 예시 좌판이라 상인이 수락하지 않아요</p>}
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <Field label="사용 시작일">
          <input type="date" value={start} min={first} max={lastAllowed} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </Field>
        <Field label="마지막 날">
          <input type="date" value={end} min={start} max={lastAllowed} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <p className="mt-1.5 text-[12px] text-sub">
        한 번에 1~{MAX_USE_DAYS}일까지 예약할 수 있어요 (공간 사용 예약). 7일 단위면 주 가격으로 계산돼요.
      </p>

      <div className="mt-4 flex flex-col gap-3">
        <Field label="브랜드(팝업) 이름">
          <input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={60} placeholder="예: 핸드메이드 키링 '조개껍질'" className={inputClass} />
        </Field>
        <Field label="무엇을 파나요? (선택)" hint="상인이 업종이 겹치는지 보고 수락해요">
          <input value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={120} placeholder="예: 부산 관광 기념 키링·스티커" className={inputClass} />
        </Field>
      </div>

      <dl className="mt-4 flex flex-col gap-2 rounded-[14px] bg-canvas px-3.5 py-3.5 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-sub">
            대여료 ({byWeek ? `주 ${formatPrice(stall.priceWeek)} × ${days / 7}` : `하루 ${formatPrice(stall.priceDay)} × ${Math.max(days, 0)}`})
          </dt>
          <dd className="text-body">{problem && days < 1 ? '-' : formatPrice(fee)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-sub">보증금 (이용 후 반환)</dt>
          <dd className="text-body">{formatPrice(DEPOSIT)}</dd>
        </div>
        <div className="flex justify-between font-bold text-ink">
          <dt>예상 합계</dt>
          <dd>{days < 1 ? '-' : formatPrice(fee + DEPOSIT)}</dd>
        </div>
      </dl>

      {(error || problem) && <p className="mt-3 text-center text-[13px] text-brand">{error || problem}</p>}

      <button type="button" disabled={busy} onClick={submit} className={`mt-4 ${primaryButton}`}>
        {session.type === 'guest' ? '로그인하고 예약 요청하기' : busy ? '보내는 중…' : '예약 요청 보내기'}
      </button>
      <p className="mt-2 text-center text-[12px] text-sub">상인이 수락하면 예약이 확정돼요. 결제는 아직 앱에서 하지 않아요.</p>
    </BottomSheet>
  )
}
