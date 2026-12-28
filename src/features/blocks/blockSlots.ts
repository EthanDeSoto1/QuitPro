import type { BlockSlot, Fabric, PiecedBlock } from '../../domain/types'

export const MAX_SLOTS = 12

const startingLabels = ['Main', 'Background']
const startingColors = [
  '#B4535A',
  '#F7F1E3',
  '#3F6E8C',
  '#D9A441',
  '#6E835C',
  '#6E4470',
  '#F0B99B',
  '#27364F',
  '#7FBDB5',
  '#7A5236',
  '#B9A9D1',
  '#8B8985',
]

const letters = Array.from({ length: MAX_SLOTS }, (_, index) => String.fromCharCode(65 + index))

function makeSlot(index: number): BlockSlot {
  const id = letters[index]!
  return {
    id,
    label: startingLabels[index] ?? `Fabric ${id}`,
    defaultFabricId: null,
    color: startingColors[index]!,
  }
}

export function startingSlots(): BlockSlot[] {
  return [0, 1, 2].map(makeSlot)
}

export function nextSlot(slots: BlockSlot[]): BlockSlot | null {
  const usedIds = slots.map((slot) => slot.id)
  const index = letters.findIndex((letter) => !usedIds.includes(letter))
  return index === -1 ? null : makeSlot(index)
}

export function withFabricColors<T extends PiecedBlock>(block: T, fabrics: Fabric[]): T {
  const slots = block.slots.map((slot) => {
    const fabric = fabrics.find((candidate) => candidate.id === slot.defaultFabricId)
    return fabric ? { ...slot, color: fabric.color } : slot
  })
  return { ...block, slots }
}
