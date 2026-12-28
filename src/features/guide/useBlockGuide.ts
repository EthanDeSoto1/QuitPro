import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { findBlock, listFabrics, readLibrary } from '../../data/database'
import { buildBlockGuide } from '../../domain/guide'
import { withFabricColors } from '../blocks/blockSlots'

export const MAX_BLOCKS = 500

function readQuantity(text: string | null): number {
  const quantity = Number(text)
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_BLOCKS ? quantity : 1
}

export function useBlockGuide(blockId: string) {
  const [params, setParams] = useSearchParams()
  const quantity = readQuantity(params.get('blocks'))
  const saved = useLiveQuery(
    async () => ({
      block: await findBlock(blockId),
      fabrics: await listFabrics(),
      designs: (await readLibrary()).designs,
    }),
    [blockId],
  )

  const loaded = useMemo(() => {
    if (!saved) return null
    if (!saved.block) return { block: null }
    const block = withFabricColors(saved.block, saved.fabrics)
    const directionalFabrics = new Set(
      saved.fabrics.filter((fabric) => fabric.directional).map((fabric) => fabric.id),
    )
    const directionalSlots = block.slots.filter(
      (slot) => slot.defaultFabricId && directionalFabrics.has(slot.defaultFabricId),
    )
    return {
      block,
      name: block.name || 'Unnamed block',
      colors: new Map(block.slots.map((slot) => [slot.id, slot.color])),
      guide: buildBlockGuide(
        block,
        quantity,
        new Set(directionalSlots.map((slot) => slot.id)),
        saved.designs,
      ),
    }
  }, [saved, quantity])

  const setQuantity = (changed: number) =>
    setParams({ blocks: String(changed) }, { replace: true })

  return { loaded, quantity, setQuantity }
}
