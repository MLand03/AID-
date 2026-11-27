import { Map as MapLibre, Marker, setWorkerUrl, type Map as MapLibreMap } from 'maplibre-gl'
// MapLibre 6은 지도 보조 파일(worker)을 따로 불러와요. 배포 결과물에 같이 들어가도록 주소를 알려 줘요.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MinusIcon, PlusIcon, SearchIcon } from '../components/Icons'
import { formatShortPrice, unitLabel } from '../lib/rules'
import type { PriceUnit, RegionSummary } from '../types'

setWorkerUrl(maplibreWorkerUrl)

// 부울경 전체가 한 화면에 들어오는 위치
const START = { center: [128.95, 35.33] as [number, number], zoom: 8.4 }
const STYLE = 'https://tiles.openfreemap.org/styles/positron'

// 디자인처럼 차분한 지도: 땅은 연한 베이지, 바다는 연한 하늘색, 글자·아이콘은 숨기고 큰 길만 연하게 남겨요.
const LAND = '#ecebe6'
const WATER = '#d3e0e6'
const ROAD = '#dddbd5'

function simplifyMap(map: MapLibreMap) {
  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id
    if (layer.type === 'symbol') {
      map.setLayoutProperty(id, 'visibility', 'none')
    } else if (layer.type === 'background') {
      map.setPaintProperty(id, 'background-color', LAND)
    } else if (id.includes('water')) {
      if (layer.type === 'fill') map.setPaintProperty(id, 'fill-color', WATER)
      if (layer.type === 'line') map.setPaintProperty(id, 'line-color', WATER)
    } else if (layer.type === 'fill') {
      map.setPaintProperty(id, 'fill-color', LAND)
    } else if (layer.type === 'line' && id.includes('boundary')) {
      // 시·도 경계는 디자인처럼 연한 점선으로 남겨요.
      map.setPaintProperty(id, 'line-color', '#cdcac3')
    } else if (layer.type === 'line') {
      const major = /motorway|trunk|primary/.test(id)
      if (major) map.setPaintProperty(id, 'line-color', ROAD)
      else map.setLayoutProperty(id, 'visibility', 'none')
    }
  }
}

/** 지도 위 구역 상자 하나: 구역 이름, 평균 대여료, 좌판 수 */
function RegionBox({
  region,
  unit,
  selected,
  onClick,
}: {
  region: RegionSummary
  unit: PriceUnit
  selected: boolean
  onClick: () => void
}) {
  const avg = unit === 'week' ? region.avgPriceWeek : region.avgPriceDay
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-[88px] flex-col font-sans items-center rounded-[18px] bg-white py-2.5 shadow-[0_2px_10px_rgba(0,0,0,0.08)] ${
        selected ? 'outline-2 outline-brand' : ''
      }`}
    >
      <span className="text-[12.5px] text-sub">{region.name}</span>
      <span className="mt-0.5 text-[18px] font-extrabold text-ink">{formatShortPrice(avg)}</span>
      <span className="mt-0.5 text-[12px] text-sub">{region.count}곳</span>
    </button>
  )
}

export function MapScreen({
  regions,
  unit,
  onUnitChange,
}: {
  regions: RegionSummary[]
  unit: PriceUnit
  onUnitChange: (u: PriceUnit) => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [anchors, setAnchors] = useState<{ region: RegionSummary; el: HTMLElement }[]>([])

  useEffect(() => {
    if (!containerRef.current) return
    const map = new MapLibre({
      container: containerRef.current,
      style: STYLE,
      center: START.center,
      zoom: START.zoom,
      attributionControl: { compact: true },
    })
    mapRef.current = map
    map.on('load', () => {
      simplifyMap(map)
      // 출처 표시는 작은 (i) 아이콘으로 접어 둬요.
      map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
    })
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // 구역 상자를 지도 마커로 붙여요. 상자 안 내용은 React로 그려요.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const placed = regions.map((region) => {
      const el = document.createElement('div')
      const marker = new Marker({ element: el }).setLngLat([region.lng, region.lat]).addTo(map)
      return { region, el, marker }
    })
    setAnchors(placed.map(({ region, el }) => ({ region, el })))
    return () => placed.forEach((p) => p.marker.remove())
  }, [regions])

  function focusRegion(r: RegionSummary) {
    setSelected(r.name)
    mapRef.current?.flyTo({ center: [r.lng, r.lat], zoom: 13 })
  }

  function search() {
    const q = query.trim()
    if (!q) return
    const hit = regions.find((r) => r.name.includes(q))
    if (hit) focusRegion(hit)
  }

  return (
    <div className="relative min-h-0 flex-1">
      {/* MapLibre CSS가 지도 칸을 position: relative 로 바꿔서, 바깥 칸으로 크기를 잡아요 */}
      <div className="absolute inset-0">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      {anchors.map(({ region, el }) =>
        createPortal(
          <RegionBox
            region={region}
            unit={unit}
            selected={selected === region.name}
            onClick={() => focusRegion(region)}
          />,
          el,
          region.name,
        ),
      )}

      {/* 위: 검색창 + 평균 표시 기준 + 범례 */}
      <div className="pointer-events-none absolute inset-x-4 top-4">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            search()
          }}
          className="pointer-events-auto flex h-[48px] items-center gap-3 rounded-[16px] bg-white px-4 shadow-[0_2px_10px_rgba(0,0,0,0.08)]"
        >
          <SearchIcon size={20} className="text-ink" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="시장, 동네로 지도 이동"
            className="min-w-0 flex-1 bg-transparent text-[15.5px] text-ink outline-none placeholder:text-faint"
          />
        </form>

        <div className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onUnitChange(unit === 'week' ? 'day' : 'week')}
            className="pointer-events-auto rounded-[12px] bg-white px-3 py-2 text-[13px] shadow-[0_2px_10px_rgba(0,0,0,0.06)]"
            aria-label="평균 대여료 단위 바꾸기"
          >
            <b className="text-ink">구역별 평균</b>
            <span className="text-sub"> · {unitLabel[unit]} 대여료</span>
          </button>
          <div className="pointer-events-auto flex items-center gap-3 rounded-[12px] bg-white px-3 py-2 text-[13px] text-body shadow-[0_2px_10px_rgba(0,0,0,0.06)]">
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-[3px] bg-brand" />
              휴가 대여
            </span>
            <span className="flex items-center gap-1.5">
              <i className="size-2.5 rounded-[3px] bg-ink" />
              공실
            </span>
          </div>
        </div>
      </div>

      {/* 오른쪽: 확대·축소 */}
      <div className="absolute top-[140px] right-4 flex flex-col overflow-hidden rounded-[14px] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.08)]">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          className="flex size-11 items-center justify-center border-b border-line text-ink"
          aria-label="확대"
        >
          <PlusIcon size={20} />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          className="flex size-11 items-center justify-center text-ink"
          aria-label="축소"
        >
          <MinusIcon size={20} />
        </button>
      </div>

      {/* 아래: 안내 */}
      <p className="absolute inset-x-4 bottom-4 rounded-[16px] bg-white px-4 py-3 text-[14px] leading-relaxed text-body shadow-[0_2px_10px_rgba(0,0,0,0.08)]">
        <b className="text-ink">구역을 누르면 확대돼요.</b> 숫자는 그 구역 좌판의 평균 {unitLabel[unit]} 대여료예요. 확대하면
        좌판마다 가격이 따로 보여요.
      </p>
    </div>
  )
}
