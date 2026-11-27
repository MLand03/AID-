import type { ReactNode } from 'react'

// 예약, 내 좌판, MY 화면은 아직 미정이라 자리만 잡아 둬요.
export function PlaceholderScreen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas">
      <header className="shrink-0 border-b border-line bg-white px-4 pt-6 pb-5">
        <h1 className="text-[20px] font-bold text-ink">{title}</h1>
      </header>
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-[15px] font-bold text-ink">준비 중이에요</p>
        {children}
      </main>
    </div>
  )
}
