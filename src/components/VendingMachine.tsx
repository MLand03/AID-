import type { CSSProperties } from 'react'

// 좌판기 자판기 그림 (디자인: 좌판기_공실뽑기.html)
// before: 선반에 불 꺼진 회색 공실 4개
// after : 공실 하나를 뽑아서, 배출구로 색을 되찾은 가게가 나오고 꽃가루가 터져요

const NAVY = '#1F2A44'

const GREY_SHOP_SLOTS = [
  { bx: 48, by: 24, sx: 50, sy: 34 },
  { bx: 90, by: 24, sx: 92, sy: 34 }, // 뽑히는 칸
  { bx: 48, by: 72, sx: 50, sy: 82 },
  { bx: 90, by: 72, sx: 92, sy: 82 },
]

function GreyShop({ x, y }: { x: number; y: number }) {
  return (
    <svg x={x} y={y} width="34" height="24.4" viewBox="0 20 240 172">
      <rect x="36" y="60" width="168" height="128" rx="6" fill="#7C8597" />
      <path d="M20 24h50v26a25 25 0 0 1-50 0z" fill="#5C6577" />
      <path d="M70 24h50v26a25 25 0 0 1-50 0z" fill="#B9C0CC" />
      <path d="M120 24h50v26a25 25 0 0 1-50 0z" fill="#5C6577" />
      <path d="M170 24h50v26a25 25 0 0 1-50 0z" fill="#B9C0CC" />
      <rect x="96" y="112" width="48" height="76" rx="6" fill="#B9C0CC" />
    </svg>
  )
}

function LiveShop() {
  return (
    <svg x="66" y="152" width="68" height="49" viewBox="0 20 240 172">
      <rect x="36" y="60" width="168" height="128" rx="6" fill={NAVY} />
      <rect x="52" y="74" width="136" height="70" rx="4" fill="#FFF1DC" />
      <circle cx="94" cy="98" r="14" fill="#F4C7A1" />
      <path d="M74 144v-14a20 15 0 0 1 40 0v14z" fill="#2B7BB9" />
      <circle cx="146" cy="98" r="14" fill="#F4C7A1" />
      <path d="M126 144v-14a20 15 0 0 1 40 0v14z" fill="#2F9E7E" />
      <rect x="28" y="140" width="184" height="16" rx="4" fill="#E8590C" />
      <path d="M20 24h50v26a25 25 0 0 1-50 0z" fill="#E8590C" />
      <path d="M70 24h50v26a25 25 0 0 1-50 0z" fill="#FFD8A8" />
      <path d="M120 24h50v26a25 25 0 0 1-50 0z" fill="#E8590C" />
      <path d="M170 24h50v26a25 25 0 0 1-50 0z" fill="#FFD8A8" />
    </svg>
  )
}

const TWINKLE = 'M0 -7Q1.2 -1.2 7 0Q1.2 1.2 0 7Q-1.2 1.2 -7 0Q-1.2 -1.2 0 -7Z'
const TWINKLES = [
  { t: 'translate(60 158) scale(1)', fill: '#E8590C' },
  { t: 'translate(141 155) scale(0.8)', fill: '#2B7BB9' },
  { t: 'translate(139 193) scale(0.6)', fill: '#E8590C' },
]

