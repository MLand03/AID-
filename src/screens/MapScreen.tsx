import {
  Map as MapLibre,
  Marker,
  setWorkerUrl,
  type LayerSpecification,
  type Map as MapLibreMap,
  type StyleSpecification,
} from 'maplibre-gl'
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
// 구역 상자 크기 (겹침 계산용)
const BOX_W = 88
const BOX_H = 80

// 디자인처럼 차분한 지도: 땅은 연한 베이지, 바다는 연한 하늘색, 글자·아이콘은 숨기고 큰 길만 연하게 남겨요.
const LAND = '#ecebe6'
const WATER = '#d3e0e6'
const ROAD = '#dddbd5'

// 지도 스타일을 불러올 때 바로 고쳐요. 글자(심볼) 레이어는 아예 빼서 글꼴 파일을 기다리지 않게 해요.
function simplifyStyle(style: StyleSpecification): StyleSpecification {
  const layers: LayerSpecification[] = []
  for (const layer of style.layers) {
    const id = layer.id
    if (layer.type === 'symbol') continue
    if (layer.type === 'background') {
      layers.push({ ...layer, paint: { ...layer.paint, 'background-color': LAND } })
    } else if (layer.type === 'fill') {
      layers.push({ ...layer, paint: { ...layer.paint, 'fill-color': id.includes('water') ? WATER : LAND } })
    } else if (layer.type === 'line' && id.includes('water')) {
      layers.push({ ...layer, paint: { ...layer.paint, 'line-color': WATER } })
    } else if (layer.type === 'line' && id.includes('boundary')) {
      // 시·도 경계는 디자인처럼 연한 선으로 남겨요.
      layers.push({ ...layer, paint: { ...layer.paint, 'line-color': '#cdcac3' } })
    } else if (layer.type === 'line' && /motorway|trunk|primary/.test(id)) {
      layers.push({ ...layer, paint: { ...layer.paint, 'line-color': ROAD } })
    } else if (layer.type !== 'line' && layer.type !== 'fill-extrusion') {
      layers.push(layer)
    }
  }
  return { ...style, layers }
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
      // 처음엔 바탕색만 있는 빈 지도로 시작하고, 아래에서 고친 스타일을 입혀요
      style: { version: 8, sources: {}, layers: [{ id: 'bg', type: 'background', paint: { 'background-color': LAND } }] },
      center: START.center,
      zoom: START.zoom,
      attributionControl: { compact: true },
    })
    mapRef.current = map
    // 출처 표시는 작은 (i) 아이콘으로 접어 둬요. (지도가 처음 그려질 때 펼쳐지는 것을 다시 접어요)
    const foldAttribution = () =>
      map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show')
    map.setStyle(STYLE, { transformStyle: (_prev, next) => simplifyStyle(next) })
    map.once('idle', foldAttribution)
    map.on('styledata', foldAttribution)
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // 구역 상자를 지도 마커로 붙여요. 상자 안 내용은 React로 그려요.
  useEffect(() => {
    const map = mapRef.current
    if (!map || regions.length === 0) return
    const placed = regions.map((region) => {
      const el = document.createElement('div')
      const marker = new Marker({ element: el }).setLngLat([region.lng, region.lat]).addTo(map)
      return { region, el, marker }
    })
    setAnchors(placed.map(({ region, el }) => ({ region, el })))

    // 부산처럼 구역이 가까이 붙어 있으면 상자가 겹쳐요. 화면 위에서 서로 밀어내서 겹치지 않게 놓아요.
    const spread = () => {
      const pts = placed.map((p) => {
        const s = map.project([p.region.lng, p.region.lat])
        return { x: s.x, y: s.y, ox: s.x, oy: s.y }
      })
      const W = BOX_W + 8
      const H = BOX_H + 8
      for (let step = 0; step < 60; step++) {
        let moved = false
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            const a = pts[i]
            const b = pts[j]
            const dx = b.x - a.x
            const dy = b.y - a.y
            const overlapX = W - Math.abs(dx)
            const overlapY = H - Math.abs(dy)
            if (overlapX <= 0 || overlapY <= 0) continue
            moved = true
            // 덜 겹친 방향으로 반씩 밀어내요
            if (overlapX < overlapY) {
              const push = (overlapX / 2) * (dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx))
              a.x -= push
              b.x += push
            } else {
              const push = (overlapY / 2) * (dy === 0 ? (i % 2 ? 1 : -1) : Math.sign(dy))
              a.y -= push
              b.y += push
            }
          }
        }
        if (!moved) break
      }
      placed.forEach((p, i) => p.marker.setOffset([pts[i].x - pts[i].ox, pts[i].y - pts[i].oy]))
    }

    // 처음에는 부울경 구역이 모두 보이게 맞춰요
    const lngs = regions.map((r) => r.lng)
    const lats = regions.map((r) => r.lat)
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { top: 170, bottom: 150, left: 60, right: 60 }, duration: 0 },
    )
    spread()
    map.on('zoom', spread)
    return () => {
      map.off('zoom', spread)
      placed.forEach((p) => p.marker.remove())
    }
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
