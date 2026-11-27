import { formatPeople } from '../lib/profit'

// 요일별 시장 방문객 꺾은선 그래프 (월~일)
// 선과 점은 회색, 방문객이 가장 많은 요일만 빨간 동그라미로 표시해요.
const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토']
const ORDER = [1, 2, 3, 4, 5, 6, 0] // 월 → 일

const W = 320
const H = 170
const PAD = { left: 34, right: 12, top: 22, bottom: 26 }
const GRAY = '#9a968e'
const RED = '#d32f2f'

/** 눈금을 보기 좋은 숫자로 (1천, 2천, 2.5천 …) */
function niceStep(max: number) {
  const raw = max / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const unit = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw) ?? 10
  return unit * pow
}

export function WeekdayLineChart({ values, label }: { values: number[]; label: string }) {
  const pts = ORDER.map((w) => ({ w, v: values[w] ?? 0 }))
  const maxV = Math.max(...pts.map((p) => p.v), 1)
  const step = niceStep(maxV)
  const top = Math.ceil(maxV / step) * step
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const peak = pts.reduce((a, b) => (b.v > a.v ? b : a))

  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (plotW * i) / (pts.length - 1)
  const y = (v: number) => PAD.top + plotH - (plotH * v) / top
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const peakIndex = pts.indexOf(peak)
  const tickLabel = (v: number) => (v === 0 ? '0' : v >= 1000 ? `${(v / 1000).toFixed(v % 1000 ? 1 : 0)}천` : String(v))

  return (
    <figure className="mt-4">
      <figcaption className="text-[13px] font-bold text-body">{label}</figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`${label}: ${pts.map((p) => `${WEEKDAY[p.w]} ${formatPeople(p.v)}`).join(', ')}. 가장 많은 요일 ${WEEKDAY[peak.w]}`}
      >
        {/* 가로 눈금선 + 세로축 숫자 */}
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="#e4e1da" strokeWidth={1} />
            <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" fontSize={10} fill="#8a867e">
              {tickLabel(t)}
            </text>
          </g>
        ))}
        {/* 세로 눈금선 + 요일 */}
        {pts.map((p, i) => (
          <g key={p.w}>
            <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={PAD.top + plotH} stroke="#efede8" strokeWidth={1} />
            <text
              x={x(i)}
              y={H - 8}
              textAnchor="middle"
              fontSize={11}
              fontWeight={i === peakIndex ? 700 : 400}
              fill={i === peakIndex ? RED : '#6f6c66'}
            >
              {WEEKDAY[p.w]}
            </text>
          </g>
        ))}
        {/* 꺾은선 (회색) */}
        <path d={path} fill="none" stroke={GRAY} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
        {/* 점 (회색), 가장 많은 요일은 빨간 동그라미 */}
        {pts.map((p, i) =>
          i === peakIndex ? (
            <g key={p.w}>
              <circle cx={x(i)} cy={y(p.v)} r={6.5} fill={RED} stroke="#fff" strokeWidth={2} />
              <text x={x(i)} y={y(p.v) - 11} textAnchor="middle" fontSize={11} fontWeight={700} fill={RED}>
                {formatPeople(p.v)}
              </text>
            </g>
          ) : (
            <circle key={p.w} cx={x(i)} cy={y(p.v)} r={4} fill={GRAY} stroke="#fff" strokeWidth={1.5} />
          ),
        )}
        <text x={4} y={12} fontSize={9.5} fill="#8a867e">
          (명)
        </text>
      </svg>
    </figure>
  )
}
