import { useState } from 'react'

function readTicks(key: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved) ? saved.filter((tick) => typeof tick === 'string') : []
  } catch {
    return []
  }
}

function saveTicks(key: string, ticks: string[]) {
  try {
    if (ticks.length === 0) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(ticks))
  } catch {
    return
  }
}

export function useTicks(key: string) {
  const [ticks, setTicks] = useState(() => readTicks(key))

  const change = (changed: string[]) => {
    setTicks(changed)
    saveTicks(key, changed)
  }

  return {
    isTicked: (item: string) => ticks.includes(item),
    toggle: (item: string) =>
      change(ticks.includes(item) ? ticks.filter((tick) => tick !== item) : [...ticks, item]),
    clear: () => change([]),
  }
}
