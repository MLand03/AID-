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

/** 아래에서 올라오는 시트 (예약 요청, 좌판 등록, 프로필 수정) */
export function BottomSheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88%] w-full max-w-[480px] flex-col rounded-t-[22px] bg-white"
      >
        <div className="flex shrink-0 items-center justify-between px-5 pt-5 pb-3">
          <h2 className="text-[19px] font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="text-[14px] text-sub" aria-label="닫기">
            닫기
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}

/** 이름표가 붙은 입력칸 */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-[13px] font-bold text-body">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-sub">{hint}</span>}
    </label>
  )
}

