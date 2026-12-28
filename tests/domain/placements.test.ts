import { describe, expect, it } from 'vitest'
import { newAppliqueDesign, newBlock, newQuilt, newSolidFabric } from '../../src/data/records'
import {
  addDesignToBlock,
  movePlacementLayer,
  newPlacement,
  placementAt,
  removePlacement,
} from '../../src/domain/applique'
import { makeShape } from '../../src/domain/appliqueShapes'
import { isSlotUsed } from '../../src/domain/editing'
import { buildBlockGuide } from '../../src/domain/guide'
import {
  fabricsInQuilt,
  quiltUsesFabric,
  slotsInUse,
  swapFabric,
} from '../../src/domain/quiltEditing'
import { inches } from '../../src/domain/units'
import { nextSlot } from '../../src/features/blocks/blockSlots'
import { sawtoothStar } from '../golden/sawtoothStar'

let count = 0
const makeId = () => `piece-${(count += 1)}`

function circleDesign() {
  const design = newAppliqueDesign('Dot', { width: 10, height: 10 })
  const slot = design.slots[0]!.id
  return {
    ...design,
    slots: [{ id: slot, label: 'Dot red', color: '#AA0011' }],
    pieces: [makeShape('circle', { x: 5, y: 5 }, slot, makeId)],
  }
}

describe('placing appliqué on a block', () => {
  it('adds a fabric for a color the block does not have and centers the design', () => {
    const block = newBlock('Star', sawtoothStar)
    const design = circleDesign()
    const changed = addDesignToBlock(block, design, 5, 'one', nextSlot)
    const placement = changed.applique[0]!
    const slotId = placement.slotFabrics[design.slots[0]!.id]!
    expect(changed.slots).toHaveLength(block.slots.length + 1)
    expect(changed.slots.find((slot) => slot.id === slotId)?.color).toBe('#AA0011')
    expect(placement.scale).toBe(0.5)
    expect(placement.x).toBe((block.gridSize * block.cell) / 16)
    expect(isSlotUsed(changed, slotId)).toBe(true)
    expect(slotsInUse(changed)).toContain(slotId)
  })

  it('reuses the fabric when the same design is added again', () => {
    const design = circleDesign()
    const once = addDesignToBlock(newBlock('Star', sawtoothStar), design, 5, 'one', nextSlot)
    const twice = addDesignToBlock(once, design, 5, 'two', nextSlot)
    expect(twice.slots).toEqual(once.slots)
    expect(movePlacementLayer(twice, 'one', 1).applique.map(({ id }) => id)).toEqual([
      'two',
      'one',
    ])
    expect(movePlacementLayer(twice, 'two', 1)).toBe(twice)
    expect(removePlacement(twice, 'one').applique.map(({ id }) => id)).toEqual(['two'])
  })

  it('ends the block instructions with an appliqué step', () => {
    const design = circleDesign()
    const placed = addDesignToBlock(newBlock('Star', sawtoothStar), design, 5, 'one', nextSlot)
    const guide = buildBlockGuide(placed, 1, new Set(), new Map([[design.id, design]]))
    if (guide.status !== 'ready') throw new Error('The guide is not ready')
    const last = guide.steps.at(-1)!
    expect(last.id).toBe('applique')
    expect(last.lines[0]).toContain('Dot')
  })
})

describe('placing appliqué on a quilt', () => {
  it('counts and swaps the fabrics of the design', () => {
    const design = circleDesign()
    const designs = new Map([[design.id, design]])
    const fabric = newSolidFabric({
      name: 'Blue',
      color: '#0000AA',
      yardsOwned: 1,
      directional: false,
    })
    const fabrics = new Map([[fabric.id, fabric]])
    const placement = newPlacement(design, { x: 20, y: 20 }, 60, {}, 'one')
    const quilt = { ...newQuilt('Quilt', { rows: 2, cols: 2, blockSize: inches(12) }), applique: [placement] }
    const before = fabricsInQuilt(quilt, new Map(), fabrics, designs)
    const own = before.find(({ color }) => color === '#AA0011')!
    const swapped = swapFabric(quilt, own.key, fabric.id, new Map(), fabrics, designs)
    expect(quiltUsesFabric(quilt, fabric.id)).toBe(false)
    expect(quiltUsesFabric(swapped, fabric.id)).toBe(true)
    expect(placementAt([placement], designs, { x: 20, y: 20 }, 0)?.id).toBe('one')
    expect(placementAt([placement], designs, { x: 40, y: 40 }, 0)).toBeNull()
  })
})
