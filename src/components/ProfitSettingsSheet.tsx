import { useState } from 'react'
import { CATEGORIES, periodDays, type Category, type ProfitSettings } from '../lib/profit'
import { MAX_USE_DAYS } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import { BottomSheet, Field } from './ui'

// '내 상품 정보' 입력 폼
// 회원가입 직후(온보딩 화면), MY, 탐색의 '내 상품' 칩에서 같이 써요.
// 저장하면 모든 좌판의 예상 순이익과 추천 등급이 이 정보로 다시 계산되고,
// 브랜드 이름·판매 상품은 예약 요청에 자동으로 들어가요.
export function ProductForm({
  value,
  submitLabel,
  onSave,
}: {
  value: ProfitSettings
  submitLabel: string
  onSave: (s: ProfitSettings) => void | Promise<void>
}) {
  const [s, setS] = useState(value)
  const [price, setPrice] = useState(String(value.price))
  const [cost, setCost] = useState(String(Math.round(value.costRate * 100)))
  const [extra, setExtra] = useState(String(value.extraPerDay))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const days = periodDays(s.start, s.end).length

  async function save() {
    setError('')
    if (!s.brandName.trim()) return setError('브랜드(팝업) 이름을 입력해 주세요')
    if (days < 1) return setError('마지막 날은 시작일과 같거나 뒤여야 해요')
    if (days > MAX_USE_DAYS) return setError(`한 번에 최대 ${MAX_USE_DAYS}일까지 계산할 수 있어요`)
    const p = Number(price)
    const c = Number(cost)
    const e = Number(extra)
    if (!(p > 0)) return setError('상품 가격(객단가)을 입력해 주세요')
    if (!(c >= 0 && c < 100)) return setError('원가율은 0~99% 사이로 입력해 주세요')
    if (!(e >= 0)) return setError('기타비용을 확인해 주세요')
    setBusy(true)
    try {
      await onSave({ ...s, brandName: s.brandName.trim(), summary: s.summary.trim(), price: p, costRate: c / 100, extraPerDay: e })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  const num = (v: string, set: (x: string) => void, ph: string) => (
    <input inputMode="numeric" value={v} onChange={(ev) => set(ev.target.value.replace(/[^0-9]/g, ''))} placeholder={ph} className={inputClass} />
  )

  return (
    <div className="flex flex-col gap-3.5">
      <Field label="브랜드(팝업) 이름">
        <input
          value={s.brandName}
          onChange={(e) => setS({ ...s, brandName: e.target.value })}
          maxLength={60}
          placeholder="예: 핸드메이드 키링 '조개껍질'"
          className={inputClass}
        />
      </Field>
      <Field label="무엇을 파나요?" hint="상인이 업종이 겹치는지 보고 수락해요">
        <input
          value={s.summary}
          onChange={(e) => setS({ ...s, summary: e.target.value })}
          maxLength={120}
          placeholder="예: 부산 관광 기념 키링·스티커"
          className={inputClass}
        />
      </Field>

      <div>
        <span className="text-[13px] font-bold text-body">업종</span>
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
        <Field label="상품 가격 (원)" hint="손님 1명이 쓰는 돈">
          {num(price, setPrice, '8000')}
        </Field>
        <Field label="원가율 (%)" hint="재료비 비율">
          {num(cost, setCost, '40')}
        </Field>
      </div>
      <Field label="하루 기타비용 (원)" hint="포장, 교통, 소모품 등 (대여료·재료비 제외)">
        {num(extra, setExtra, '10000')}
      </Field>

      <div className="flex gap-2">
        <Field label="운영 시작일">
          <input type="date" value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} className={inputClass} />
        </Field>
        <Field label="마지막 날">
          <input type="date" value={s.end} min={s.start} onChange={(e) => setS({ ...s, end: e.target.value })} className={inputClass} />
        </Field>
      </div>
      <p className="-mt-2 text-[12px] text-sub">
        {days > 0 ? `${days}일` : '-'} · 한 번에 1~{MAX_USE_DAYS}일 (7일 단위면 주 가격으로 계산)
      </p>

      {error && <p className="text-center text-[13px] text-brand">{error}</p>}
      <button type="button" disabled={busy} onClick={save} className={primaryButton}>
        {busy ? '저장하는 중…' : submitLabel}
      </button>
    </div>
  )
}

export function ProfitSettingsSheet({
  value,
  onClose,
  onSave,
}: {
  value: ProfitSettings
  onClose: () => void
  onSave: (s: ProfitSettings) => void | Promise<void>
}) {
  return (
    <BottomSheet title="내 상품 정보" onClose={onClose}>
      <p className="mb-3.5 text-[13px] leading-relaxed text-sub">
        바꾸면 모든 좌판의 <b className="text-ink">예상 순수익</b>과 <b className="text-ink">추천 등급</b>이 다시 계산돼요.
      </p>
      <ProductForm value={value} submitLabel="저장하고 다시 추천 받기" onSave={onSave} />
    </BottomSheet>
  )
}
