import { useEffect, useState } from 'react'

export type StorageProtection = 'checking' | 'protected' | 'notProtected' | 'unavailable'

async function requestProtection(): Promise<StorageProtection> {
  if (!navigator.storage?.persist) return 'unavailable'
  try {
    const isProtected = (await navigator.storage.persisted()) || (await navigator.storage.persist())
    return isProtected ? 'protected' : 'notProtected'
  } catch {
    return 'unavailable'
  }
}

export function useStorageProtection(): StorageProtection {
  const [protection, setProtection] = useState<StorageProtection>('checking')

  useEffect(() => {
    void requestProtection().then(setProtection)
  }, [])

  return protection
}
