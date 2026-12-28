import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import { findQuilt, readLibrary, readSettings } from '../../data/database'
import { type FabricNeed, planQuilt, type QuiltPlan } from '../../domain/quiltYardage'
import type { Quilt } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Fractions } from '../../ui/Fractions'
import { BackIcon } from '../../ui/icons'
import { FabricSwatch } from '../fabric/FabricSwatch'
import { describeSize } from './quiltLabels'
import {
  backingText,
  battingText,
  bindingText,
  neededText,
  problemText,
  yardsText,
} from './yardageText'

export function YardagePage() {
  const { quiltId = '' } = useParams()
  const loaded = useLiveQuery(
    async () => ({
      quilt: await findQuilt(quiltId).catch(() => null),
      library: await readLibrary(),
      settings: await readSettings(),
    }),
    [quiltId],
  )
  const plan = useMemo(
    () => (loaded?.quilt ? planQuilt(loaded.quilt, loaded.library, loaded.settings) : null),
    [loaded],
  )

  if (!loaded) return null
  if (!loaded.quilt || !plan) {
    return (
      <YardageLayout title="Quilt not found" backTo="/quilts">
        <p>It may have been deleted.</p>
      </YardageLayout>
    )
  }
  const { quilt, settings } = loaded
  return (
    <YardageLayout title={quilt.name || 'Unnamed quilt'} backTo={`/quilts/${quilt.id}`}>
      <Warnings quilt={quilt} plan={plan} />
      <NeedsTable needs={plan.needs} />
      <section className="mt-8 grid gap-4 sm:grid-cols-2">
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
    </YardageLayout>
  )
}

type YardageLayoutProps = { title: string; backTo: string; children: ReactNode }

function YardageLayout({ title, backTo, children }: YardageLayoutProps) {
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

function Warnings({ quilt, plan }: { quilt: Quilt; plan: QuiltPlan }) {
  const { emptyPlaces, unfinishedBlocks, hasSidewaysBorders, needs } = plan
  const warnings = [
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

  return (
    <>
      <p className="font-semibold">
        <Fractions>{`${describeSize(quilt)} finished`}</Fractions>
      </p>
      {warnings.length > 0 && (
        <ul className="mt-4 grid gap-2 rounded-xl border border-rose bg-white p-4">
          {warnings.map((warning) => (
            <li key={warning}>
              <Fractions>{warning}</Fractions>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

const cellLook = 'p-3 max-sm:px-2 max-sm:text-base'

function NeedsTable({ needs }: { needs: FabricNeed[] }) {
  return (
    <table className="mt-6 w-full overflow-hidden rounded-xl border border-ink/15 bg-white text-left">
      <thead>
        <tr className="border-b border-ink/20">
          <th className={cellLook}>Fabric</th>
          <th className={cellLook}>Needed</th>
          <th className={cellLook}>Owned</th>
          <th className={cellLook}>Buy</th>
        </tr>
      </thead>
      <tbody>
        {needs.map(({ use, needed, owned, toBuy }) => (
          <tr key={use.key} className="border-b border-ink/10 last:border-b-0">
            <th className={`${cellLook} font-semibold`}>
              <span className="flex items-center gap-3 max-sm:gap-2">
                <FabricSwatch color={use.color} fabricId={use.fabricId} />
                <span className="min-w-0 break-words">{use.name}</span>
              </span>
            </th>
            <td className={cellLook}>
              <Fractions>{neededText(needed)}</Fractions>
            </td>
            <td className={`${cellLook} whitespace-nowrap`}>
              <Fractions>{yardsText(owned)}</Fractions>
            </td>
            <td className={`${cellLook} font-bold whitespace-nowrap`}>
              <Fractions>{toBuy === null ? '?' : toBuy === 0 ? 'Nothing' : yardsText(toBuy)}</Fractions>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