// 꽃가루: [모양, 색, 가로 이동, 세로 이동, 회전, 시작 지연(초)]
type Piece = ['dot' | 'big' | 'small', string, number, number, number, number]
const CONFETTI: Piece[] = [
  ['dot', '#E8590C', -69, -22, 0, 0.12],
  ['big', NAVY, -102, -42, 67, 0.15],
  ['small', '#F5A524', -90, -52, 134, 0.18],
  ['dot', '#2B7BB9', -76, -59, 201, 0.21],
  ['small', '#FFB27A', -63, -64, 268, 0.12],
  ['big', '#E8590C', -50, -66, 335, 0.15],
  ['dot', '#E8590C', -63, -103, 42, 0.18],
  ['big', NAVY, -47, -103, 109, 0.21],
  ['small', '#F5A524', -31, -101, 176, 0.12],
  ['dot', '#2B7BB9', -17, -96, 243, 0.15],
  ['small', '#FFB27A', -5, -90, 310, 0.18],
  ['big', '#E8590C', 5, -82, 17, 0.21],
  ['dot', '#E8590C', 22, -117, 84, 0.12],
  ['big', NAVY, 33, -105, 151, 0.15],
  ['small', '#F5A524', 42, -93, 218, 0.18],
  ['dot', '#2B7BB9', 48, -80, 285, 0.21],
  ['small', '#FFB27A', 51, -67, 352, 0.12],
  ['big', '#E8590C', 87, -84, 59, 0.15],
  ['dot', '#E8590C', 89, -68, 126, 0.18],
  ['big', NAVY, 89, -52, 193, 0.21],
  ['small', '#F5A524', 86, -37, 260, 0.12],
  ['dot', '#2B7BB9', 81, -24, 327, 0.15],
]

function Confetti() {
  return (
    <>
      {CONFETTI.map(([shape, fill, dx, dy, r, delay], i) => {
        const style = {
          '--dx': `${dx}px`,
          '--dy': `${dy}px`,
          '--r': `${r}deg`,
          animationDelay: `${delay}s`,
        } as CSSProperties
        if (shape === 'dot') return <circle key={i} cx="100" cy="160" r="2.6" fill={fill} className="vm-cf" style={style} />
        const big = shape === 'big'
        return (
          <rect
            key={i}
            x="98"
            y="157"
            width={big ? 4 : 3}
            height={big ? 7 : 5}
            rx="1"
            fill={fill}
            className="vm-cf"
            style={style}
          />
        )
      })}
    </>
  )
}

export function VendingMachine({
  state,
  animate = false,
  width = 300,
  pressing = false,
}: {
  state: 'before' | 'after'
  animate?: boolean // after로 바뀔 때 튀어나오는 효과와 꽃가루
  width?: number
  pressing?: boolean // 버튼이 깜빡이며 눌리는 중
}) {
  const after = state === 'after'
  return (
    <svg
      width={width}
      height={(width * 240) / 200}
      viewBox="0 0 200 240"
      role="img"
      aria-label={after ? '공실 하나를 뽑아 배출구로 가게가 나온 자판기' : '선반에 회색 빈 가게가 진열된 자판기'}
      style={{ overflow: 'visible' }}
    >
      <rect x="30" y="6" width="140" height="222" rx="16" fill={NAVY} />
      <rect x="44" y="20" width="88" height="100" rx="8" fill="#FFFFFF" />
      {GREY_SHOP_SLOTS.map((s, i) =>
        after && i === 1 ? (
          <rect
            key={i}
            x="90.75"
            y="24.75"
            width="36.5"
            height="42.5"
            rx="5"
            fill="none"
            stroke="#AEB6C3"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
        ) : (
          <g key={i}>
            <rect x={s.bx} y={s.by} width="38" height="44" rx="5" fill="#F1F3F6" />
            <GreyShop x={s.sx} y={s.sy} />
          </g>
        ),
      )}
      <rect x="141" y="26" width="18" height="6" rx="3" fill="#FFFFFF" />
      <circle cx="150" cy="50" r="6" fill="#E8590C" className={pressing ? 'vm-press' : undefined} />
      <circle cx="150" cy="68" r="6" fill="#FFFFFF" />
      <rect x="44" y="134" width="112" height="78" rx="8" fill="#FFFFFF" />
      <rect x="52" y="146" width="96" height="58" rx="5" fill="#E6EAF1" />
      {after && (
        <>
          <g className={animate ? 'vm-pop' : undefined}>
            <LiveShop />
          </g>
          {TWINKLES.map((t) => (
            <path key={t.t} className={animate ? 'vm-tw' : undefined} d={TWINKLE} transform={t.t} fill={t.fill} />
          ))}
          {animate && <Confetti />}
        </>
      )}
      <rect x="44" y="226" width="18" height="8" rx="2" fill={NAVY} />
      <rect x="138" y="226" width="18" height="8" rx="2" fill={NAVY} />
    </svg>
  )
}
