import { formatMD, formatPrice, parseDate, unitLabel } from '../lib/rules'
import type { PriceUnit, Stall } from '../types'
import { HeartIcon, StoreIcon } from './Icons'

const KIND_LABEL = { vacation: '휴가 대여', vacant: '공실' } as const

function periodText(s: Stall) {
  if (s.kind === 'vacant' || !s.availableTo) return `상시 대여 (최소 ${s.minDays % 7 === 0 ? `${s.minDays / 7}주` : `${s.minDays}일`})`
  return `${formatMD(parseDate(s.availableFrom))} ~ ${formatMD(parseDate(s.availableTo))} (상인 휴가)`
}

export function StallCard({
  stall,
  unit,
  liked,
  onToggleLike,
  onOpen,
}: {
  stall: Stall
  unit: PriceUnit
  liked: boolean
  onToggleLike: () => void
  onOpen: () => void
}) {
  const price = unit === 'week' ? stall.priceWeek : stall.priceDay
  return (
    <article
      className="flex cursor-pointer gap-3 rounded-[18px] border border-line bg-white p-2.5 active:bg-canvas"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      aria-label={`${stall.market} ${stall.spot} 예약 요청`}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen()
      }}
    >
      <div
        className="relative flex h-[132px] w-[112px] shrink-0 items-center justify-center rounded-[14px]"
        style={{ background: stall.thumbColor }}
      >
        <span
          className={`absolute top-2.5 left-2.5 rounded-full bg-white px-2 py-[3px] text-[12px] font-bold ${
            stall.kind === 'vacation' ? 'text-brand' : 'text-ink'
          }`}
        >
          {KIND_LABEL[stall.kind]}
        </span>
        <StoreIcon size={34} className="text-white" />
      </div>

      <div className="min-w-0 flex-1 py-0.5 pr-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[16.5px] leading-tight font-bold text-ink">{stall.market}</h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleLike()
            }}
            aria-label={liked ? '찜 해제' : '찜하기'}
            aria-pressed={liked}
            className={liked ? 'text-brand' : 'text-faint'}
          >
            <HeartIcon size={22} fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p className="mt-0.5 text-[12.5px] text-sub">{stall.district}</p>
        <p className="mt-1.5 text-[14px] text-body">
          {stall.spot} · 약 {stall.sizePyeong}평
        </p>
        <p className="mt-1 text-[13px] leading-snug text-sub">{stall.description}</p>
        <p className="mt-1 text-[13px] text-sub">{periodText(stall)}</p>
        <div className="mt-1.5 flex items-baseline justify-between">
          <p>
            <span className="text-[18px] font-extrabold text-ink">{formatPrice(price)}</span>
            <span className="text-[13px] text-sub"> / {unitLabel[unit]}</span>
          </p>
          <p className="text-[12px] text-sub">
            전기 {stall.electricity ? 'O' : 'X'} · 수도 {stall.water ? 'O' : 'X'}
          </p>
        </div>
      </div>
    </article>
  )
}
