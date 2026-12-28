import { useState } from 'react'
import type { Library } from '../../data/database'
import { type FabricUse, fabricsInQuilt, swapFabric } from '../../domain/quiltEditing'
import type { Quilt } from '../../domain/types'
import { Button } from '../../ui/Button'
import { FabricField, pickableFabrics } from '../fabric/FabricField'
import { FabricPicker } from '../fabric/FabricPicker'
import { FabricSwatch } from '../fabric/FabricSwatch'

type FabricsPanelProps = {
  quilt: Quilt
  library: Library
  onChange: (edit: (quilt: Quilt) => Quilt) => void
  onSeeYardage: () => void
}

export function FabricsPanel({ quilt, library, onChange, onSeeYardage }: FabricsPanelProps) {
  const [swapped, setSwapped] = useState<FabricUse | null>(null)
  const { blocks, fabrics, designs } = library
  const uses = fabricsInQuilt(quilt, blocks, fabrics, designs)

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h2 className="text-2xl">In this quilt</h2>
        <p className="text-sm">
          {uses.length === 0
            ? 'Fabrics show here once the quilt has blocks.'
            : 'Tap a fabric to swap it everywhere in the quilt.'}
        </p>
        <div role="group" aria-label="Fabrics in this quilt" className="mt-2 grid gap-2">
          {uses.map((use) => (
            <Button
              key={use.key}
              className="w-full !justify-start px-2"
              onClick={() => setSwapped(use)}
            >
              <FabricSwatch color={use.color} fabricId={use.fabricId} />
              <span className="min-w-0 flex-1 truncate text-left">{use.name}</span>
              <span className="text-sm font-normal">Swap</span>
            </Button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-2xl">Edges and back</h2>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <FabricField
            label="Binding"
            fabricId={quilt.bindingFabricId}
            allFabrics={fabrics}
            onChange={(bindingFabricId) =>
              onChange((current) => ({ ...current, bindingFabricId }))
            }
          />
          <FabricField
            label="Backing"
            fabricId={quilt.backingFabricId}
            allFabrics={fabrics}
            onChange={(backingFabricId) =>
              onChange((current) => ({ ...current, backingFabricId }))
            }
          />
        </div>
      </section>

      <Button onClick={onSeeYardage}>See how much fabric to buy</Button>

      {swapped && (
        <FabricPicker
          title={`Swap ${swapped.name}`}
          fabrics={pickableFabrics(fabrics).filter((fabric) => fabric.id !== swapped.fabricId)}
          onPick={(fabricId) => {
            onChange((current) => swapFabric(current, swapped.key, fabricId, blocks, fabrics, designs))
            setSwapped(null)
          }}
          onClose={() => setSwapped(null)}
        />
      )}
    </div>
  )
}
