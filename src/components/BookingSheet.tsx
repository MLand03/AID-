import { useState } from 'react'
import { friendlyError, requestBooking } from '../lib/db'
import { stallPhoto } from '../lib/photos'
import {
  adviceFor,
  ASSUMPTIONS,
  CATEGORIES,
  formatPeople,
  formatWon,
  GRADE_CUTS,
  GRADE_LABEL,
  GRADE_RED,
  type ProfitEstimate,
  type ProfitSettings,
} from '../lib/profit'
import { addDays, countUseDays, formatMD, formatPrice, MAX_USE_DAYS, parseDate, toYMD } from '../lib/rules'
import { inputClass, primaryButton } from '../lib/styles'
import type { Session, Stall } from '../types'
import { BottomSheet, Field } from './ui'

// 좌판 카드를 누르면 열리는 상세 시트
// ① 좌판 사진 + 번호 매긴 정보(4번은 입점자에게 주는 조언, 빨간 글씨)
// ② 예상 순수익 (MVP 핵심: 이 좌판에서 얼마를 벌 수 있는지)
// ③ 예약 요청 (브랜드 이름·판매 상품은 '내 상품 정보'에서 자동으로 들어가요)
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
  // 요일별 시장 방문객 (홍성군 시장별 방문객 2019년 요일 평균, 엑셀 값 그대로) - 월~일 순서
  const bars = [1, 2, 3, 4, 5, 6, 0].map((w) => ({ w, v: e.marketVisitors[w] }))
  const max = Math.max(...bars.map((b) => b.v), 1)
  const material = e.sales * settings.costRate
  const extra = settings.extraPerDay * n

  return (
    <section className="mt-4 rounded-[16px] border border-line p-4">
      {/* 핵심: 얼마를 벌 수 있나 */}
      <p className="text-[14px] font-bold text-sub">{n}일 예상 순수익</p>
      <p className={`mt-1 text-[38px] leading-none font-black tracking-tight ${e.net < 0 ? 'text-brand' : 'text-ink'}`}>
        {formatWon(e.net)}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-[12px] bg-canvas px-2 py-2.5">
          <p className="text-[11.5px] text-sub">좌판 앞 하루 인원</p>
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

      <p className="mt-4 text-[13px] font-bold text-body">요일별 시장 방문객 (2019년 평균)</p>
      <div className="mt-2 flex h-[92px] items-end gap-1.5">
        {bars.map((b) => (
          <div key={b.w} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-sub">{(b.v / 1000).toFixed(1)}천</span>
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
          <dt>= 예상 순수익</dt>
          <dd>{formatWon(e.net)}</dd>
        </div>
      </dl>

      <details className="mt-3 text-[12.5px] leading-relaxed text-sub">
        <summary className="cursor-pointer font-bold text-body">어떻게 계산했나요?</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>
            이 시장의 <b>요일별 평균 방문객</b>(2019년 365일)에 좌판 위치 계수 <b>{e.location}</b>
            (입구·코너 {ASSUMPTIONS.location.entrance} / 일반 {ASSUMPTIONS.location.normal} / 안쪽 {ASSUMPTIONS.location.inner})를
            곱해 좌판 앞을 지나가는 사람을 구해요.
          </li>
          <li>
            지나가는 사람의 <b>{ASSUMPTIONS.stopRate * 100}%</b>가 멈추고, 그중{' '}
            <b>{CATEGORIES[settings.category].buyRate * 100}%</b>({CATEGORIES[settings.category].label})가 산다고 봐요.
          </li>
          <li>
            매출 = 구매 손님 × 상품 가격 {settings.price.toLocaleString()}원 → 대여료·재료비·기타비용을 빼서 순수익을 구해요.
          </li>
          <li>
            수익률(순수익 ÷ 투자금)이 {GRADE_CUTS.A * 100}% 이상이면 강력 추천, {GRADE_CUTS.B * 100}% 이상 추천, 0% 이상 조건부
            추천, 손실이면 대안 제시예요.
          </li>
          <li>
            멈추는 비율을 절반~1.5배로 바꾸면 {formatWon(e.netLow)} ~ {formatWon(e.netHigh)} 사이예요.
          </li>
        </ol>
        <p className="mt-2">
          데이터: {crowdRange}. 멈춤·구매 비율은 가정값이라, 팝업이 끝난 뒤 실제 손님 수로 계속 보정해요.
        </p>
      </details>

      <button type="button" onClick={onEditSettings} className="mt-3 h-[42px] w-full rounded-[12px] border border-line-strong text-[14px] text-ink">
        내 상품 정보 바꿔서 다시 계산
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
  // 예약 날짜는 '내 상품 정보'의 운영 기간에서 시작하되, 이 좌판이 비는 기간 안으로 맞춰요
  const clamp = (d: string) => (d < first ? first : d > lastAllowed ? lastAllowed : d)
  const [start, setStart] = useState(() => clamp(settings.start))
  const [end, setEnd] = useState(() => clamp(settings.end))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const days = start && end ? countUseDays(start, end) : 0
  const byWeek = days > 0 && days % 7 === 0
  const fee = byWeek ? (days / 7) * stall.priceWeek : days * stall.priceDay
  const advice = adviceFor(stall, estimate, settings)
  const grade = estimate?.grade

  let problem = ''
  if (days < 1) problem = '마지막 날은 시작일과 같거나 뒤여야 해요'
  else if (days > MAX_USE_DAYS) problem = `한 번에 최대 ${MAX_USE_DAYS}일까지 예약할 수 있어요`
  else if (days < stall.minDays) problem = `이 좌판은 최소 ${stall.minDays}일부터 예약할 수 있어요`
  else if (start < stall.availableFrom || end > lastAllowed) problem = '대여 가능한 기간 안에서 골라 주세요'

  async function submit() {
    setError('')
    if (session.type === 'guest') return onNeedLogin()
    if (problem) return setError(problem)
    if (!settings.brandName.trim()) return setError('MY > 내 상품 정보에서 브랜드 이름을 먼저 입력해 주세요')
    setBusy(true)
    try {
      await requestBooking({
        stallId: stall.id,
        brandName: settings.brandName.trim(),
        brandSummary: settings.summary.trim(),
        start,
        end,
      })
      onDone()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  const period =
    stall.kind === 'vacant' || !stall.availableTo
      ? `${formatMD(parseDate(stall.availableFrom))}부터 상시 대여 (최소 ${stall.minDays}일)`
      : `${formatMD(parseDate(stall.availableFrom))} ~ ${formatMD(parseDate(stall.availableTo))} 상인 휴가 기간`

  return (
    <BottomSheet title="좌판 상세" onClose={onClose}>
      {/* ① 좌판 사진 + 정보 */}
      <img src={stallPhoto(stall)} alt={`${stall.market} ${stall.spot} 좌판 사진`} className="h-[180px] w-full rounded-[16px] bg-field object-cover" />
      <h2 className="mt-3 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[21px] font-black text-ink">{stall.market}</span>
        {grade && (
          <span className="text-[15px] font-extrabold" style={{ color: GRADE_RED[grade] }}>
            {GRADE_LABEL[grade]}
          </span>
        )}
      </h2>
      {stall.description && <p className="mt-0.5 text-[13.5px] text-sub">{stall.description}</p>}

      <ol className="mt-3 flex flex-col gap-1.5 text-[14px] text-body">
        <li className="flex gap-2">
          <span className="w-4 shrink-0 font-bold text-sub">1.</span>
          <span>
            {stall.district} · {stall.spot}
          </span>
        </li>
        <li className="flex gap-2">
          <span className="w-4 shrink-0 font-bold text-sub">2.</span>
          <span>약 {stall.sizePyeong}평 · {stall.kind === 'vacation' ? '휴가 대여' : '공실'}</span>
        </li>
        <li className="flex gap-2">
          <span className="w-4 shrink-0 font-bold text-sub">3.</span>
          <span>
            전기 {stall.electricity ? 'O' : 'X'} · 수도 {stall.water ? 'O' : 'X'}
          </span>
        </li>
        <li className="flex gap-2">
          <span className="w-4 shrink-0 font-bold text-sub">4.</span>
          {advice.length > 0 ? (
            <span className="flex flex-col gap-0.5 font-bold text-[#c62828]">
              {advice.map((a) => (
                <span key={a}>{a}</span>
              ))}
            </span>
          ) : (
            <span className="text-sub">특별히 보완할 점이 없어요.</span>
          )}
        </li>
        <li className="flex gap-2">
          <span className="w-4 shrink-0 font-bold text-sub">5.</span>
          <span>
            {period} · 하루 {formatPrice(stall.priceDay)} / 주 {formatPrice(stall.priceWeek)}
          </span>
        </li>
      </ol>
      {stall.isSample && <p className="mt-2 text-[12px] text-sub">※ 시연용 예시 좌판이라 상인이 수락하지 않아요. 사진도 예시 그림이에요.</p>}

      {/* ② 예상 순수익 */}
      {estimate ? (
        <ProfitReport e={estimate} settings={settings} crowdRange={crowdRange} onEditSettings={onEditSettings} />
      ) : (
        <div className="mt-4 rounded-[16px] border border-line p-4 text-[13.5px] leading-relaxed text-sub">
          <p className="font-bold text-ink">예상 순수익 준비 중</p>
          {passersby == null
            ? '이 시장은 아직 방문객 데이터가 없어서 예상 순수익과 추천 등급을 계산하지 않았어요. 지금은 홍성군 8개 시장부터 제공해요.'
            : '내 상품 정보의 운영 기간이 1~30일이 아니에요. 다시 정해 주세요.'}
        </div>
      )}

      {/* ③ 예약 요청 */}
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

      <div className="mt-3 flex items-start justify-between gap-3 rounded-[14px] border border-line px-3.5 py-3">
        <div className="min-w-0 text-[13.5px]">
          <p className="text-[12px] text-sub">상인에게 보낼 내 상품 정보</p>
          <p className="mt-0.5 font-bold text-ink">{settings.brandName || '브랜드 이름 없음'}</p>
          {settings.summary && <p className="text-body">{settings.summary}</p>}
        </div>
        <button type="button" onClick={onEditSettings} className="h-[32px] shrink-0 rounded-[10px] border border-line-strong px-3 text-[13px] text-ink">
          수정
        </button>
      </div>

      <dl className="mt-3 flex flex-col gap-2 rounded-[14px] bg-canvas px-3.5 py-3.5 text-[14px]">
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
