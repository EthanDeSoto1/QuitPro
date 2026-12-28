import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../ui/Button'

function reloadWhenNewVersionTakesOver() {
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
    once: true,
  })
}

export function UpdateBanner() {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration>()
  const {
    needRefresh: [isUpdateReady, setIsUpdateReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (_url, newRegistration) => setRegistration(newRegistration),
  })

  useEffect(() => {
    if (!registration) return
    const checkForUpdate = () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => undefined)
    }
    document.addEventListener('visibilitychange', checkForUpdate)
    return () => document.removeEventListener('visibilitychange', checkForUpdate)
  }, [registration])

  if (!isUpdateReady) return null

  const installUpdate = () => {
    reloadWhenNewVersionTakesOver()
    void updateServiceWorker()
  }

  return (
    <section
      role="status"
      className="flex flex-wrap items-center gap-3 border-b border-sage bg-white px-5 py-3"
    >
      <p className="min-w-40 flex-1 font-semibold">Update available</p>
      <Button onClick={() => setIsUpdateReady(false)}>Later</Button>
      <Button tone="confirm" onClick={installUpdate}>
        Update now
      </Button>
    </section>
  )
}
