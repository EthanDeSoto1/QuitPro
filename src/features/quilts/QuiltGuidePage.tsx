import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import { findQuilt, type Library, readLibrary, readSettings } from '../../data/database'
import {
  buildQuiltGuide,
  type QuiltBlockGuide,
  type QuiltCutGroup,
  type QuiltGuide,
} from '../../domain/quiltGuide'
import { type FabricNeed, planQuilt, type QuiltPlan } from '../../domain/quiltYardage'
import type { Quilt, Settings } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Diagram } from '../../ui/Diagram'
import { Fractions } from '../../ui/Fractions'
import { BackIcon } from '../../ui/icons'
import { shareFile } from '../../ui/shareFile'
import { showToast } from '../../ui/toasts'
import { FabricSwatch } from '../fabric/FabricSwatch'
import { GuideProblem } from '../guide/GuideProblem'
import { StepCard } from '../guide/StepCard'
import { describeSize } from './quiltLabels'
import { useQuiltPdf } from './useQuiltPdf'
import { backingText, battingText, bindingText, problemText, yardageLine } from './yardageText'

export function QuiltGuidePage() {
  const { quiltId = '' } = useParams()
  const loaded = useLiveQuery(
    async () => ({
      quilt: await findQuilt(quiltId).catch(() => null),
      library: await readLibrary(),
      settings: await readSettings(),
    }),
    [quiltId],
  )
  if (!loaded) return null
  if (!loaded.quilt) {
    return (
      <GuideLayout title="Quilt not found" backTo="/quilts">
        <p>It may have been deleted.</p>
      </GuideLayout>
    )
  }
  return <LoadedGuide {...loaded} quilt={loaded.quilt} />
}

type LoadedGuideProps = { quilt: Quilt; library: Library; settings: Settings }

