import { useState } from 'react'
import { friendlyError, requestBooking } from '../lib/db'
import {
  ASSUMPTIONS,
  CATEGORIES,
  formatPeople,
  formatWon,
  GRADE_COLOR,
  GRADE_INK,
  GRADE_LABEL,
  GRADE_CUTS,
  GRADE_TEXT,
  type ProfitEstimate,
  type ProfitSettings,
} from '../lib/profit'
import { addDays, countUseDays, formatMD, formatPrice, MAX_USE_DAYS, parseDate, toYMD } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import type { Session, Stall } from '../types'
import { BottomSheet, Field } from './ui'

// 좌판 카드를 누르면 열리는 상세 시트
// 1) 좌판 정보  2) 내 조건으로 계산한 수익 리포트(등급·예상 순이익·근거)  3) 예약 요청
// 공간 사용 예약: 1~30일. 실제 대여료는 DB가 좌판 가격으로 다시 계산해요.

const DEPOSIT = 100000
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']

function ProfitReport({
  e,
  settings,
  crowdRange,
  onEditSettings,
}: {
  e: ProfitEstimate
  settings: ProfitSettings
  crowdRange: string
  onEditSettings: () => void
}) {
  const n = e.days.length
  // 요일별 하루 유동인구 (선택한 기간에 들어 있는 요일만)
  const byWeekday = new Map<number, number>()
  for (const d of e.days) byWeekday.set(d.weekday, d.passersby)
  const bars = [1, 2, 3, 4, 5, 6, 0].filter((w) => byWeekday.has(w)).map((w) => ({ w, v: byWeekday.get(w)! }))
  const max = Math.max(...bars.map((b) => b.v), 1)
  const material = e.sales * settings.costRate
  const extra = settings.extraPerDay * n

  return (
    <section className="mt-4 rounded-[16px] border border-line p-4">
      <div className="flex items-center gap-3">
        <div
          className="flex size-[64px] shrink-0 items-center justify-center rounded-[14px] px-1 text-center"
          style={{ background: GRADE_COLOR[e.grade], color: GRADE_INK[e.grade] }}
        >
          <span className="text-[15px] leading-[1.2] font-black break-keep">{GRADE_LABEL[e.grade]}</span>
        </div>
        <div className="min-w-0">
          <p className="text-[13px] text-sub">
            {n}일 예상 순이익
          </p>
          <p className={`text-[26px] font-black ${e.net < 0 ? 'text-brand' : 'text-ink'}`}>{formatWon(e.net)}</p>
          <p className="text-[12.5px] text-sub">
            범위 {formatWon(e.netLow)} ~ {formatWon(e.netHigh)} · 수익률 {Math.round(e.roi * 100)}%
          </p>
          <p className="mt-0.5 text-[12.5px] font-bold text-[#1f5a33]">{GRADE_TEXT[e.grade]}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[12px] bg-canvas px-2 py-2.5">
          <p className="text-[11.5px] text-sub">하루 유동인구</p>
          <p className="mt-0.5 text-[15px] font-bold text-ink">{formatPeople(e.avgPassersby)}</p>
        </div>
        <div className="rounded-[12px] bg-canvas px-2 py-2.5">
          <p className="text-[11.5px] text-sub">예상 구매 손님</p>
          <p className="mt-0.5 text-[15px] font-bold text-ink">하루 {e.avgBuyers.toFixed(1)}명</p>
        </div>
        <div className="rounded-[12px] bg-canvas px-2 py-2.5">
          <p className="text-[11.5px] text-sub">본전 손님</p>
          <p className="mt-0.5 text-[15px] font-bold text-ink">하루 {e.breakEvenBuyers}명</p>
        </div>
      </div>

      <p className="mt-4 text-[13px] font-bold text-body">요일별 유동인구</p>
      <div className="mt-2 flex h-[72px] items-end gap-1.5">
        {bars.map((b) => (
          <div key={b.w} className="flex flex-1 flex-col items-center gap-1">
            <div
              className="w-full rounded-t-[4px]"
              style={{ height: `${Math.max((b.v / max) * 52, 3)}px`, background: b.v === max ? '#2f8a4c' : '#d9d5cd' }}
              title={`${WEEKDAY[b.w]} ${formatPeople(b.v)}`}
            />
            <span className="text-[11px] text-sub">{WEEKDAY[b.w]}</span>
          </div>
        ))}
      </div>

      <dl className="mt-4 flex flex-col gap-1.5 rounded-[12px] bg-canvas px-3.5 py-3 text-[13.5px]">
        <div className="flex justify-between">
          <dt className="text-sub">예상 매출</dt>
          <dd className="text-body">{formatWon(e.sales)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-sub">− 대여료 ({e.rentUnit === 'week' ? `${n / 7}주` : `${n}일`})</dt>
          <dd className="text-body">{formatWon(e.rentTotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-sub">− 재료비 (원가율 {Math.round(settings.costRate * 100)}%)</dt>
          <dd className="text-body">{formatWon(material)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-sub">− 기타비용 (하루 {settings.extraPerDay.toLocaleString()}원)</dt>
          <dd className="text-body">{formatWon(extra)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-1.5 font-bold text-ink">
          <dt>= 예상 순이익</dt>
          <dd>{formatWon(e.net)}</dd>
        </div>
      </dl>

      <details className="mt-3 text-[12.5px] leading-relaxed text-sub">
        <summary className="cursor-pointer font-bold text-body">어떻게 계산했나요?</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>
            좌판 반경 {ASSUMPTIONS.radiusM}m의 <b>1분간 유동인구</b>를 요일·시간별로 모아 하루 통행량으로 바꿔요 (평균 체류{' '}
            {ASSUMPTIONS.dwellMin}분 가정).
          </li>
          <li>
            지나가는 사람의 <b>{ASSUMPTIONS.stopRate * 100}%</b>가 멈추고, 그중{' '}
            <b>{CATEGORIES[settings.category].buyRate * 100}%</b>({CATEGORIES[settings.category].label})가 산다고 봐요.
          </li>
          <li>
            매출 = 구매 손님 × 객단가 {settings.price.toLocaleString()}원 → 대여료·재료비·기타비용을 빼서 순이익을 구해요.
          </li>
          <li>
            수익률(순이익 ÷ 투자금)이 {GRADE_CUTS.A * 100}% 이상이면 강력 추천, {GRADE_CUTS.B * 100}% 이상 추천, 0% 이상 조건부
            추천, 손실이면 대안 제시예요.
          </li>
          <li>범위는 멈추는 비율을 절반(보수)~1.5배(낙관)로 바꿔 계산했어요.</li>
        </ol>
        <p className="mt-2">
          데이터: 부산진구 S-서비스 유동인구분석 ({crowdRange}). 멈춤·구매 비율은 가정값이라, 팝업이 끝난 뒤 실제 손님 수로 계속 보정해요.
        </p>
      </details>

      <button type="button" onClick={onEditSettings} className="mt-3 h-[42px] w-full rounded-[12px] border border-line-strong text-[14px] text-ink">
        내 조건 바꿔서 다시 계산
      </button>
    </section>
  )
}

export function BookingSheet({
  stall,
  session,
  settings,
  estimate,
  passersby,
  crowdRange,
  onClose,
  onDone,
  onNeedLogin,
  onEditSettings,
}: {
  stall: Stall
  session: Session
  settings: ProfitSettings
  estimate: ProfitEstimate | null
  passersby: number | null
  crowdRange: string
  onClose: () => void
  onDone: () => void
  onNeedLogin: () => void
  onEditSettings: () => void
}) {
  const [today] = useState(() => toYMD(new Date()))
  const first = stall.availableFrom > today ? stall.availableFrom : today
  const lastAllowed = stall.availableTo ?? toYMD(addDays(parseDate(first), 180))
  // 예약 날짜는 '내 조건'의 기간에서 시작하되, 이 좌판이 비는 기간 안으로 맞춰요
  const clamp = (d: string) => (d < first ? first : d > lastAllowed ? lastAllowed : d)
  const [start, setStart] = useState(() => clamp(settings.start))
  const [end, setEnd] = useState(() => clamp(settings.end))
  const [brand, setBrand] = useState('')
  const [summary, setSummary] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const days = start && end ? countUseDays(start, end) : 0
  const byWeek = days > 0 && days % 7 === 0
  const fee = byWeek ? (days / 7) * stall.priceWeek : days * stall.priceDay
  const coversPeriod = settings.start >= stall.availableFrom && (!stall.availableTo || settings.end <= stall.availableTo)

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

  const period =
    stall.kind === 'vacant' || !stall.availableTo
      ? `${formatMD(parseDate(stall.availableFrom))}부터 상시 대여 · 최소 ${stall.minDays}일`
      : `${formatMD(parseDate(stall.availableFrom))} ~ ${formatMD(parseDate(stall.availableTo))} 상인 휴가 기간`

  return (
    <BottomSheet title={stall.market} onClose={onClose}>
      {/* 1. 좌판 정보 */}
      <div className="rounded-[14px] bg-canvas p-3.5">
        <p className="text-[13px] text-sub">
          {stall.district} · {stall.kind === 'vacation' ? '휴가 대여' : '공실'}
        </p>
        <p className="mt-0.5 text-[16px] font-bold text-ink">
          {stall.spot} · 약 {stall.sizePyeong}평
        </p>
        {stall.description && <p className="mt-1 text-[13.5px] text-body">{stall.description}</p>}
        <p className="mt-1.5 text-[13px] text-sub">{period}</p>
        <p className="mt-0.5 text-[13px] text-sub">
          하루 {formatPrice(stall.priceDay)} · 주 {formatPrice(stall.priceWeek)} · 전기 {stall.electricity ? 'O' : 'X'} · 수도{' '}
          {stall.water ? 'O' : 'X'}
        </p>
        {stall.isSample && <p className="mt-1 text-[12px] text-brand">시연용 예시 좌판이라 상인이 수락하지 않아요</p>}
      </div>

      {/* 2. 수익 리포트 */}
      {estimate ? (
        <>
          <ProfitReport e={estimate} settings={settings} crowdRange={crowdRange} onEditSettings={onEditSettings} />
          {!coversPeriod && (
            <p className="mt-2 text-[12.5px] text-brand">
              내 조건의 기간 중 일부는 이 좌판이 비지 않아요. 아래에서 예약 가능한 날짜로 맞췄어요.
            </p>
          )}
        </>
      ) : (
        <div className="mt-4 rounded-[16px] border border-line p-4 text-[13.5px] leading-relaxed text-sub">
          <p className="font-bold text-ink">추천 등급 준비 중</p>
          {passersby == null
            ? '이 지역은 아직 유동인구 데이터가 없어서 예상 수익과 추천 등급을 계산하지 않았어요. 지금은 부산진구(부전·서면시장)부터 제공해요.'
            : '내 조건의 기간이 1~30일이 아니에요. 내 조건을 다시 정해 주세요.'}
        </div>
      )}

      {/* 3. 예약 요청 */}
      <h3 className="mt-6 text-[16px] font-bold text-ink">예약 요청</h3>
      <div className="mt-2 flex gap-2">
        <Field label="사용 시작일">
          <input type="date" value={start} min={first} max={lastAllowed} onChange={(e) => setStart(e.target.value)} className={inputClass} />
        </Field>
        <Field label="마지막 날">
          <input type="date" value={end} min={start} max={lastAllowed} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <p className="mt-1.5 text-[12px] text-sub">한 번에 1~{MAX_USE_DAYS}일 (공간 사용 예약). 7일 단위면 주 가격으로 계산돼요.</p>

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
          <dd className="text-body">{days < 1 ? '-' : formatPrice(fee)}</dd>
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
