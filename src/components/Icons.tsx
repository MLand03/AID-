import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 24, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const SearchIcon = (p: P) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7.5" />
    <path d="m20.5 20.5-4.2-4.2" />
  </Base>
)

export const ChevronDownIcon = (p: P) => (
  <Base {...p}>
    <path d="m6 9 6 6 6-6" />
  </Base>
)

export const CalendarIcon = (p: P) => (
  <Base {...p}>
    <rect x="3" y="4.5" width="18" height="16.5" rx="2" />
    <path d="M8 2.5v4M16 2.5v4M3 10h18" />
  </Base>
)

export const HeartIcon = (p: P) => (
  <Base {...p}>
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </Base>
)

export const StoreIcon = (p: P) => (
  <Base {...p}>
    <path d="M4 10v10h16V10" />
    <path d="M3 5.5 5 3h14l2 2.5v2a2.5 2.5 0 0 1-4.5 1.5A2.5 2.5 0 0 1 12 9a2.5 2.5 0 0 1-4.5 0A2.5 2.5 0 0 1 3 7.5Z" />
    <path d="M3 5.5h18" />
    <path d="M9.5 20v-5h5v5" />
  </Base>
)

export const MapIcon = (p: P) => (
  <Base {...p}>
    <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
    <path d="M15 5.764v15M9 3.236v15" />
  </Base>
)

export const StallIcon = (p: P) => (
  <Base {...p}>
    <path d="M4 9.5V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9.5" />
    <path d="M3 9.5C3 6 5 3.5 8 3.5h8c3 0 5 2.5 5 6Z" />
  </Base>
)

export const UserIcon = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4.5" />
    <path d="M20 21a8 8 0 0 0-16 0" />
  </Base>
)

export const PlusIcon = (p: P) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
)

export const MinusIcon = (p: P) => (
  <Base {...p}>
    <path d="M5 12h14" />
  </Base>
)
