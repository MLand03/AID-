import { useState } from 'react'
import { createStall, friendlyError } from '../lib/db'
import { MARKETS } from '../lib/markets'
import { addDays, toYMD } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import type { MyStall, StallKind } from '../types'
import { BottomSheet, Field, Segmented } from './ui'

// 시장 상인이 내 좌판을 처음 올리는 시트
// 점포 소유자 동의 확인은 필수예요 (빌린 사람이 다시 빌려주는 '전대'를 막기 위해서). DB도 동의 없으면 저장을 막아요.

export function StallRegisterSheet({
  userId,
  onClose,
  onDone,
}: {
  userId: string
  onClose: () => void
  onDone: (s: MyStall) => void
}) {
  const [today] = useState(() => toYMD(new Date()))
  const [market, setMarket] = useState('')
  const [kind, setKind] = useState<StallKind>('vacation')
  const [spot, setSpot] = useState('')
  const [size, setSize] = useState('2')
  const [description, setDescription] = useState('')
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(() => toYMD(addDays(new Date(), 27)))
  const [minDays, setMinDays] = useState('1')
  const [priceDay, setPriceDay] = useState('20000')
  const [priceWeek, setPriceWeek] = useState('110000')
  const [electricity, setElectricity] = useState(true)
  const [water, setWater] = useState(false)
  const [consent, setConsent] = useState(false)
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    setError('')
    if (!market) return setError('시장을 골라 주세요')
    if (!spot.trim()) return setError('좌판 위치를 입력해 주세요 (예: 건어물 골목 C-07)')
    if (!(Number(size) > 0)) return setError('평수를 확인해 주세요')
    if (!(Number(priceDay) >= 0 && Number(priceWeek) >= 0)) return setError('가격을 확인해 주세요')
    const md = Number(minDays)
    if (!(md >= 1 && md <= 30)) return setError('최소 대여 일수는 1~30일이에요')
    if (kind === 'vacation' && to < from) return setError('복귀일은 휴가 시작일 뒤여야 해요')
    if (!consent) return setError('점포 소유자 동의를 확인해 주세요')
    setBusy(true)
    try {
      const s = await createStall(userId, {
        market,
        kind,
        spot: spot.trim(),
        sizePyeong: Number(size),
        description: description.trim(),
        availableFrom: from,
        availableTo: kind === 'vacation' ? to : null,
        minDays: md,
        priceDay: Number(priceDay),
        priceWeek: Number(priceWeek),
        electricity,
        water,
        ownerConsent: consent,
        photo,
      })
      onDone(s)
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  const numberInput = (value: string, set: (v: string) => void, placeholder: string) => (
    <input inputMode="numeric" value={value} onChange={(e) => set(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={placeholder} className={inputClass} />
  )

  return (
    <BottomSheet title="내 좌판 등록" onClose={onClose}>
      <div className="flex flex-col gap-3.5">
        <Field label="시장">
          <select value={market} onChange={(e) => setMarket(e.target.value)} className={inputClass}>
            <option value="">시장을 골라 주세요</option>
            {MARKETS.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name} ({m.district})
              </option>
            ))}
          </select>
        </Field>

        <div>
          <span className="text-[13px] font-bold text-body">어떻게 빌려주나요?</span>
          <Segmented
            className="mt-1.5"
            value={kind}
            onChange={setKind}
            items={[
              { id: 'vacation', label: '내가 쉬는 동안 (휴가 대여)' },
              { id: 'vacant', label: '비어 있는 자리 (공실)' },
            ]}
          />
        </div>

        <div>
          <span className="text-[13px] font-bold text-body">좌판 사진</span>
          <label className="mt-1.5 flex h-[150px] cursor-pointer items-center justify-center overflow-hidden rounded-[14px] border-2 border-dashed border-line-strong bg-field text-[14px] text-sub">
            {preview ? (
              <img src={preview} alt="올릴 좌판 사진 미리보기" className="h-full w-full object-cover" />
            ) : (
              <span>빈 좌판을 찍어서 올려 주세요 (선택)</span>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null
                setPhoto(f)
                if (preview) URL.revokeObjectURL(preview)
                setPreview(f ? URL.createObjectURL(f) : '')
              }}
            />
          </label>
          <p className="mt-1 text-[12px] text-sub">사진이 있으면 예약이 잘 들어와요. 8MB 이하 사진만 올릴 수 있어요.</p>
        </div>

        <Field label="좌판 위치" hint="골목 이름과 번호를 띄어 써 주세요">
          <input value={spot} onChange={(e) => setSpot(e.target.value)} placeholder="예: 건어물 골목 C-07" className={inputClass} />
        </Field>

        <div className="flex gap-2">
          <Field label="평수">{numberInput(size, setSize, '2')}</Field>
          <Field label="최소 대여 일수">{numberInput(minDays, setMinDays, '1')}</Field>
        </div>

        <div className="flex gap-2">
          <Field label={kind === 'vacation' ? '휴가 시작' : '대여 시작'}>
            <input type="date" value={from} min={today} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
          </Field>
          {kind === 'vacation' && (
            <Field label="복귀">
              <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className={inputClass} />
            </Field>
          )}
        </div>

        <div className="flex gap-2">
          <Field label="하루 대여료 (원)">{numberInput(priceDay, setPriceDay, '20000')}</Field>
          <Field label="주 대여료 (원)">{numberInput(priceWeek, setPriceWeek, '110000')}</Field>
        </div>

        <Field label="한 줄 소개 (선택)">
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={80} placeholder="예: 관광객 많은 남포 쪽 입구" className={inputClass} />
        </Field>

        <div className="flex gap-5 text-[15px] text-body">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={electricity} onChange={(e) => setElectricity(e.target.checked)} className="size-4 accent-[#c2410c]" />
            전기 있음
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={water} onChange={(e) => setWater(e.target.checked)} className="size-4 accent-[#c2410c]" />
            수도 있음
          </label>
        </div>

        <label className="flex items-start gap-2.5 rounded-[14px] bg-brand-soft px-3.5 py-3 text-[13px] leading-relaxed text-body">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 size-4 accent-[#c2410c]" />
          <span>
            <b>[필수] 점포 소유자 동의 확인</b>
            <br />
            제가 이 좌판의 소유자이거나, 소유자에게 단기 사용을 허락받았어요. 다른 사람에게 빌린 자리를 다시 빌려주는 것이 아니에요.
          </span>
        </label>

        {error && <p className="text-center text-[13px] text-brand">{error}</p>}
        <button type="button" disabled={busy} onClick={submit} className={primaryButton}>
          {busy ? '등록하는 중…' : '내 좌판 등록하기'}
        </button>
        <p className="text-center text-[12px] text-sub">등록하면 탐색·지도에 보여요. 상인회 확인은 운영자가 따로 해요.</p>
      </div>
    </BottomSheet>
  )
}
