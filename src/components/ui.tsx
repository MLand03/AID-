import type { ReactNode } from 'react'

/** 예약·내 좌판처럼 큰 제목 + 오른쪽 작은 글씨가 있는 화면 머리 */
export function ScreenHeader({ title, right, children }: { title: string; right?: ReactNode; children?: ReactNode }) {
  return (
    <header className="shrink-0 border-b border-line bg-white px-4 pt-6 pb-3">
      <div className="flex items-center justify-between">
        <h1 className="text-[27px] font-black tracking-tight text-ink">{title}</h1>
        {right && <span className="text-[13.5px] text-sub">{right}</span>}
      </div>
      {children}
    </header>
  )
}

/** 회색 바탕에 흰색으로 선택되는 탭 (탐색의 전체/휴가 대여/공실과 같은 모양) */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  className = '',
}: {
  items: { id: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={`flex rounded-[14px] bg-field p-1 ${className}`} role="tablist">
      {items.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`h-[38px] flex-1 rounded-[11px] text-[15px] font-bold ${
            value === t.id ? 'bg-white text-ink shadow-sm' : 'text-sub'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** 데이터가 없을 때 보이는 빈 카드 */
export function EmptyCard({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="rounded-[18px] border border-line bg-white px-5 py-10 text-center">
      <p className="text-[15px] font-bold text-ink">{title}</p>
      {body && <p className="mt-1.5 text-[13px] leading-relaxed text-sub">{body}</p>}
      {children}
    </div>
  )
}
