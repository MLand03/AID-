import { useState } from 'react'
import { CATEGORIES, periodDays, type Category, type ProfitSettings } from '../lib/profit'
import { MAX_USE_DAYS } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import { BottomSheet, Field } from './ui'

// '내 조건' 시트: 팝업 운영자가 기간·업종·객단가·원가율·기타비용을 넣으면
// 모든 좌판의 예상 순이익과 추천 등급(강력 추천~대안 제시)이 이 조건으로 다시 계산돼요.
export function ProfitSettingsSheet({
  value,
  onClose,
  onSave,
}: {
  value: ProfitSettings
  onClose: () => void
  onSave: (s: ProfitSettings) => void
}) {
  const [s, setS] = useState(value)
  const [price, setPrice] = useState(String(value.price))
  const [cost, setCost] = useState(String(Math.round(value.costRate * 100)))
  const [extra, setExtra] = useState(String(value.extraPerDay))
  const [error, setError] = useState('')
  const days = periodDays(s.start, s.end).length

  function save() {
    setError('')
    if (days < 1) return setError('마지막 날은 시작일과 같거나 뒤여야 해요')
    if (days > MAX_USE_DAYS) return setError(`한 번에 최대 ${MAX_USE_DAYS}일까지 계산할 수 있어요`)
    const p = Number(price)
    const c = Number(cost)
    const e = Number(extra)
    if (!(p > 0)) return setError('객단가를 입력해 주세요')
    if (!(c >= 0 && c < 100)) return setError('원가율은 0~99% 사이로 입력해 주세요')
    if (!(e >= 0)) return setError('기타비용을 확인해 주세요')
    onSave({ ...s, price: p, costRate: c / 100, extraPerDay: e })
  }

  const num = (v: string, set: (x: string) => void, ph: string) => (
    <input inputMode="numeric" value={v} onChange={(ev) => set(ev.target.value.replace(/[^0-9]/g, ''))} placeholder={ph} className={inputClass} />
  )

  return (
    <BottomSheet title="내 조건으로 수익 계산" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <p className="text-[13px] leading-relaxed text-sub">
          입력한 조건으로 좌판마다 <b className="text-ink">예상 순이익</b>을 계산하고, 투자 대비 수익률에 따라{' '}
          <b className="text-ink">추천 등급</b>(강력 추천 · 추천 · 조건부 추천 · 대안 제시)을 매겨요.
        </p>

        <div className="flex gap-2">
          <Field label="사용 시작일">
            <input type="date" value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} className={inputClass} />
          </Field>
          <Field label="마지막 날">
            <input type="date" value={s.end} min={s.start} onChange={(e) => setS({ ...s, end: e.target.value })} className={inputClass} />
          </Field>
        </div>
        <p className="-mt-2 text-[12px] text-sub">
          {days > 0 ? `${days}일` : '-'} · 한 번에 1~{MAX_USE_DAYS}일 (7일 단위면 주 가격으로 계산)
        </p>

        <div>
          <span className="text-[13px] font-bold text-body">무엇을 파나요?</span>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {(Object.keys(CATEGORIES) as Category[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setS({ ...s, category: k })}
                className={`h-[42px] rounded-[12px] border text-[13.5px] ${
                  s.category === k ? 'border-ink bg-ink font-bold text-white' : 'border-line-strong bg-white text-body'
                }`}
              >
                {CATEGORIES[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Field label="객단가 (원)" hint="손님 1명이 쓰는 돈">
            {num(price, setPrice, '8000')}
          </Field>
          <Field label="원가율 (%)" hint="재료비 비율">
            {num(cost, setCost, '40')}
          </Field>
        </div>
        <Field label="하루 기타비용 (원)" hint="포장, 교통, 소모품 등 (대여료·재료비 제외)">
          {num(extra, setExtra, '10000')}
        </Field>

        {error && <p className="text-center text-[13px] text-brand">{error}</p>}
        <button type="button" onClick={save} className={primaryButton}>
          이 조건으로 추천 등급 매기기
        </button>
      </div>
    </BottomSheet>
  )
}
