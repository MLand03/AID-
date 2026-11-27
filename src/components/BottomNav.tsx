import type { ReactNode } from 'react'
import { CalendarIcon, MapIcon, SearchIcon, StallIcon, UserIcon } from './Icons'

export type Tab = 'explore' | 'map' | 'booking' | 'mystall' | 'my'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'explore', label: '탐색', icon: <SearchIcon size={26} /> },
  { id: 'map', label: '지도', icon: <MapIcon size={26} /> },
  { id: 'booking', label: '예약', icon: <CalendarIcon size={26} /> },
  { id: 'mystall', label: '내 좌판', icon: <StallIcon size={26} /> },
  { id: 'my', label: 'MY', icon: <UserIcon size={26} /> },
]

export function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="flex shrink-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      {TABS.map((t) => {
        const active = t.id === tab
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={`flex flex-1 flex-col items-center gap-1 pt-3 pb-3 text-[12.5px] ${
              active ? 'font-bold text-brand' : 'text-sub'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            {t.icon}
            {t.label}
          </button>
        )
      })}
    </nav>
  )
}