function LoadedGuide({ quilt, library, settings }: LoadedGuideProps) {
  const name = quilt.name || 'Unnamed quilt'
  const size = describeSize(quilt)
  const { plan, details } = useMemo(() => {
    const newPlan = planQuilt(quilt, library, settings)
    const isWhole = newPlan.emptyPlaces === 0 && newPlan.unfinishedBlocks.length === 0
    return {
      plan: newPlan,
      details: isWhole
        ? {
            name,
            size,
            plan: newPlan,
            guide: buildQuiltGuide(quilt, library, newPlan),
            yardage: newPlan.needs.map(yardageLine),
            notes: [
              ...findWarnings(quilt, newPlan),
              `Binding: ${bindingText(newPlan)}`,
              `Backing: ${backingText(newPlan)}`,
              `Batting: ${battingText(newPlan)}`,
            ],
            paper: settings.paper,
          }
        : null,
    }
  }, [quilt, library, settings, name, size])
  const pdf = useQuiltPdf(details)

  const sharePdf = async () => {
    if (!pdf.file) return
    const result = await shareFile(pdf.file)
    if (result === 'downloaded') showToast('The PDF is in your downloads')
  }

  return (
    <GuideLayout title={name} backTo={`/quilts/${quilt.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">
          <Fractions>{`${size} finished`}</Fractions>
        </p>
        {details && (
          <Button tone="confirm" disabled={!pdf.file} onClick={() => void sharePdf()}>
            {pdf.hasFailed ? 'PDF failed' : 'Share PDF'}
          </Button>
        )}
      </div>
      <Warnings warnings={findWarnings(quilt, plan)} />
      <h2 className="mt-6 text-4xl">Fabric</h2>
      <NeedsTable needs={plan.needs} />
      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card title="Binding">
          {bindingText(plan)}
          {plan.binding.key === 'binding' && ' No fabric is chosen yet.'}
        </Card>
        <Card title="Backing">
          {backingText(plan)}
          {plan.backing.key === 'backing' && ' No fabric is chosen yet.'}
        </Card>
        <Card title="Batting">{battingText(plan)}</Card>
        <Card title="How this is worked out">
          {`Fabric that is ${settings.usableWidth / 8}" wide after trimming, with ${settings.extraPercent}% extra for the pieces. You can change both in Settings.`}
        </Card>
      </section>
      {details ? (
        <Instructions guide={details.guide} />
      ) : (
        <p className="mt-10">
          The cutting list and the sewing steps show here once every place in the quilt is filled.
        </p>
      )}
    </GuideLayout>
  )
}

function Instructions({ guide }: { guide: QuiltGuide }) {
  return (
    <>
      <h2 className="mt-10 text-4xl">Cut</h2>
      <p>
        <Fractions>{'This is for the whole quilt. Sizes include the ¼" seams.'}</Fractions>
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        {guide.cutGroups.map((group) => (
          <CutCard key={group.key} group={group} />
        ))}
      </div>

      <h2 className="mt-10 text-4xl">Make the blocks</h2>
      <ul className="mt-3 flex flex-col gap-4">
        {guide.blocks.map((block, index) => (
          <BlockSteps key={index} block={block} />
        ))}
      </ul>

      <h2 className="mt-10 text-4xl">Put the quilt together</h2>
      <ol className="mt-3 flex flex-col gap-4">
        {guide.steps.map((step, index) => (
          <StepCard key={step.id} step={step} number={index + 1} colors={guide.colors} />
        ))}
      </ol>
    </>
  )
}

function CutCard({ group }: { group: QuiltCutGroup }) {
  return (
    <div className="rounded-xl border border-ink/15 bg-white p-4">
      <h3 className="flex items-center gap-3 text-2xl">
        <FabricSwatch color={group.color} fabricId={group.key} />
        {group.name}
      </h3>
      <ul>
        {group.rows.map((row) => (
          <li key={row.id} className="border-t border-ink/10 py-2 first:border-t-0">
            <strong>{row.quantity}</strong>
            {row.id === 'applique' ? ' ' : ' at '}
            <strong>
              <Fractions>{row.size}</Fractions>
            </strong>
            {row.note && <span className="block text-base">{row.note}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

function BlockSteps({ block: { name, group, guide } }: { block: QuiltBlockGuide }) {
  const { block, quantity } = group
  const colors = new Map(block.slots.map((slot) => [slot.id, slot.color]))
  return (
    <li className="rounded-xl border border-ink/15 bg-white p-4">
      <details>
        <summary className="flex cursor-pointer items-center gap-4">
          {guide.status === 'ready' && (
            <Diagram frame={guide.picture} colors={colors} className="w-24 shrink-0" />
          )}
          <span className="min-w-0">
            <span className="block font-heading text-2xl font-bold break-words">{name}</span>
            <span>
              Make {quantity}. <span className="font-semibold underline">Show the steps</span>
            </span>
          </span>
        </summary>
        <div className="mt-4">
          {guide.status === 'ready' ? (
            <ol className="flex flex-col gap-4">
              {guide.steps.map((step, index) => (
                <StepCard key={step.id} step={step} number={index + 1} colors={colors} />
              ))}
            </ol>
          ) : (
            <GuideProblem problem={guide} block={block} colors={colors} />
          )}
        </div>
      </details>
    </li>
  )
}

type GuideLayoutProps = { title: string; backTo: string; children: ReactNode }

function GuideLayout({ title, backTo, children }: GuideLayoutProps) {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-4xl px-4 py-5 text-lg sm:px-8">
      <header className="mb-5 flex items-center gap-3">
        <Button className="px-0" aria-label="Go back" onClick={() => navigate(backTo)}>
          <BackIcon />
        </Button>
        <h1 className="min-w-0 text-4xl break-words">{title}</h1>
      </header>
      {children}
    </div>
  )
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-ink/15 bg-white p-4">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-1">
        {[children].flat().map((part, index) =>
          typeof part === 'string' ? <Fractions key={index}>{part}</Fractions> : null,
        )}
      </p>
    </div>
  )
}

function findWarnings(quilt: Quilt, plan: QuiltPlan): string[] {
  const { emptyPlaces, unfinishedBlocks, hasSidewaysBorders, needs } = plan
  return [
    emptyPlaces > 0 &&
      `${emptyPlaces} ${emptyPlaces === 1 ? 'place is' : 'places are'} still empty, so this is not the whole quilt yet.`,
    unfinishedBlocks.length > 0 &&
      `Not counted, because they have empty cells: ${unfinishedBlocks.join(', ')}.`,
    hasSidewaysBorders &&
      'A border fabric has an up and a down. Border strips are cut across the fabric, so the print will lie on its side along two edges.',
    quilt.status !== 'planning' &&
      'This quilt is past planning. If its fabric was already taken off what you own, the amounts to buy will look too high.',
    ...needs.map(problemText),
  ].filter((warning): warning is string => Boolean(warning))
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null
  return (
    <ul className="mt-4 grid gap-2 rounded-xl border border-rose bg-white p-4">
      {warnings.map((warning) => (
        <li key={warning}>
          <Fractions>{warning}</Fractions>
        </li>
      ))}
    </ul>
  )
}

const cellLook = 'p-3 max-sm:px-2 max-sm:text-base max-[22rem]:px-1 max-[22rem]:text-sm'

function NeedsTable({ needs }: { needs: FabricNeed[] }) {
  return (
    <table className="mt-3 w-full overflow-hidden rounded-xl border border-ink/15 bg-white text-left">
      <thead>
        <tr className="border-b border-ink/20">
          <th className={cellLook}>Fabric</th>
          <th className={cellLook}>Needed</th>
          <th className={cellLook}>Owned</th>
          <th className={cellLook}>Buy</th>
        </tr>
      </thead>
      <tbody>
        {needs.map(yardageLine).map(({ use, needed, owned, toBuy }) => (
          <tr key={use.key} className="border-b border-ink/10 last:border-b-0">
            <th className={`${cellLook} font-semibold`}>
              <span className="flex items-center gap-3 max-sm:gap-2">
                <FabricSwatch color={use.color} fabricId={use.fabricId} />
                <span className="min-w-0 wrap-anywhere">{use.name}</span>
              </span>
            </th>
            <td className={cellLook}>
              <Fractions>{needed}</Fractions>
            </td>
            <td className={`${cellLook} whitespace-nowrap`}>
              <Fractions>{owned}</Fractions>
            </td>
            <td className={`${cellLook} font-bold whitespace-nowrap`}>
              <Fractions>{toBuy}</Fractions>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
