import { useState } from 'react'
import { CalendarIcon, ChevronDownIcon, SearchIcon } from '../components/Icons'
import { StallCard } from '../components/StallCard'
import type { CSSProperties } from 'react'
import {
  CATEGORIES,
  GRADE_COLOR,
  GRADE_INK,
  GRADE_LABEL,
  periodDays,
  type Grade,
  type ProfitEstimate,
  type ProfitSettings,
} from '../lib/profit'
import { formatMD, parseDate, unitLabel } from '../lib/rules'
import type { PriceUnit, Region, Stall } from '../types'

const REGIONS: Region[] = ['부울경 전체', '부산 전체', '울산 전체', '경남 전체']
type GradeTab = 'all' | Grade
const GRADE_TABS: GradeTab[] = ['all', 'A', 'B', 'C', 'D']
// 아직 동작하지 않는 필터 (디자인 자리만)
const FILTER_CHIPS = ['크기', '가격', '전기·수도']

export interface StallInsight {
  estimate: ProfitEstimate | null // 내 조건으로 계산한 예상 수익·등급 (데이터 없으면 null)
  passersby: number | null // 하루 평균 유동인구
}

export function ExploreScreen({
  stalls,
  insights,
  settings,
  onOpenSettings,
  sample,
  unit,
  onUnitChange,
  region,
  onRegionChange,
  liked,
  onToggleLike,
  onOpenStall,
}: {
  stalls: Stall[]
  insights: Record<string, StallInsight>
  settings: ProfitSettings
  onOpenSettings: () => void
  sample: boolean
  unit: PriceUnit
  onUnitChange: (u: PriceUnit) => void
  region: Region
  onRegionChange: (r: Region) => void
  liked: Set<string>
  onToggleLike: (id: string) => void
  onOpenStall: (s: Stall) => void
}) {
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<GradeTab>('all')
  const [regionOpen, setRegionOpen] = useState(false)
  const days = periodDays(settings.start, settings.end).length
  const dateRange = `${formatMD(parseDate(settings.start))} ~ ${formatMD(parseDate(settings.end))}`

  const province = region === '부울경 전체' ? null : region.slice(0, 2)
  const inRegion = stalls.filter((s) => {
    if (province && s.province && s.province !== province) return false
    const q = query.trim()
    if (!q) return true
    return [s.market, s.district, s.spot, s.description].some((t) => t.includes(q))
  })
  const gradeOf = (s: Stall) => insights[s.id]?.estimate?.grade
  const roiOf = (s: Stall) => insights[s.id]?.estimate?.roi ?? -Infinity
  const counts = { all: inRegion.length, A: 0, B: 0, C: 0, D: 0 } as Record<GradeTab, number>
  for (const s of inRegion) {
    const g = gradeOf(s)
    if (g) counts[g]++
  }
  // 등급이 있는 좌판을 수익률 높은 순으로 먼저, 데이터가 없는 좌판은 뒤에
  const visible = inRegion.filter((s) => tab === 'all' || gradeOf(s) === tab).sort((a, b) => roiOf(b) - roiOf(a))
  const graded = inRegion.filter((s) => gradeOf(s)).length

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 상단: 로고, 지역 선택, 검색, 내 조건, 등급 탭 */}
      <header className="shrink-0 border-b border-line bg-white px-4 pt-5 pb-7">
        <div className="flex items-center justify-between">
          <h1 className="flex items-baseline gap-2.5">
            <span className="text-[25px] font-black tracking-tight text-brand">좌판기</span>
            <span className="text-[13px] text-sub">부울경 시장 좌판 대여</span>
          </h1>
          <div className="relative">
            <button
              type="button"
              onClick={() => setRegionOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[15px] font-bold text-ink"
              aria-expanded={regionOpen}
            >
              {region}
              <ChevronDownIcon size={18} />
            </button>
            {regionOpen && (
              <ul className="absolute top-8 right-0 z-20 w-36 overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                {REGIONS.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      onClick={() => {
                        onRegionChange(r)
                        setRegionOpen(false)
                      }}
                      className={`w-full px-4 py-2.5 text-left text-[14px] ${
                        r === region ? 'font-bold text-brand' : 'text-body'
                      }`}
                    >
                      {r}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <label className="mt-5 flex h-[48px] items-center gap-3 rounded-[16px] border border-line-strong bg-field px-4">
          <SearchIcon size={20} className="text-ink" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="시장, 동네, 업종으로 검색"
            className="min-w-0 flex-1 bg-transparent text-[15.5px] text-ink outline-none placeholder:text-faint"
          />
        </label>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[14.5px] font-bold text-white"
            aria-label={`사용 기간 ${dateRange}, ${days}일. 눌러서 바꾸기`}
          >
            <CalendarIcon size={16} />
            {dateRange}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="h-[38px] shrink-0 rounded-full border-2 border-brand bg-brand-soft px-4 text-[14px] font-bold text-brand"
          >
            내 조건 · {CATEGORIES[settings.category].label} {settings.price.toLocaleString()}원
          </button>
          {FILTER_CHIPS.map((c) => (
            <button
              key={c}
              type="button"
              className="h-[38px] shrink-0 rounded-full border border-line-strong bg-white px-4 text-[14.5px] text-body"
            >
              {c}
            </button>
          ))}
        </div>

        {/* 추천 등급 탭: 누르지 않은 탭은 강력 추천(진한 녹색) → 대안 제시(연한 녹색) 순으로 색이 연해져요 */}
        <div className="mt-4 flex gap-1 rounded-[14px] bg-field p-1" role="tablist" aria-label="추천 등급">
          {GRADE_TABS.map((t) => {
            const selected = tab === t
            const color = t === 'all' ? undefined : GRADE_COLOR[t]
            const style: CSSProperties | undefined = selected
              ? ({ '--tw-ring-color': color ?? '#1c1b1a' } as CSSProperties)
              : color
                ? { background: color, color: GRADE_INK[t as Grade] }
                : undefined
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t)}
                className={`flex h-[48px] min-w-0 flex-col items-center justify-center rounded-[11px] px-0.5 leading-tight font-bold ${
                  t === 'all' ? 'flex-[0.8]' : 'flex-1'
                } ${selected ? 'bg-white text-ink shadow-sm ring-2' : t === 'all' ? 'text-sub' : ''}`}
                style={style}
              >
                <span className="text-[12.5px] tracking-tight break-keep">{t === 'all' ? '전체' : GRADE_LABEL[t]}</span>
                <span className="text-[11.5px] font-medium opacity-80">{counts[t]}</span>
              </button>
            )
          })}
        </div>
      </header>

      {/* 목록 */}
      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-6 pb-4">
        <div className="mb-3.5 flex items-center justify-between px-0.5">
          <p className="text-[14px] text-sub">
            <b className="text-ink">{visible.length}개</b> 좌판 · 수익 높은 순
          </p>
          <button
            type="button"
            onClick={() => onUnitChange(unit === 'week' ? 'day' : 'week')}
            aria-label="가격 단위 바꾸기"
            className="text-[13px] text-sub"
          >
            {unitLabel[unit]} 단위
          </button>
        </div>

        {tab === 'all' && graded < inRegion.length && (
          <p className="mb-3 rounded-[12px] bg-field px-3.5 py-2.5 text-[12.5px] leading-relaxed text-body">
            추천 등급은 <b>유동인구 데이터가 있는 부산진구(부전·서면시장)</b> 좌판만 매겨요. 다른 지역은 데이터를 준비하고 있어요.
          </p>
        )}
        {sample && visible.length > 0 && (
          <p className="mb-3 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-body">
            지금 보이는 좌판은 <b className="text-brand">시연용 예시</b>예요. 시장 이름과 유동인구는 실제, 좌판·가격은 예시 값이에요.
          </p>
        )}
        {visible.length === 0 ? (
          <div className="rounded-[18px] border border-line bg-white px-5 py-10 text-center">
            <p className="text-[15px] font-bold text-ink">
              {tab === 'all' ? '아직 등록된 좌판이 없어요' : `'${GRADE_LABEL[tab]}' 좌판이 없어요`}
            </p>
            <p className="mt-1.5 text-[13px] text-sub">
              {tab === 'all' ? '상인분들이 빈 좌판을 올리면 여기에 보여요.' : '내 조건(기간·객단가·원가율)을 바꾸면 추천 등급이 달라져요.'}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {visible.map((s) => (
              <li key={s.id}>
                <StallCard
                  stall={s}
                  unit={unit}
                  liked={liked.has(s.id)}
                  estimate={insights[s.id]?.estimate ?? null}
                  passersby={insights[s.id]?.passersby ?? null}
                  onToggleLike={() => onToggleLike(s.id)}
                  onOpen={() => onOpenStall(s)}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  )
}
