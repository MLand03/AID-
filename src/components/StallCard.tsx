import { stallPhoto } from '../lib/photos'
import { formatPeople, GRADE_LABEL, GRADE_RED, type ProfitEstimate } from '../lib/profit'
import { formatPrice, unitLabel } from '../lib/rules'
import type { PriceUnit, Stall } from '../types'
import { HeartIcon } from './Icons'

// 탐색 목록의 좌판 카드
// [좌판 사진] [시장 이름 + 추천 등급(빨강, 강력 추천일수록 진하게) / 구 / 유동인구 / 가격]
// 자세한 정보와 예상 순수익은 카드를 누르면 나오는 상세 시트에 있어요.
export function StallCard({
  stall,
  unit,
  liked,
  estimate,
  passersby,
  onToggleLike,
  onOpen,
}: {
  stall: Stall
  unit: PriceUnit
  liked: boolean
  estimate: ProfitEstimate | null
  passersby: number | null
  onToggleLike: () => void
  onOpen: () => void
}) {
  const price = unit === 'week' ? stall.priceWeek : stall.priceDay
  const grade = estimate?.grade
  return (
    <article
      className="flex cursor-pointer gap-3.5 rounded-[18px] border border-line bg-white p-2.5 active:bg-canvas"
      onClick={onOpen}
      role="button"
      tabIndex={0}
      aria-label={`${stall.market} ${grade ? GRADE_LABEL[grade] : '추천 등급 없음'} 상세 보기`}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen()
      }}
    >
      <img
        src={stallPhoto(stall)}
        alt={`${stall.market} ${stall.spot} 좌판 사진`}
        loading="lazy"
        className="size-[92px] shrink-0 rounded-[14px] bg-field object-cover"
      />

      <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="flex min-w-0 flex-wrap items-baseline gap-x-2 leading-tight">
            <span className="text-[17px] font-bold text-ink">{stall.market}</span>
            {grade && (
              <span className="text-[13.5px] font-extrabold" style={{ color: GRADE_RED[grade] }}>
                {GRADE_LABEL[grade]}
              </span>
            )}
          </h3>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onToggleLike()
            }}
            aria-label={liked ? '찜 해제' : '찜하기'}
            aria-pressed={liked}
            className={`shrink-0 ${liked ? 'text-brand' : 'text-faint'}`}
          >
            <HeartIcon size={22} fill={liked ? 'currentColor' : 'none'} />
          </button>
        </div>
        <p className="mt-0.5 text-[13px] text-sub">{stall.district}</p>
        <p className="mt-1.5 text-[13.5px] text-body">
          {passersby != null ? (
            <>
              유동인구 하루 <b className="text-ink">약 {formatPeople(passersby)}</b>
            </>
          ) : (
            <span className="text-faint">유동인구 데이터 준비 중</span>
          )}
        </p>
        <p className="mt-auto pt-1.5">
          <span className="text-[18px] font-extrabold text-ink">{formatPrice(price)}</span>
          <span className="text-[13px] text-sub"> / {unitLabel[unit]}</span>
        </p>
      </div>
    </article>
  )
}
