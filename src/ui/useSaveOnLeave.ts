import { useEffect } from 'react'

export function useSaveOnLeave(saveNow: () => Promise<void>) {
  useEffect(() => {
    const save = () => void saveNow()
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', save)
    return () => {
      window.removeEventListener('pagehide', save)
      document.removeEventListener('visibilitychange', save)
      save()
    }
  }, [saveNow])
}
