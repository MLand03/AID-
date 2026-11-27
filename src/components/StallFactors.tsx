import { useState } from 'react'
import { DEMO_CATEGORIES, DEMO_EVENTS, DEMO_MARKETS } from '../lib/analytics/demo'
import { dateRange, seasonContext } from '../lib/analytics/season'
import { AGE_BUCKETS, type AgeBucket } from '../lib/analytics/types'
import { CATEGORIES, locationFactor, type Category } from '../lib/profit'
import { countUseDays } from '../lib/rules'
import type { Stall } from '../types'

// 좌판 상세: 예상 순수익을 위아래로 흔드는 요소들을 이 좌판·내 업종 기준으로 짧게 설명
// 시장 특성 값은 분석 엔진의 시장 프로필(공공데이터 기반 추정)을 그대로 씀

type Tone = 'good' | 'normal' | 'bad'
const TAG: Record<Tone, { text: string; cls: string }> = {
  good: { text: '유리', cls: 'bg-brand-soft text-brand' },
  normal: { text: '보통', cls: 'bg-field text-sub' },
  bad: { text: '불리', cls: 'bg-[#fdecec] text-[#c62828]' },
}
const SEASON_TAG = {
  peak: { text: '성수기', cls: 'bg-brand-soft text-brand' },
  normal: { text: '평소', cls: 'bg-field text-sub' },
  off: { text: '비수기', cls: 'bg-[#fdecec] text-[#c62828]' },
} as const

// 앱 업종 → 분석 엔진 업종
const ENGINE_CATEGORY: Record<Category, string> = { food: 'snack', drink: 'dessert', goods: 'goods', fashion: 'goods' }
const AGE_LABEL: Record<AgeBucket, string> = { teen: '10대', '20s': '20대', '30s': '30대', '40s': '40대', '50s': '50대', '60plus': '60대 이상' }
const pct = (v: number) => `${Math.round(Math.abs(v) * 100)}%`

interface Factor {
  name: string
  tag: { text: string; cls: string }
  text: string
}

