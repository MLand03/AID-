import { useState, type ReactNode } from 'react'
import { EmptyCard, ScreenHeader } from '../components/ui'
import { useNotice } from '../lib/useNotice'
import { formatMDW, formatMD, formatPrice, formatUnits, MAX_USE_DAYS, parseDate, countUseDays } from '../lib/rules'
import { StallRegisterSheet } from '../components/StallRegisterSheet'
import { stallPhoto } from '../lib/photos'
import { decideRequest, friendlyError, updateMyStall } from '../lib/db'
import type { MyStall, RentalRequest, Session } from '../types'

// 내 좌판 탭 (시장 상인이 보는 화면)
// 상인이 쉬는 기간에 자기 좌판을 팝업에 빌려주는 '휴가 대여'를 켜고, 들어온 요청을 수락·거절해요.
// 공간 사용 예약 원칙: 한 번에 빌려줄 수 있는 기간은 최대 30일이에요.

const CHECKLIST = ['남은 물건 정리·보관 신청', '좌판 현재 상태 사진 등록', '전기·수도 사용 안내 작성']

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[34px] w-[58px] shrink-0 rounded-full transition-colors ${on ? 'bg-brand' : 'bg-line-strong'}`}
    >
      <span
        className={`absolute top-[3px] size-[28px] rounded-full bg-white shadow transition-[left] ${
          on ? 'left-[27px]' : 'left-[3px]'
        }`}
      />
    </button>
  )
}

function InfoBox({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col rounded-[14px] border border-line-strong bg-white px-3 py-2.5">
      <span className="text-[12.5px] text-sub">{label}</span>
      <span className="mt-0.5 text-[16.5px] font-bold text-ink">{children}</span>
    </label>
  )
}

function DateBox({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  // 디자인처럼 '12.8 (월)'로 보여 주고, 누르면 날짜 선택기가 열려요.
  return (
    <InfoBox label={label}>
      <span className="relative block">
        {formatMDW(value)}
        <input
          type="date"
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 opacity-0"
          aria-label={label}
        />
      </span>
    </InfoBox>
  )
}

function RequestCard({
  r,
  state,
  onDecide,
}: {
  r: RentalRequest
  state: RentalRequest['status']
  onDecide: (s: 'accepted' | 'rejected') => void
}) {
  return (
    <article className="rounded-[18px] border border-line bg-white p-3.5">
      <h3 className="text-[16.5px] font-bold text-ink">{r.brand}</h3>
      <p className="mt-1 text-[13.5px] text-sub">{r.summary}</p>
      <p className="mt-1 text-[14px] text-body">
        {formatMD(parseDate(r.start))} ~ {formatMD(parseDate(r.end))} · {formatUnits(r.unit, r.units)} {formatPrice(r.total)}
      </p>
      {state === 'requested' ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => onDecide('rejected')}
            className="h-[46px] flex-1 rounded-[12px] border border-line-strong bg-white text-[15px] text-ink"
          >
            거절
          </button>
          <button
            type="button"
            onClick={() => onDecide('accepted')}
            className="h-[46px] flex-1 rounded-[12px] bg-brand text-[15px] font-bold text-white"
          >
            수락
          </button>
        </div>
      ) : (
        <p className={`mt-3 text-[14px] font-bold ${state === 'accepted' ? 'text-ok' : 'text-sub'}`}>
          {state === 'accepted' ? '수락했어요 · 예약이 확정됐어요' : state === 'rejected' ? '거절했어요' : '호스트가 취소했어요'}
        </p>
      )}
    </article>
  )
}

export function MyStallScreen({
  session,
  stall,
  requests,
  onChanged,
  onNeedLogin,
}: {
  session: Session
  stall: MyStall | null
  requests: RentalRequest[]
  onChanged: () => void
  onNeedLogin: () => void
}) {
  const [notice, showNotice] = useNotice()
  // 바꾸면 바로 화면에 보이고, 뒤에서 서버(Supabase)에 저장해요
  const [on, setOn] = useState(stall?.vacation.on ?? false)
  const [start, setStart] = useState(stall?.vacation.start ?? '')
  const [end, setEnd] = useState(stall?.vacation.end ?? '')
  const [checked, setChecked] = useState<Set<number>>(new Set(stall?.prepDone ?? []))
  const [registering, setRegistering] = useState(false)

  const header = <ScreenHeader title="내 좌판" right="상인 모드" />

  async function save(patch: Parameters<typeof updateMyStall>[1]) {
    if (!stall) return
    try {
      await updateMyStall(stall.id, patch)
    } catch (e) {
      showNotice(friendlyError(e))
    }
  }

  if (session.type === 'guest') {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {header}
        <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-4 pb-6">
          <EmptyCard title="로그인하면 내 좌판을 올릴 수 있어요" body="시장 상인이라면 쉬는 기간에 내 자리를 팝업에 빌려줄 수 있어요.">
            <button type="button" onClick={onNeedLogin} className="mt-5 h-[46px] rounded-[12px] bg-brand px-6 text-[15px] font-bold text-white">
              로그인하러 가기
            </button>
          </EmptyCard>
        </main>
      </div>
    )
  }

  if (!stall) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {header}
        <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-4 pb-6">
          <EmptyCard title="등록된 좌판이 없어요" body="시장 상인이라면 내 좌판을 등록하고, 쉬는 기간에 팝업에 빌려줄 수 있어요.">
            <button
              type="button"
              onClick={() => setRegistering(true)}
              className="mt-5 h-[46px] rounded-[12px] bg-brand px-6 text-[15px] font-bold text-white"
            >
              내 좌판 등록하기
            </button>
          </EmptyCard>
        </main>
        {registering && (
          <StallRegisterSheet
            userId={session.userId}
            onClose={() => setRegistering(false)}
            onDone={() => {
              setRegistering(false)
              showNotice('내 좌판을 등록했어요')
              onChanged()
            }}
          />
        )}
        {notice}
      </div>
    )
  }

  const days = start && end ? countUseDays(start, end) : 0
  const tooLong = days > MAX_USE_DAYS
  const invalid = days < 1
  const weeks = Math.floor(days / 7)
  const restDays = days % 7
  const income = days * Math.round(stall.priceMonth / 30) // 하루 = 월 ÷ 30
  const periodLabel = restDays === 0 ? `${weeks}주` : weeks > 0 ? `${weeks}주 ${restDays}일` : `${restDays}일`

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {header}
      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-4 pb-6">
        <section className="rounded-[20px] border border-line bg-white p-4">
          <div className="flex gap-3.5">
            <img src={stallPhoto(stall)} alt={`${stall.market} 내 좌판 사진`} className="size-[64px] shrink-0 rounded-[14px] bg-field object-cover" />
            <div className="min-w-0">
              <h2 className="text-[17px] font-bold text-ink">
                {stall.market} {stall.spotCode}
              </h2>
              <p className="mt-1 text-[13.5px] text-sub">
                {stall.area} · 약 {stall.sizePyeong}평 · 전기 {stall.electricity ? 'O' : 'X'}
              </p>
              <p className="mt-0.5 text-[13.5px] text-sub">{stall.verified ? '상인회 확인 완료' : '상인회 확인 대기 중'}</p>
            </div>
          </div>

          {stall.kind === 'vacant' ? (
            <>
              {/* 공실: 상인이 쉬는 기간이 아니라 상시로 비어 있는 자리라서 휴가 모드·기간이 없어요 */}
              <div className="mt-4 rounded-[14px] bg-brand-soft px-3.5 py-3.5">
                <p className="text-[16px] font-bold text-ink">공실 대여 중</p>
                <p className="mt-0.5 text-[13px] tracking-tight text-body">
                  {formatMDW(stall.vacation.start)}부터 상시 대여 · 최소 {stall.minDays}일 · 한 번에 최대 {MAX_USE_DAYS}일
                </p>
              </div>
              <div className="mt-3 flex gap-2">
                <InfoBox label="월 대여료">{formatPrice(stall.priceMonth)}</InfoBox>
                <InfoBox label="하루 (÷30)">{Math.round(stall.priceMonth / 30).toLocaleString()}원</InfoBox>
              </div>
            </>
          ) : (
            <>
            <div className="mt-4 flex items-center gap-3 rounded-[14px] bg-brand-soft px-3.5 py-3.5">
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-bold text-ink">휴가 대여 모드</p>
                <p className="mt-0.5 text-[13px] tracking-tight text-body">
                  {invalid ? '휴가 기간을 정해 주세요' : `${formatMD(parseDate(start))} ~ ${formatMD(parseDate(end))} 동안 내 자리를 팝업에 빌려줘요`}
                </p>
              </div>
              <Toggle
                on={on}
                onChange={(v) => {
                  setOn(v)
                  save({ vacationOn: v })
                  showNotice(v ? '휴가 대여 모드를 켰어요. 탐색에 내 좌판이 보여요' : '휴가 대여 모드를 껐어요')
                }}
                label="휴가 대여 모드"
              />
            </div>

            <div className="mt-3 flex gap-2">
              <DateBox
                label="휴가 시작"
                value={start}
                onChange={(v) => {
                  setStart(v)
                  if (!end || v <= end) save({ start: v })
                }}
              />
              <DateBox
                label="복귀"
                value={end}
                onChange={(v) => {
                  setEnd(v)
                  if (!start || v >= start) save({ end: v })
                }}
              />
              <InfoBox label="월 대여료">{formatPrice(stall.priceMonth)}</InfoBox>
            </div>

            {tooLong && (
              <p className="mt-2 text-[13px] text-brand">
                한 번에 최대 {MAX_USE_DAYS}일까지 빌려줄 수 있어요. 기간을 나눠서 올려 주세요.
              </p>
            )}

            <div className="mt-3 flex items-center justify-between rounded-[14px] bg-night px-4 py-4 text-white">
              <div>
                <p className="text-[13.5px] text-white/80">
                  {invalid ? '휴가 기간을 정하면 예상 수입이 보여요' : `${periodLabel} 모두 대여되면 예상 수입`}
                </p>
                <p className="mt-1 text-[24px] font-black">{invalid || tooLong ? '-' : formatPrice(income)}</p>
              </div>
              <p className="text-right text-[13.5px] leading-snug text-white/85">
                자릿세 빼고도
                <br />
                휴가비가 남아요
              </p>
            </div>

            <h3 className="mt-5 text-[15px] font-bold text-ink">휴가 전 준비</h3>
            <ul className="mt-1">
              {CHECKLIST.map((item, i) => {
                const done = checked.has(i)
                return (
                  <li key={item}>
                    <label className="flex cursor-pointer items-center gap-3 py-3">
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => {
                          const next = new Set(checked)
                          if (next.has(i)) next.delete(i)
                          else next.add(i)
                          setChecked(next)
                          save({ prepDone: [...next].sort() })
                        }}
                        className="peer sr-only"
                      />
                      <span
                        className={`flex size-[22px] items-center justify-center rounded-[6px] border-2 peer-focus-visible:outline-2 ${
                          done ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white'
                        }`}
                        aria-hidden="true"
                      >
                        {done && (
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path d="m2.5 6.2 2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <span className="text-[15px] text-body">{item}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
            </>
          )}
        </section>

        <div className="mt-6 mb-3 flex items-center justify-between px-0.5">
          <h2 className="text-[18px] font-bold text-ink">
            들어온 대여 요청 {requests.filter((r) => r.status === 'requested').length}
          </h2>
          <span className="text-[13px] text-sub">{stall.kind === 'vacant' ? '날짜순' : '휴가 기간 기준'}</span>
        </div>
        {requests.length === 0 ? (
          <EmptyCard title="아직 들어온 요청이 없어요" body={stall.kind === 'vacant' ? '탐색에 내 좌판이 보이고 있어요. 요청이 오면 여기에 나와요.' : '휴가 대여 모드를 켜 두면 팝업 호스트의 요청이 여기로 와요.'} />
        ) : (
          <ul className="flex flex-col gap-3">
            {requests.map((r) => (
              <li key={r.id}>
                <RequestCard
                  r={r}
                  state={r.status}
                  onDecide={async (s) => {
                    try {
                      await decideRequest(r.id, s)
                      showNotice(s === 'accepted' ? '수락했어요. 예약이 확정됐어요' : '거절했어요')
                      onChanged()
                    } catch (e) {
                      showNotice(friendlyError(e))
                    }
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
      {notice}
    </div>
  )
}
