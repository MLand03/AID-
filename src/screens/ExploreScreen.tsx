import { useState } from 'react'
import { CalendarIcon, ChevronDownIcon, SearchIcon } from '../components/Icons'
import { StallCard } from '../components/StallCard'
import { addDays, formatMD, unitLabel } from '../lib/rules'
import type { PriceUnit, Region, Stall, StallKind } from '../types'

const REGIONS: Region[] = ['부울경 전체', '부산 전체', '울산 전체', '경남 전체']
const KIND_TABS: { id: 'all' | StallKind; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'vacation', label: '휴가 대여' },
  { id: 'vacant', label: '공실' },
]
// 날짜 외 필터는 아직 틀만 있어요. 누르면 나중에 선택 시트가 열려요.
const FILTER_CHIPS = ['크기', '가격', '전기·수도', '업종']

export function ExploreScreen({
  stalls,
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
  const [kind, setKind] = useState<'all' | StallKind>('all')
  const [regionOpen, setRegionOpen] = useState(false)
  // 날짜 선택기는 다음 단계. 지금은 오늘부터 2주로 보여 줘요 (최대 30일까지 선택 가능하게 만들 예정).
  const [today] = useState(() => new Date())
  const dateRange = `${formatMD(today)} ~ ${formatMD(addDays(today, 13))}`

  const province = region === '부울경 전체' ? null : region.slice(0, 2)
  const visible = stalls.filter((s) => {
    if (province && s.province && s.province !== province) return false
    if (kind !== 'all' && s.kind !== kind) return false
    const q = query.trim()
    if (!q) return true
    return [s.market, s.district, s.spot, s.description].some((t) => t.includes(q))
  })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 상단: 로고, 지역 선택, 검색, 필터, 종류 탭 */}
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
            className="flex h-[38px] shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 text-[14.5px] font-bold text-white"
          >
            <CalendarIcon size={16} />
            {dateRange}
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

        <div className="mt-4 flex rounded-[14px] bg-field p-1" role="tablist">
          {KIND_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={kind === t.id}
              onClick={() => setKind(t.id)}
              className={`h-[38px] flex-1 rounded-[11px] text-[15px] font-bold ${
                kind === t.id ? 'bg-white text-ink shadow-sm' : 'text-sub'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* 목록 */}
      <main className="min-h-0 flex-1 overflow-y-auto bg-canvas px-4 pt-6 pb-4">
        <div className="mb-3.5 flex items-center justify-between px-0.5">
          <p className="text-[14px] text-sub">
            <b className="text-ink">{visible.length}개</b> 좌판 대여 가능
          </p>
          <div className="flex items-center gap-3 text-[13px] text-sub">
            <button
              type="button"
              onClick={() => onUnitChange(unit === 'week' ? 'day' : 'week')}
              aria-label="가격 단위 바꾸기"
            >
              {unitLabel[unit]} 단위
            </button>
            <span>추천순</span>
          </div>
        </div>

        {sample && visible.length > 0 && (
          <p className="mb-3 rounded-[12px] bg-brand-soft px-3.5 py-2.5 text-[12.5px] text-body">
            지금 보이는 좌판은 <b className="text-brand">시연용 예시</b>예요. 시장 이름은 실제지만 좌판·가격·기간은 예시 값이에요.
          </p>
        )}
        {visible.length === 0 ? (
          <div className="rounded-[18px] border border-line bg-white px-5 py-10 text-center">
            <p className="text-[15px] font-bold text-ink">아직 등록된 좌판이 없어요</p>
            <p className="mt-1.5 text-[13px] text-sub">상인분들이 빈 좌판을 올리면 여기에 보여요.</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {visible.map((s) => (
              <li key={s.id}>
                <StallCard
                  stall={s}
                  unit={unit}
                  liked={liked.has(s.id)}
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
