import { useState } from 'react'
import { CalendarIcon, ChevronDownIcon, SearchIcon } from '../components/Icons'
import { StallCard } from '../components/StallCard'
import {
  CATEGORIES,
  periodDays,
  type ProfitEstimate,
  type ProfitSettings,
} from '../lib/profit'
import { formatMD, parseDate, unitLabel } from '../lib/rules'
import type { PriceUnit, Region, Stall } from '../types'

const REGIONS: Region[] = ['전체 지역', '충남 전체', '부울경 전체', '부산 전체', '울산 전체', '경남 전체']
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
  const [regionOpen, setRegionOpen] = useState(false)
  const days = periodDays(settings.start, settings.end).length
  const dateRange = `${formatMD(parseDate(settings.start))} ~ ${formatMD(parseDate(settings.end))}`

  // '전체 지역'은 거르지 않고, '부울경 전체'는 부산·울산·경남만, 나머지는 그 도(시)만 보여 줘요
  const province = region === '전체 지역' || region === '부울경 전체' ? null : region.slice(0, 2)
  const inRegion = stalls.filter((s) => {
    if (region === '부울경 전체' && s.province === '충남') return false
    if (province && s.province && s.province !== province) return false
    const q = query.trim()
    if (!q) return true
    return [s.market, s.district, s.spot, s.description].some((t) => t.includes(q))
  })
  const gradeOf = (s: Stall) => insights[s.id]?.estimate?.grade
  const roiOf = (s: Stall) => insights[s.id]?.estimate?.roi ?? -Infinity
  // 강력 추천 → 추천 → 조건부 추천 → 대안 제시 순 (같은 등급 안에서는 수익률 높은 순), 데이터 없는 좌판은 맨 뒤
  const visible = [...inRegion].sort((a, b) => roiOf(b) - roiOf(a))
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
            내 상품 · {CATEGORIES[settings.category].label} {settings.price.toLocaleString()}원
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

      </header>

      {/* 목록 */}
      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-6 pb-4">
        <div className="mb-3.5 flex items-center justify-between px-0.5">
          <p className="text-[14px] text-sub">
            <b className="text-ink">{visible.length}개</b> 좌판 · 추천 순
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

        {graded < inRegion.length && (
          <p className="mb-3 rounded-[12px] bg-field px-3.5 py-2.5 text-[12.5px] leading-relaxed text-body">
            추천 등급은 <b>방문객 데이터가 있는 홍성군 8개 시장</b> 좌판만 매겨요. 다른 시장은 데이터를 준비하고 있어요.
          </p>
        )}
        {sample && visible.length > 0 && (
          <p className="mb-3 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-body">
            지금 보이는 좌판은 <b className="text-brand">시연용 예시</b>예요. 시장 이름과 방문객 수(2019년)는 실제, 좌판·가격·사진은 예시예요.
          </p>
        )}
        {visible.length === 0 ? (
          <div className="rounded-[18px] border border-line bg-white px-5 py-10 text-center">
            <p className="text-[15px] font-bold text-ink">
              아직 등록된 좌판이 없어요
            </p>
            <p className="mt-1.5 text-[13px] text-sub">
              상인분들이 빈 좌판을 올리면 여기에 보여요.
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
