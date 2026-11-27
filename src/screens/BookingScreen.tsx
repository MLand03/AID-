import { useState } from 'react'
import { EmptyCard, ScreenHeader, Segmented } from '../components/ui'
import { useNotice } from '../lib/useNotice'
import { InsightReportSheet } from '../components/InsightReportSheet'
import { cancelBooking, friendlyError } from '../lib/db'
import { SOON } from '../lib/rules'
import { daysBetween, formatMD, formatMDW, formatPrice, formatUnits, parseDate, startOfToday, unitLabel } from '../lib/rules'
import type { Booking } from '../types'

// 예약 탭 (팝업 호스트가 보는 화면)
// 예정: 아직 시작 전 / 진행 중: 사용 기간 안 / 지난: 사용 기간이 끝남

type Phase = 'upcoming' | 'ongoing' | 'past'

function phaseOf(b: Booking, today: Date): Phase {
  if (b.status === 'rejected' || b.status === 'cancelled') return 'past'
  if (today < parseDate(b.start)) return 'upcoming'
  if (today > parseDate(b.end)) return 'past'
  return 'ongoing'
}

function badgeText(b: Booking, phase: Phase, today: Date) {
  if (b.status === 'rejected') return '상인이 거절했어요'
  if (b.status === 'cancelled') return '요청을 취소했어요'
  if (b.status === 'requested') return `상인 확인 중 · 입점 D-${Math.max(daysBetween(today, parseDate(b.start)), 0)}`
  if (phase === 'upcoming') return `입점 D-${daysBetween(today, parseDate(b.start))}`
  if (phase === 'ongoing') return `이용 중 · ${daysBetween(today, parseDate(b.end))}일 남음`
  return '이용 완료'
}

const KIND_LABEL = { vacation: '휴가 대여', vacant: '공실' } as const

