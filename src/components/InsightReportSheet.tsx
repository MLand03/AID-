import type { ReactNode } from 'react'
import type { InsightResult } from '../lib/analytics'
import { DEMO_RESULT } from '../lib/analytics/demoResult'
import { BottomSheet } from './ui'

// 장사 분석 리포트 시트 (예약이 끝난 뒤 팝업 호스트가 보는 화면)
// 화면에는 결과 문장·숫자만 보이고 수식·계수는 src/lib/analytics 안에만 있어요.
// result 가 없으면 시연용 결과(가상 데이터로 미리 계산)를 보여 줘요.

const won = (v: number) => {
  const r = Math.round(v / 1000) * 1000
  return Math.abs(r) >= 10000 ? `${(r / 10000).toFixed(1).replace(/\.0$/, '')}만 원` : `${r.toLocaleString('ko-KR')}원`
}
const pct = (v: number) => `${Math.round(v * 100)}%`
const signed = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(Math.round(v * 100))}%`
const CONF = { high: '높음', medium: '보통', low: '참고용' } as const
const SEASON_TAG = {
  peak: { text: '성수기', cls: 'bg-brand-soft text-brand' },
  normal: { text: '평소', cls: 'bg-field text-sub' },
  off: { text: '비수기', cls: 'bg-[#e8f1f7] text-[#0f6e8c]' },
} as const

export function InsightReportSheet({
  result = DEMO_RESULT.report,
  title = '장사 분석 리포트',
  onClose,
}: {
  result?: InsightResult
  title?: string
  onClose: () => void
}) {
  const demo = result === DEMO_RESULT.report
  const s = result.summary
  const se = result.season
  const strengths = result.insights.filter((i) => i.kind === 'strength').slice(0, 3)
  const improves = result.insights.filter((i) => i.kind === 'improve').slice(0, 3)
  const moverOf = (id: string) => result.movers.find((m) => m.destinationMarketId === id)

  return (
    <BottomSheet title={title} onClose={onClose}>
      <div className="flex flex-col gap-3.5 pb-2">
        {demo && <p className="rounded-[12px] bg-field px-3 py-2 text-[12.5px] text-sub">시연용 예시: 말랑제과(디저트) · 부전시장 11월 16~22일 기록</p>}

        <section className="grid grid-cols-3 gap-2 text-center">
          <Stat label="하루 매출" value={won(s.revenuePerDay)} />
          <Stat label="하루 이익" value={won(s.profitPerDay)} />
          <Stat label="자리 궁합" value={`${Math.round(result.fit.total * 100)}점`} />
          <Stat label="구매 전환" value={pct(s.conversion)} />
          <Stat label="객단가" value={won(s.atv)} />
          <Stat label="남는 비율" value={pct(s.margin)} />
        </section>

        {se && (
          <Card title="시기 영향">
            <div className="flex flex-wrap items-center gap-1.5 text-[13.5px] text-body">
              <span>기록한 시기</span>
              <Tag {...SEASON_TAG[se.measured.label]} />
              <span className="text-faint">→</span>
              <span>예약할 시기</span>
              <Tag {...SEASON_TAG[se.planned.label]} />
            </div>
            <p className="text-[13.5px] leading-relaxed text-sub">{se.measuredMessage}</p>
            <div className="rounded-[14px] bg-canvas p-3">
              <p className="text-[12px] text-sub">예약 기간 기준 예상</p>
              <p className="text-[18px] font-black text-ink">
                {`하루 ${won(se.plannedRevenuePerDay)} `}
                <span className={`text-[14px] ${se.plannedChange >= 0 ? 'text-ok' : 'text-brand'}`}>{signed(se.plannedChange)}</span>
              </p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-body">{se.plannedMessage}</p>
            </div>
          </Card>
        )}

        <Card title="이 자리와 잘 맞았던 점">
          {strengths.length ? (
            strengths.map((i) => <Item key={i.code} title={i.title} detail={i.message} />)
          ) : (
            <p className="text-[13.5px] text-sub">아직 뚜렷한 강점이 안 보여요</p>
          )}
        </Card>

        <Card title="개선하면 좋은 점">
          {improves.map((i) => (
            <Item key={i.code} title={i.title} detail={i.message} extra={i.impactWonPerDay ? `고치면 하루 이익 약 +${won(i.impactWonPerDay)}` : undefined} />
          ))}
        </Card>

        <Card title="자리를 옮기면?">
          {result.recommendations.length === 0 && <p className="text-[13.5px] text-sub">지금 자리보다 확실히 나은 시장이 아직 안 보여요</p>}
          {result.recommendations.map((r) => {
            const mv = moverOf(r.marketId)
            return (
              <div key={r.marketId} className="rounded-[14px] border border-line p-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-[15.5px] font-bold text-ink">{r.marketName}</p>
                  <p className={`text-[18px] font-black ${r.revenueUpliftMedian >= 0 ? 'text-ok' : 'text-brand'}`}>{signed(r.revenueUpliftMedian)}</p>
                </div>
                <p className="text-[12px] text-sub">
                  {`예상 범위 ${signed(r.revenueUpliftInterval[0])} ~ ${signed(r.revenueUpliftInterval[1])} · 나을 확률 ${pct(r.probBetter)} · 신뢰도 ${CONF[r.confidence]}`}
                </p>
                <p className="mt-1 text-[13.5px] text-body">{`하루 이익 ${r.profitChangePerDay >= 0 ? '+' : '-'}${won(Math.abs(r.profitChangePerDay))} 예상`}</p>
                {mv && <p className="mt-2 rounded-[10px] bg-brand-soft px-2.5 py-1.5 text-[12.5px] text-brand">{mv.message}</p>}
              </div>
            )
          })}
          {result.explore.map((r) => (
            <p key={r.marketId} className="text-[12px] text-sub">
              참고: {r.message}
            </p>
          ))}
        </Card>

        <footer className="flex flex-col gap-1 text-center text-[12px] text-faint">
          {result.notes
            .filter((n) => n !== se?.measuredMessage)
            .map((n) => (
              <p key={n}>{n}</p>
            ))}
          {demo && <p>시연용 예시 데이터로 계산한 결과예요</p>}
        </footer>
      </div>
    </BottomSheet>
  )
}

function Tag({ text, cls }: { text: string; cls: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${cls}`}>{text}</span>
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[14px] bg-canvas px-1 py-2.5">
      <p className="text-[11.5px] text-sub">{label}</p>
      <p className="mt-0.5 text-[14.5px] font-bold text-ink">{value}</p>
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-white p-4">
      <h3 className="text-[16px] font-bold text-ink">{title}</h3>
      {children}
    </section>
  )
}

function Item({ title, detail, extra }: { title: string; detail: string; extra?: string }) {
  return (
    <div>
      <p className="text-[14.5px] font-bold text-ink">{title}</p>
      <p className="mt-0.5 text-[13.5px] leading-relaxed text-body">{detail}</p>
      {extra && <p className="mt-0.5 text-[12.5px] font-bold text-ok">{extra}</p>}
    </div>
  )
}
