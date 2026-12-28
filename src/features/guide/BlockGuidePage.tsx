import type { ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { BlockGuide, GuideStep } from '../../domain/guide'
import type { SlotId } from '../../domain/types'
import { formatInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Diagram } from '../../ui/Diagram'
import { Fractions } from '../../ui/Fractions'
import { BackIcon } from '../../ui/icons'
import { shareFile } from '../../ui/shareFile'
import { showToast } from '../../ui/toasts'
import { GuideProblem } from './GuideProblem'
import { QuantityField } from './QuantityField'
import { useBlockGuide } from './useBlockGuide'
import { useGuidePdf } from './useGuidePdf'

type SlotColors = ReadonlyMap<SlotId, string>

export function BlockGuidePage() {
  const { blockId = '' } = useParams()
  const navigate = useNavigate()
  const { loaded, quantity, setQuantity } = useBlockGuide(blockId)
  const pdf = useGuidePdf(loaded?.name, loaded?.guide, loaded?.colors)

  if (!loaded) return null
  if (!loaded.block) {
    return (
      <GuideLayout title="Block not found" onBack={() => navigate('/blocks')}>
        <p>It may have been deleted.</p>
      </GuideLayout>
    )
  }

  const { block, name, colors, guide } = loaded
  const goBack = () => navigate(`/blocks/${block.id}`)
  if (guide.status !== 'ready') {
    return (
      <GuideLayout title={name} onBack={goBack}>
        <GuideProblem problem={guide} block={block} colors={colors} />
      </GuideLayout>
    )
  }

  const sharePdf = async () => {
    if (!pdf.file) return
    const result = await shareFile(pdf.file)
    if (result === 'downloaded') showToast('The PDF is in your downloads')
  }

  return (
    <GuideLayout title={name} onBack={goBack}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <QuantityField quantity={quantity} onChange={setQuantity} />
        <div className="flex flex-wrap gap-3">
          <Button disabled={!pdf.file} onClick={() => void sharePdf()}>
            {pdf.hasFailed ? 'PDF failed' : 'Share PDF'}
          </Button>
          <Button
            tone="confirm"
            onClick={() => navigate(`/blocks/${block.id}/sew?blocks=${quantity}`)}
          >
            Start sewing
          </Button>
        </div>
      </div>

      <Overview guide={guide} name={name} colors={colors} />
      <CuttingList guide={guide} />

      <h2 className="mt-10 text-4xl">Sew</h2>
      <ol className="mt-3 flex flex-col gap-4">
        {guide.steps.map((step, index) => (
          <StepCard key={step.id} step={step} number={index + 1} colors={colors} />
        ))}
      </ol>
    </GuideLayout>
  )
}

type GuideLayoutProps = { title: string; onBack: () => void; children: ReactNode }

function GuideLayout({ title, onBack, children }: GuideLayoutProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-5 text-lg sm:px-8">
      <header className="mb-5 flex items-center gap-3">
        <Button className="px-0" aria-label="Back to the block" onClick={onBack}>
          <BackIcon />
        </Button>
        <h1 className="min-w-0 text-4xl break-words">{title}</h1>
      </header>
      {children}
    </div>
  )
}

function Overview(props: { guide: BlockGuide; name: string; colors: SlotColors }) {
  const { guide, name, colors } = props
  return (
    <section className="mt-6 grid items-center gap-6 rounded-xl border border-ink/15 bg-white p-5 sm:grid-cols-2">
      <Diagram frame={guide.picture} colors={colors} label={`Finished ${name}`} />
      <div>
        <p>
          <strong>
            <Fractions>{formatInches(guide.finishedSize)}</Fractions>
          </strong>{' '}
          finished
        </p>
        <p>
          <strong>
            <Fractions>{formatInches(guide.unfinishedSize)}</Fractions>
          </strong>{' '}
          before it is sewn into a quilt
        </p>
        <h2 className="mt-4 text-2xl">Fabrics</h2>
        <ul className="mt-1">
          {guide.cutGroups.map((group) => (
            <li key={group.slotId} className="flex items-center gap-3 py-1">
              <Swatch color={group.color} />
              <strong>{group.slotId}</strong> {group.name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function CuttingList({ guide }: { guide: BlockGuide }) {
  return (
    <section aria-labelledby="cutting-title" className="mt-10">
      <h2 id="cutting-title" className="text-4xl">
        Cut
      </h2>
      <p>
        <Fractions>{`${guide.totalPieces} pieces in all. Sizes include the ¼" seams.`}</Fractions>
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {guide.cutGroups.map((group) => (
          <div key={group.slotId} className="rounded-xl border border-ink/15 bg-white p-4">
            <h3 className="flex items-center gap-3 text-2xl">
              <Swatch color={group.color} />
              {group.slotId} · {group.name}
            </h3>
            <ul>
              {group.rows.map((row) => (
                <li key={row.id} className="border-t border-ink/10 py-2 first:border-t-0">
                  <strong>{row.quantity}</strong> at{' '}
                  <strong>
                    <Fractions>{row.size}</Fractions>
                  </strong>
                  {row.note && <span className="block text-base">{row.note}</span>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      className="size-7 shrink-0 rounded border border-ink/30"
      style={{ backgroundColor: color }}
    />
  )
}

type StepCardProps = { step: GuideStep; number: number; colors: SlotColors }

function StepCard({ step, number, colors }: StepCardProps) {
  return (
    <li className="rounded-xl border border-ink/15 bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="font-body text-xl">
            <Fractions>{`${number}. ${step.title}`}</Fractions>
          </h3>
          {step.lines.map((line) => (
            <p key={line} className="mt-1">
              <Fractions>{line}</Fractions>
            </p>
          ))}
        </div>
        {step.location && (
          <Diagram
            frame={step.location}
            colors={colors}
            label="Where it goes in the block"
            className="w-20 shrink-0"
          />
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-6">
        {step.frames.map((frame, index) => (
          <Diagram key={index} frame={frame} colors={colors} className="h-32 max-w-full" />
        ))}
      </div>
    </li>
  )
}
