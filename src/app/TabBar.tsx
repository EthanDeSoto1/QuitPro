import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { AppliqueIcon, BlocksIcon, FabricIcon, QuiltsIcon, SettingsIcon } from '../ui/icons'

type Tab = { path: string; label: string; icon: ReactNode }

const tabs: Tab[] = [
  { path: '/blocks', label: 'Blocks', icon: <BlocksIcon /> },
  { path: '/applique', label: 'Appliqué', icon: <AppliqueIcon /> },
  { path: '/quilts', label: 'Quilts', icon: <QuiltsIcon /> },
  { path: '/fabric', label: 'Fabric', icon: <FabricIcon /> },
  { path: '/settings', label: 'Settings', icon: <SettingsIcon /> },
]

const linkShape =
  'flex min-h-14 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold select-none lg:w-20 lg:flex-none lg:py-3 lg:text-sm'

export function TabBar() {
  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 gap-1 border-t border-ink/15 bg-linen-deep px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:flex-col lg:gap-2 lg:border-t-0 lg:border-r lg:pt-[max(1rem,env(safe-area-inset-top))] lg:pl-[max(0.5rem,env(safe-area-inset-left))]"
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.path}
          to={tab.path}
          className={({ isActive }) =>
            `${linkShape} ${isActive ? 'bg-linen shadow-[inset_0_-3px_0_var(--color-rose)]' : ''}`
          }
        >
          {tab.icon}
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
