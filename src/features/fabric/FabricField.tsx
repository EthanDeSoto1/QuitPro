import { useState } from 'react'
import type { Fabric, FabricId } from '../../domain/types'
import { Button } from '../../ui/Button'
import { FabricPicker } from './FabricPicker'
import { FabricSwatch } from './FabricSwatch'

type FabricFieldProps = {
  label: string
  fabricId: FabricId | null
  ownColor?: string
  allFabrics: ReadonlyMap<FabricId, Fabric>
  onChange: (fabricId: FabricId) => void
}

export function FabricField(props: FabricFieldProps) {
  const { label, fabricId, ownColor, allFabrics, onChange } = props
  const [isPicking, setIsPicking] = useState(false)
  const fabric = allFabrics.get(fabricId ?? '')

  return (
    <div>
      <span className="block font-semibold">{label}</span>
      <Button
        aria-label={`${label}: ${fabric?.name ?? 'not chosen'}`}
        className="mt-1 w-full !justify-start px-2"
        onClick={() => setIsPicking(true)}
      >
        <FabricSwatch color={fabric?.color ?? ownColor} fabricId={fabricId} />
        <span className="truncate">{fabric?.name ?? 'Choose'}</span>
      </Button>
      {isPicking && (
        <FabricPicker
          title={label}
          fabrics={pickableFabrics(allFabrics)}
          chosenId={fabricId}
          onPick={(chosenId) => {
            onChange(chosenId)
            setIsPicking(false)
          }}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  )
}

export function pickableFabrics(allFabrics: ReadonlyMap<FabricId, Fabric>): Fabric[] {
  return [...allFabrics.values()]
    .filter((fabric) => fabric.deletedAt === null)
    .sort((a, b) => a.name.localeCompare(b.name))
}
