import type { ReactNode } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import type { BlockGuide } from '../../domain/guide'
import type { SlotId } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Diagram } from '../../ui/Diagram'
import { Fractions } from '../../ui/Fractions'
import { BackIcon } from '../../ui/icons'
import { useBlockGuide } from './useBlockGuide'
import { useTicks } from './useTicks'

export function SewingPage() {
  const { blockId = '' } = useParams()
  const { loaded, quantity } = useBlockGuide(blockId)
  if (!loaded) return null
  if (!loaded.block || loaded.guide.status !== 'ready') return <Navigate to={`/blocks/${blockId}/guide`} replace />
  return (
    <SewingList
      key={`${blockId}-${quantity}`}
      blockId={blockId}
      name={loaded.name}
      guide={loaded.guide}
      colors={loaded.colors}
    />
  )
}

type SewingListProps = {
  blockId: string
  name: string
  guide: BlockGuide
  colors: ReadonlyMap<SlotId, string>
}

function SewingList({ blockId, name, guide, colors }: SewingListProps) {
  const navigate = useNavigate()
  const { isTicked, toggle, clear } = useTicks(`ticks:${blockId}:${guide.quantity}`)

  const cuts = guide.cutGroups.flatMap((group) =>
    group.rows.map((row) => ({ ...row, name: group.name, color: group.color })),
  )
  const cutKeys = cuts.map((cut) => `${cut.id}:${cut.quantity}`)
  const stepKeys = guide.steps.map((step) => [step.id, step.title, ...step.lines].join('|'))
  const allKeys = [...cutKeys, ...stepKeys]
  const doneCount = allKeys.filter(isTicked).length

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 sm:px-8">
      <header className="sticky top-0 z-[1] -mx-4 flex flex-wrap items-center gap-3 border-b border-ink/15 bg-linen px-4 py-3 sm:-mx-8 sm:px-8">
        <Button
          className="px-0"
          aria-label="Back to the instructions"
          onClick={() => navigate(`/blocks/${blockId}/guide?blocks=${guide.quantity}`)}
        >
          <BackIcon />
        </Button>
        <h1 className="min-w-48 flex-1 text-4xl break-words">{name}</h1>
        <p role="status" className="text-xl font-semibold">
          {doneCount} of {allKeys.length} done
        </p>
        <Button disabled={doneCount === 0} onClick={clear}>
          Start over
        </Button>
      </header>

      <h2 className="mt-6 text-5xl">
        Cut{guide.quantity > 1 && ` for ${guide.quantity} blocks`}
      </h2>
      <ul className="mt-3 flex flex-col gap-3">
        {cuts.map((cut, index) => (
          <TickRow
            key={cut.id}
            isDone={isTicked(cutKeys[index]!)}
            onToggle={() => toggle(cutKeys[index]!)}
          >
            <span className="flex items-center gap-4">
              <span
                className="size-10 shrink-0 rounded border border-ink/30"
                style={{ backgroundColor: cut.color }}
              />
              <span>
                <strong>{cut.quantity}</strong> {cut.name} at{' '}
                <strong className="whitespace-nowrap">
                  <Fractions>{cut.size}</Fractions>
                </strong>
                {cut.note && <span className="block text-xl">{cut.note}</span>}
              </span>
            </span>
          </TickRow>
        ))}
      </ul>

      <h2 className="mt-10 text-5xl">Sew</h2>
      <ol className="mt-3 flex flex-col gap-3">
        {guide.steps.map((step, index) => (
          <TickRow
            key={step.id}
            isDone={isTicked(stepKeys[index]!)}
            onToggle={() => toggle(stepKeys[index]!)}
          >
            <strong className="block">
              <Fractions>{`${index + 1}. ${step.title}`}</Fractions>
            </strong>
            {step.lines.map((line) => (
              <span key={line} className="mt-2 block">
                <Fractions>{line}</Fractions>
              </span>
            ))}
            <span className="mt-4 flex flex-wrap items-center gap-6">
              {step.frames.map((frame, frameIndex) => (
                <Diagram key={frameIndex} frame={frame} colors={colors} className="h-40 max-w-full" />
              ))}
            </span>
          </TickRow>
        ))}
      </ol>
    </div>
  )
}

type TickRowProps = { isDone: boolean; onToggle: () => void; children: ReactNode }

function TickRow({ isDone, onToggle, children }: TickRowProps) {
  return (
    <li>
      <label
        className={`flex cursor-pointer items-start gap-5 rounded-xl border p-5 text-2xl leading-snug ${isDone ? 'border-sage bg-[#e9eee3]' : 'border-ink/15 bg-white'}`}
      >
        <input
          type="checkbox"
          checked={isDone}
          onChange={onToggle}
          className="mt-0.5 size-9 shrink-0 accent-sage"
        />
        <span className="min-w-0 flex-1">{children}</span>
      </label>
    </li>
  )
}
