import { useEffect, useState } from 'react'
import type { PlacementGuide, Template } from '../../domain/templates'
import type { PrintDirection, SlotId } from '../../domain/types'

const BUILD_DELAY = 300

type TemplatePdfs = { templates: File | null; guide: File | null; hasFailed: boolean }

type PdfDetails = {
  title: string
  templates: Template[]
  guide: PlacementGuide
  direction: PrintDirection
  paper: 'letter' | 'a4'
  correction: number
  slotNames: ReadonlyMap<SlotId, string>
}

const nothing: TemplatePdfs = { templates: null, guide: null, hasFailed: false }

export function useTemplatePdfs(details: PdfDetails | null): TemplatePdfs {
  const [result, setResult] = useState(nothing)

  useEffect(() => {
    setResult(nothing)
    if (!details) return
    let isCurrent = true
    const build = async () => {
      const { title, templates, guide, direction } = details
      const toFile = (bytes: Uint8Array<ArrayBuffer>, kind: string) => {
        const safeName = title.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Appliqué'
        return new File([bytes], `${safeName} ${kind}.pdf`, { type: 'application/pdf' })
      }
      try {
        const { makePlacementGuidePdf, makeTemplatesPdf } = await import('../../pdf/templatePdf')
        const files = {
          templates: toFile(await makeTemplatesPdf(templates, direction, details), 'templates'),
          guide: toFile(await makePlacementGuidePdf(guide, details), 'placement guide'),
        }
        if (isCurrent) setResult({ ...files, hasFailed: false })
      } catch {
        if (isCurrent) setResult({ ...nothing, hasFailed: true })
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
