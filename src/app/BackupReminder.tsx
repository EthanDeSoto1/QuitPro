import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { needsBackupReminder } from '../data/backup'
import { readAllData } from '../data/restore'
import { Button } from '../ui/Button'
import { useIsEditorOpen } from './useIsEditorOpen'

async function isBackupDue(): Promise<boolean> {
  const { blocks, fabrics, quilts, settings } = await readAllData()
  return needsBackupReminder([...blocks, ...fabrics, ...quilts], settings.lastBackupAt, new Date())
}

export function BackupReminder() {
  const [isHidden, setIsHidden] = useState(false)
  const isDue = useLiveQuery(isBackupDue)
  const isEditorOpen = useIsEditorOpen()
  const { pathname } = useLocation()

  if (!isDue || isHidden || isEditorOpen || pathname === '/settings') return null

  return (
    <section
      aria-label="Backup reminder"
      className="flex flex-wrap items-center gap-3 border-b border-rose bg-white px-5 py-3"
    >
      <p className="min-w-60 flex-1">
        <strong>Your newest work is not backed up.</strong> It has been more than two weeks.
      </p>
      <Button onClick={() => setIsHidden(true)}>Not now</Button>
      <Link
        to="/settings"
        className="inline-flex min-h-11 items-center rounded-xl border border-sage bg-sage px-4 text-xl font-bold text-white"
      >
        Back up
      </Link>
    </section>
  )
}
