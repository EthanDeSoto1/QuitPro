import { useEffect, useState } from 'react'
import type { QuiltPdfDetails } from '../../pdf/quiltGuidePdf'

const BUILD_DELAY = 300

export function useQuiltPdf(details: QuiltPdfDetails | null) {
  const [result, setResult] = useState<{ file: File | null; hasFailed: boolean }>({
    file: null,
    hasFailed: false,
  })

  useEffect(() => {
    setResult({ file: null, hasFailed: false })
    if (!details) return
    let isCurrent = true
    const build = async () => {
      try {
        const { makeQuiltGuidePdf } = await import('../../pdf/quiltGuidePdf')
        const bytes = await makeQuiltGuidePdf(details)
        const safeName = details.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Quilt'
        const file = new File([bytes], `${safeName} guide.pdf`, { type: 'application/pdf' })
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
  }, [details])

  return result
}
