import type { ReactNode } from 'react'

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

export function BlocksIcon() {
  return (
    <Icon>
      <path d="M4 4h16v16H4z" />
      <path d="M12 4v16M4 12h16" />
      <path d="M4 12l8-8M12 20l8-8" />
    </Icon>
  )
}

export function AppliqueIcon() {
  return (
    <Icon>
      <path d="M12 20C6 16 4 12.5 4 9.3a4 4 0 0 1 8-1.3 4 4 0 0 1 8 1.3c0 3.2-2 6.7-8 10.7z" />
      <path d="M12 16.5C9 14.3 7.5 12 7.5 9.7" strokeDasharray="1.5 2.5" />
    </Icon>
  )
}

export function QuiltsIcon() {
  return (
    <Icon>
      <path d="M3 3h18v18H3z" />
      <path d="M6.5 6.5h11v11h-11z" />
      <path d="M12 6.5v11M6.5 12h11" />
    </Icon>
  )
}

export function FabricIcon() {
  return (
    <Icon>
      <path d="M4 7l8-4 8 4-8 4z" />
      <path d="M4 12l8 4 8-4M4 17l8 4 8-4" />
      <path d="M4 7v10M20 7v10" />
    </Icon>
  )
}

export function SettingsIcon() {
  return (
    <Icon>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </Icon>
  )
}