function buildFactors(stall: Stall, category: Category, start: string, end: string): Factor[] | null {
  const market = DEMO_MARKETS.find((m) => m.name === stall.market)
  const cat = DEMO_CATEGORIES.find((c) => c.id === ENGINE_CATEGORY[category])
  if (!market || !cat) return null
  const label = CATEGORIES[category].label
  const out: Factor[] = []

  // 1) 시기: 예약 기간이 1년 평균보다 손님이 많은 때인지
  const days = start && end ? Math.max(1, countUseDays(start, end)) : 7
  const s = seasonContext(market, cat, dateRange(start || new Date().toISOString().slice(0, 10), Math.min(days, 30)), DEMO_EVENTS)
  const ev = s.events.length ? ` ${s.events.join(', ')} 기간이 겹쳐요.` : ''
  out.push({
    name: '시기',
    tag: SEASON_TAG[s.label],
    text:
      s.label === 'normal'
        ? `고른 기간은 이 시장·${label} 기준 평소 수준의 시기예요.${ev}`
        : `고른 기간은 1년 평균보다 손님이 약 ${pct(s.index - 1)} ${s.index > 1 ? '많은' : '적은'} 시기예요.${ev}`,
  })

  // 2) 연령 궁합: 시장 방문객 연령과 업종 주 고객 연령이 얼마나 겹치는지
  const visitor = market.visitorAge ?? market.residentAge
  const overlap = AGE_BUCKETS.reduce((a, b) => a + Math.min(visitor[b], cat.targetAge[b]), 0)
  const top = [...AGE_BUCKETS].sort((a, b) => visitor[b] - visitor[a]).slice(0, 2).map((b) => AGE_LABEL[b])
  out.push({
    name: '연령 궁합',
    tag: TAG[overlap >= 0.75 ? 'good' : overlap >= 0.6 ? 'normal' : 'bad'],
    text: `방문객은 ${top.join('·')}가 가장 많고, ${label} 주 고객층과 ${pct(overlap)} 겹쳐요.`,
  })

  // 3) 관광객 비율
  const tourist = market.touristShare
  out.push({
    name: '관광객 비율',
    tag: TAG[tourist >= 0.3 && cat.foreignAppeal >= 0.5 ? 'good' : tourist < 0.1 && cat.foreignAppeal >= 0.6 ? 'bad' : 'normal'],
    text: `방문객 중 외지·외국인 관광객이 약 ${pct(tourist)}예요. ${tourist >= 0.3 ? '주말과 휴가철에 손님이 크게 늘어요.' : '동네 단골 위주라 요일 차이가 작아요.'}`,
  })

  // 4) 경쟁 점포: 같은 업종이 몇 곳인지 (몇 곳까지는 먹거리 골목 효과로 오히려 도움)
  const same = market.categoryCounts[cat.id] ?? 0
  out.push({
    name: '경쟁 점포',
    tag: TAG[same <= cat.agglomeration ? 'good' : same <= cat.agglomeration + 2 ? 'normal' : 'bad'],
    text:
      same === 0
        ? `시장 안에 같은 업종 가게가 없어 손님을 나눠 갖지 않아요.`
        : `시장 안에 비슷한 업종 가게가 ${same}곳 있어요. ${same <= cat.agglomeration ? '이 정도는 골목 효과로 오히려 손님을 모아 줘요.' : '손님이 나뉘어 구매율이 조금 낮아져요.'}`,
  })

  // 5) 트렌드: SNS 언급 증가 × 업종 트렌디함
  const sns = market.snsGrowth ?? 0
  const trend = sns * cat.trendiness
  out.push({
    name: '트렌드',
    tag: TAG[trend >= 0.2 ? 'good' : trend >= 0.08 ? 'normal' : 'bad'],
    text: `SNS 언급이 1년 새 약 ${pct(sns)} 늘었어요. ${cat.trendiness >= 0.6 ? `${label}처럼 유행을 타는 업종에 유리해요.` : `이 업종(${label})은 유행 영향을 덜 받아요.`}`,
  })

  // 6) 자리 위치
  const loc = locationFactor(stall.spot)
  out.push({
    name: '자리 위치',
    tag: TAG[loc > 1 ? 'good' : loc < 1 ? 'bad' : 'normal'],
    text:
      loc === 1
        ? `이 자리는 시장 평균 정도로 손님이 지나가는 자리예요.`
        : `이 자리(${stall.spot})는 시장 평균보다 지나가는 손님이 약 ${pct(loc - 1)} ${loc > 1 ? '많은' : '적은'} 자리예요.`,
  })
  return out
}

export function StallFactors({ stall, category, start, end }: { stall: Stall; category: Category; start: string; end: string }) {
  const [open, setOpen] = useState(false)
  const factors = buildFactors(stall, category, start, end)
  if (!factors) return null
  return (
    <section className="mt-3 rounded-[14px] bg-canvas px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] leading-snug text-body">
          <b className="text-brand">AI 예측</b> 시기·연령·관광객·경쟁·트렌드·자리 위치를 바탕으로 예측했어요.
        </p>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="shrink-0 rounded-full border border-theme bg-white px-3 py-1 text-[12px] font-bold text-brand"
        >
          {open ? '접기' : '자세히 보기'}
        </button>
      </div>
      {open && (
        <>
          <ul className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
            {factors.map((f) => (
              <li key={f.name} className="text-[13px] leading-relaxed">
                <span className="flex items-center gap-1.5">
                  <span className="font-bold text-ink">{f.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${f.tag.cls}`}>{f.tag.text}</span>
                </span>
                <span className="mt-0.5 block text-sub">{f.text}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2.5 text-[11.5px] text-sub">공공데이터와 시장 특성으로 추정한 값이에요. 장사 기록이 쌓일수록 더 정확해져요.</p>
        </>
      )}
    </section>
  )
}