function Timeline({ steps }: { steps: Booking['steps'] }) {
  const current = steps.findIndex((s) => !s.done)
  return (
    <ol className="mt-4">
      {steps.map((s, i) => {
        const done = s.done
        const isCurrent = i === current
        const last = i === steps.length - 1
        const today = startOfToday()
        const future = s.date && !done && parseDate(s.date) > today && !isCurrent
        return (
          <li key={s.label} className="relative flex items-center gap-3.5 py-[9px]">
            {!last && (
              <span
                className={`absolute top-[calc(50%+9px)] left-[8.5px] h-[calc(100%-18px)] w-[2px] translate-y-0 ${
                  done ? 'bg-ok' : 'bg-line-strong'
                }`}
                aria-hidden="true"
              />
            )}
            {done ? (
              <span className="relative z-10 flex size-[19px] shrink-0 items-center justify-center rounded-full bg-ok text-white">
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="m2.5 6.2 2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            ) : (
              <span
                className={`relative z-10 size-[19px] shrink-0 rounded-full border-2 bg-white ${
                  isCurrent ? 'border-brand' : 'border-line-strong'
                }`}
              />
            )}
            <span className={`flex-1 text-[15px] ${isCurrent ? 'font-bold text-ink' : 'text-body'}`}>{s.label}</span>
            {s.date && (
              <span className="text-[13.5px] text-sub">
                {formatMD(parseDate(s.date))}
                {future && last ? ' 예정' : ''}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function BookingCard({
  b,
  phase,
  onSoon,
  onChanged,
  onReport,
}: {
  b: Booking
  phase: Phase
  onSoon: (t: string) => void
  onChanged: () => void
  onReport: () => void
}) {
  const ended = b.status === 'rejected' || b.status === 'cancelled'
  const today = startOfToday()
  const fee = b.unitPrice * b.units
  return (
    <article className="rounded-[20px] border border-line bg-white p-4">
      <div className="flex items-center justify-between">
        <span
          className={`rounded-[8px] px-2.5 py-1 text-[13.5px] font-bold ${
            phase === 'past' || ended ? 'bg-field text-sub' : 'bg-brand-soft text-brand'
          }`}
        >
          {badgeText(b, phase, today)}
        </span>
        <span className="text-[13px] text-sub">예약번호 {b.code}</span>
      </div>

      <div className="mt-4 flex gap-3.5">
        <div className="size-[76px] shrink-0 rounded-[14px]" style={{ background: b.thumbColor }} />
        <div className="min-w-0 pt-0.5">
          <h3 className="text-[17px] leading-tight font-bold text-ink">
            {b.market} {b.spotCode}
          </h3>
          <p className="mt-1.5 text-[13.5px] text-sub">
            {b.area} · 약 {b.sizePyeong}평 · {KIND_LABEL[b.kind]}
          </p>
          <p className="mt-1 text-[14px] text-body">
            {formatMDW(b.start)} ~ {formatMDW(b.end)} · {formatUnits(b.unit, b.units)}
          </p>
        </div>
      </div>

      <dl className="mt-3.5 flex flex-col gap-2 rounded-[14px] bg-canvas px-3.5 py-3.5 text-[14px]">
        <div className="flex justify-between">
          <dt className="text-sub">
            대여료 ({unitLabel[b.unit]} {formatPrice(b.unitPrice)} × {b.units})
          </dt>
          <dd className="text-body">{formatPrice(fee)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-sub">보증금 (이용 후 반환)</dt>
          <dd className="text-body">{formatPrice(b.deposit)}</dd>
        </div>
        <div className="flex justify-between font-bold text-ink">
          <dt>{b.paid ? '결제 완료' : '결제 예정'}</dt>
          <dd>{formatPrice(fee + b.deposit)}</dd>
        </div>
      </dl>

      {!ended && <Timeline steps={b.steps} />}

      <div className={`mt-4 flex gap-2 ${ended ? 'hidden' : ''}`}>
        {b.status === 'requested' ? (
          <button
            type="button"
            onClick={async () => {
              if (!window.confirm('이 예약 요청을 취소할까요?')) return
              try {
                await cancelBooking(b.id)
                onSoon('예약 요청을 취소했어요')
                onChanged()
              } catch (e) {
                onSoon(friendlyError(e))
              }
            }}
            className="h-[46px] flex-1 rounded-[12px] border border-line-strong bg-white text-[15px] text-ink"
          >
            요청 취소
          </button>
        ) : phase === 'past' ? (
          <button
            type="button"
            onClick={onReport}
            className="h-[46px] flex-1 rounded-[12px] border border-brand bg-brand-soft text-[15px] font-bold text-brand"
          >
            장사 리포트
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSoon('상인 문의는 ' + SOON)}
            className="h-[46px] flex-1 rounded-[12px] border border-line-strong bg-white text-[15px] text-ink"
          >
            상인에게 문의
          </button>
        )}
        <button
          type="button"
          onClick={() => onSoon('입점 안내는 ' + SOON)}
          className="h-[46px] flex-1 rounded-[12px] bg-brand text-[15px] font-bold text-white"
        >
          {phase === 'past' ? '후기 쓰기' : '입점 안내 보기'}
        </button>
      </div>
    </article>
  )
}

export function BookingScreen({
  bookings,
  loggedIn,
  onChanged,
}: {
  bookings: Booking[]
  loggedIn: boolean
  onChanged: () => void
}) {
  const [tab, setTab] = useState<Phase>('upcoming')
  const [notice, showNotice] = useNotice()
  const [report, setReport] = useState(false)
  const today = startOfToday()
  const grouped: Record<Phase, Booking[]> = { upcoming: [], ongoing: [], past: [] }
  for (const b of bookings) grouped[phaseOf(b, today)].push(b)
  const list = grouped[tab]

  const empty: Record<Phase, string> = {
    upcoming: '예정된 예약이 없어요',
    ongoing: '지금 이용 중인 좌판이 없어요',
    past: '지난 예약이 없어요',
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ScreenHeader title="예약" right="호스트 모드">
        <Segmented
          className="mt-4 mb-3"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'upcoming', label: `예정 ${grouped.upcoming.length}` },
            { id: 'ongoing', label: `진행 중 ${grouped.ongoing.length}` },
            { id: 'past', label: `지난 ${grouped.past.length}` },
          ]}
        />
      </ScreenHeader>

      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-4 pb-6">
        {list.length === 0 ? (
          <EmptyCard
            title={loggedIn ? empty[tab] : '로그인하면 내 예약이 보여요'}
            body={loggedIn ? '탐색에서 좌판 카드를 눌러 날짜를 예약해 보세요.' : 'MY 탭에서 로그인하거나 회원가입해 주세요.'}
          >
            {tab === 'past' && (
              <button type="button" onClick={() => setReport(true)} className="mt-4 text-[14px] font-bold text-brand underline underline-offset-4">
                장사 리포트 예시 보기
              </button>
            )}
          </EmptyCard>
        ) : (
          <ul className="flex flex-col gap-3">
            {list.map((b) => (
              <li key={b.id}>
                <BookingCard b={b} phase={tab} onSoon={showNotice} onChanged={onChanged} onReport={() => setReport(true)} />
              </li>
            ))}
          </ul>
        )}
      </main>
      {report && <InsightReportSheet onClose={() => setReport(false)} />}
      {notice}
    </div>
  )
}
