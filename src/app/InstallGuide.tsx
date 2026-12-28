import { useState } from 'react'
import { Button } from '../ui/Button'
import { useIsEditorOpen } from './useIsEditorOpen'

function needsInstallGuide(): boolean {
  const isAppleTouchDevice =
    /iPad|iPhone/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  const isInstalled = window.matchMedia('(display-mode: standalone)').matches
  return isAppleTouchDevice && !isInstalled
}

export function InstallGuide() {
  const [isVisible, setIsVisible] = useState(needsInstallGuide)
  const isEditorOpen = useIsEditorOpen()
  if (!isVisible || isEditorOpen) return null

  return (
    <section
      aria-label="Install the app"
      className="flex flex-wrap items-center gap-3 border-b border-rose bg-white px-5 py-3"
    >
      <p className="min-w-60 flex-1">
        <strong>Install QuiltPro before you make anything.</strong> Tap Share, then Add to Home
        Screen, and open it from there. Designs made in the browser do not move to the installed app.
      </p>
      <Button onClick={() => setIsVisible(false)}>Not now</Button>
    </section>
  )
}
