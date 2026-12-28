import { useEffect, useState } from 'react'
import { readSettings } from '../../data/database'
import type { GuideResult } from '../../domain/guide'
import type { SlotId } from '../../domain/types'

const BUILD_DELAY = 300

function fileNameFor(name: string): string {
  const safeName = name.replace(/[\\/:*?"<>|]/g, ' ').trim()
  return `${safeName || 'Block'} guide.pdf`
}

export function useGuidePdf(
  name: string | undefined,
  guide: GuideResult | undefined,
  colors: ReadonlyMap<SlotId, string> | undefined,
): { file: File | null; hasFailed: boolean } {
  const [result, setResult] = useState<{ file: File | null; hasFailed: boolean }>({
    file: null,
    hasFailed: false,
  })

  useEffect(() => {
    setResult({ file: null, hasFailed: false })
    if (!name || !colors || guide?.status !== 'ready') return
    let isCurrent = true
    const build = async () => {
      try {
        const { makeBlockGuidePdf } = await import('../../pdf/blockGuidePdf')
        const { paper } = await readSettings()
        const bytes = await makeBlockGuidePdf(name, guide, colors, paper)
        const file = new File([bytes], fileNameFor(name), { type: 'application/pdf' })
        if (isCurrent) setResult({ file, hasFailed: false })
      } catch {
        if (isCurrent) setResult({ file: null, hasFailed: true })
      }
    }
    const timer = setTimeout(() => void build(), BUILD_DELAY)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [name, guide, colors])

  return result
}
