import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { changeSettings, findDesign, readSettings } from '../../data/database'
import { makePlacementGuide, makeTemplates, printArea } from '../../domain/templates'
import type { AppliqueDesign, PrintDirection, Settings } from '../../domain/types'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import { BackIcon } from '../../ui/icons'
import { SelectField } from '../../ui/SelectField'
import { Stepper } from '../../ui/Stepper'
import { shareFile } from '../../ui/shareFile'
import { showToast } from '../../ui/toasts'
import { DesignNotFound } from './DesignEditorPage'
import { slotName } from './designSlots'
import { PrinterCheck } from './PrinterCheck'
import { TemplatePages } from './TemplatePages'
import { useTemplatePdfs } from './useTemplatePdfs'

const MAX_COPIES = 200
const SMALLEST_WIDTH = 0.5
const LARGEST_WIDTH = 200

const directions: { direction: PrintDirection; label: string; hint: string }[] = [
  {
    direction: 'mirrored',
    label: 'Mirrored',
    hint: 'I trace onto the back of the fabric or onto fusible web paper.',
  },
  {
    direction: 'notMirrored',
    label: 'Not mirrored',
    hint: 'I pin or tape the paper to the front of the fabric.',
  },
]

export function DesignPrintPage() {
  const { designId = '' } = useParams()
  const loaded = useLiveQuery(
    async () => ({
      design: (await findDesign(designId).catch(() => null)) ?? null,
      settings: await readSettings(),
    }),
    [designId],
  )
  if (!loaded) return null
  if (!loaded.design) return <DesignNotFound />
  return <DesignPrint design={loaded.design} settings={loaded.settings} />
}

function DesignPrint({ design, settings }: { design: AppliqueDesign; settings: Settings }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [copies, setCopies] = useState(1)
  const [scale, setScale] = useState(() => {
    const wanted = Number(searchParams.get('scale'))
    return wanted > 0 && wanted * design.width <= LARGEST_WIDTH ? wanted : 1
  })
  const flipped = searchParams.get('flipped') === 'yes'
  const { printDirection: direction, paper, printerCorrection: correction } = settings
  const title = design.name.trim() || 'Unnamed design'

  const details = useMemo(() => {
    if (!direction || design.pieces.length === 0) return null
    const options = { scale, flipped, direction, copies }
    return {
      title,
      direction,
      paper,
      correction,
      templates: makeTemplates(design, options).templates,
      guide: makePlacementGuide(design, options),
      slotNames: new Map(design.slots.map((slot) => [slot.id, slotName(slot)])),
    }
  }, [design, title, scale, flipped, direction, copies, paper, correction])
  const pdfs = useTemplatePdfs(details)

  const goBack = () => {
    const hasPreviousPage = window.history.state?.idx > 0
    void (hasPreviousPage ? navigate(-1) : navigate(`/applique/${design.id}`))
  }

  const share = async (file: File | null) => {
    if (!file) return
    const result = await shareFile(file)
    if (result === 'downloaded') showToast('The PDF is in your downloads')
  }

  const layout = (children: ReactNode) => (
    <div className="mx-auto max-w-4xl px-4 py-5 text-lg sm:px-8">
      <header className="mb-5 flex items-center gap-3">
        <Button className="px-0" aria-label="Go back" onClick={goBack}>
          <BackIcon />
        </Button>
        <h1 className="min-w-0 text-4xl break-words">Print {title}</h1>
      </header>
      {children}
    </div>
  )

  if (design.pieces.length === 0) return layout(<p>Draw a shape first, then print it.</p>)

  const directionChoices = (
    <section>
      <h2 className="text-2xl">How do you use the paper?</h2>
      <div role="group" aria-label="Print direction" className="mt-2 grid gap-3 sm:grid-cols-2">
        {directions.map((choice) => (
          <button
            key={choice.direction}
            type="button"
            aria-pressed={direction === choice.direction}
            className={`rounded-xl border p-4 text-left ${direction === choice.direction ? 'border-2 border-rose bg-white' : 'border-ink/30 bg-white'}`}
            onClick={() => void changeSettings({ printDirection: choice.direction })}
          >
            <span className="block font-semibold">{choice.hint}</span>
            <span className="text-base">{choice.label}</span>
          </button>
        ))}
      </div>
    </section>
  )

  if (!details) return layout(directionChoices)

  return layout(
    <div className="flex flex-col gap-8">
      <section aria-labelledby="preview-title">
        <h2 id="preview-title" className="text-2xl">
          Templates: {directions.find((choice) => choice.direction === direction)!.label}
        </h2>
        <p className="mb-3 text-base">
          Cut on the drawn line. A dashed line is an edge that another piece covers.
          {flipped && ' This design is flipped where you placed it, and that is included.'}
        </p>
        <TemplatePages templates={details.templates} area={printArea(paper, correction)} />
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <InchesField
          label="Design width"
          value={design.width * scale}
          min={SMALLEST_WIDTH}
          max={LARGEST_WIDTH}
          onChange={(width) => setScale(width / design.width)}
        />
        <SelectField
          label="Paper"
          value={paper}
          options={[
            { value: 'letter', label: 'US Letter' },
            { value: 'a4', label: 'A4' },
          ]}
          onChange={(chosen) => void changeSettings({ paper: chosen })}
        />
        <Stepper
          label="Copies to make"
          value={String(copies)}
          onLess={copies > 1 ? () => setCopies(copies - 1) : null}
          onMore={copies < MAX_COPIES ? () => setCopies(copies + 1) : null}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <Button tone="confirm" disabled={!pdfs.templates} onClick={() => void share(pdfs.templates)}>
          {pdfs.hasFailed ? 'PDF failed' : 'Share templates'}
        </Button>
        <Button disabled={!pdfs.guide} onClick={() => void share(pdfs.guide)}>
          Share placement guide
        </Button>
      </div>

      <PrinterCheck correction={correction} />
      {directionChoices}
    </div>,
  )
}
