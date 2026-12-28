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

export function BackIcon() {
  return (
    <Icon>
      <path d="M14 5l-7 7 7 7" />
    </Icon>
  )
}

export function UndoIcon() {
  return (
    <Icon>
      <path d="M8 5L4 9l4 4" />
      <path d="M4 9h10a5.5 5.5 0 0 1 0 11h-4" />
    </Icon>
  )
}

export function RedoIcon() {
  return (
    <Icon>
      <path d="M16 5l4 4-4 4" />
      <path d="M20 9H10a5.5 5.5 0 0 0 0 11h4" />
    </Icon>
  )
}

export function PlaceIcon() {
  return (
    <Icon>
      <path d="M5 5h14v14H5z" />
      <path d="M12 9v6M9 12h6" />
    </Icon>
  )
}

export function PaintIcon() {
  return (
    <Icon>
      <path d="M12 3.5c3.5 4.2 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.8 5.5-10z" />
    </Icon>
  )
}

export function EraseIcon() {
  return (
    <Icon>
      <path d="M4 15l9-10 7 6-7.5 8.5H8z" />
      <path d="M8.5 10l7 6.2" />
    </Icon>
  )
}

export function RotateIcon() {
  return (
    <Icon>
      <path d="M19 12a7 7 0 1 1-2.5-5.4" />
      <path d="M17 2.5v4.5h-4.5" />
    </Icon>
  )
}

export function FlipIcon() {
  return (
    <Icon>
      <path d="M12 3v18" strokeDasharray="2.5 2.5" />
      <path d="M9 7v10H3zM15 7v10h6z" />
    </Icon>
  )
}

export function FillRowIcon() {
  return (
    <Icon>
      <path d="M3 8.5h18v7H3z" />
      <path d="M9 8.5v7M15 8.5v7" />
    </Icon>
  )
}

export function DrawIcon() {
  return (
    <Icon>
      <path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z" />
      <path d="M14 6.5l3.5 3.5" />
    </Icon>
  )
}

export function SelectIcon() {
  return (
    <Icon>
      <path d="M6 3.5l12.5 9-5.8 1L9.6 19z" />
    </Icon>
  )
}

export function PointsIcon() {
  return (
    <Icon>
      <path d="M5 17C5 8 11 6 17.5 6" />
      <path d="M3 15.5h4v4H3zM16 4h4v4h-4z" />
    </Icon>
  )
}

export function HoleIcon() {
  return (
    <Icon>
      <path d="M4 4h16v16H4z" />
      <circle cx="12" cy="12" r="3.8" strokeDasharray="2.4 2" />
    </Icon>
  )
}
