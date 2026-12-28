import type { Eighths, FabricId, PiecedBlock, SlotId, UnitKind } from './types'
import { isTurnedSideways, requireFinishedBlock } from './pieces'
import { inches, unfinished } from './units'

export const HALF_TRIANGLE_EXTRA: Eighths = inches(0.875)
export const QUARTER_TRIANGLE_EXTRA: Eighths = inches(1.25)

export type UnitNeed = {
  kind: UnitKind
  width: Eighths
  height: Eighths
  fabrics: FabricId[]
  quantity: number
}

export type CutUse =
  | 'wholePiece'
  | 'halfSquareTrianglePairs'
  | 'cutOnceDiagonally'
  | 'cutTwiceDiagonally'
  | 'fourGeeseCenter'
  | 'fourGeeseCorners'
  | 'singleGooseCenter'
  | 'singleGooseCorners'

export type Cut = {
  fabricId: FabricId
  width: Eighths
  height: Eighths
  quantity: number
  use: CutUse
}

export type SpareUnits = {
  kind: 'hst'
  size: Eighths
  fabrics: [FabricId, FabricId]
  quantity: number
}

export type CuttingPlan =
  | { status: 'ready'; cuts: Cut[]; spares: SpareUnits[] }
  | { status: 'notSupported'; reason: 'directionalTriangles'; fabricIds: FabricId[] }

const noDirectionalFabrics: ReadonlySet<FabricId> = new Set()

export function needsForBlock(
  block: PiecedBlock,
  quantity: number,
  fabricForSlot: (slotId: SlotId) => FabricId = (slotId) => slotId,
): UnitNeed[] {
  requireFinishedBlock(block)
  requireWholeQuantity(quantity)
  return block.units.map((unit) => {
    const isGoose = unit.kind === 'flyingGeese'
    const isSwapped = isGoose && isTurnedSideways(unit.rotation)
    return {
      kind: unit.kind,
      width: (isSwapped ? unit.rowSpan : unit.colSpan) * block.cell,
      height: (isSwapped ? unit.colSpan : unit.rowSpan) * block.cell,
      fabrics: unit.slots.map(fabricForSlot),
      quantity,
    }
  })
}

function requireWholeQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new Error(`${quantity} is not a whole quantity`)
  }
}

export function uprightCut(cut: Cut, directionalFabrics: ReadonlySet<FabricId>): Cut {
  if (directionalFabrics.has(cut.fabricId) || cut.width <= cut.height) return cut
  return { ...cut, width: cut.height, height: cut.width }
}

export function combineCuts(cuts: Cut[]): Cut[] {
  const combined = new Map<string, Cut>()
  for (const cut of cuts) {
    if (cut.quantity === 0) continue
    const key = JSON.stringify([cut.fabricId, cut.width, cut.height, cut.use])
    const existing = combined.get(key)
    if (existing) existing.quantity += cut.quantity
    else combined.set(key, { ...cut })
  }

  const fabricOrder = [...new Set(cuts.map((cut) => cut.fabricId))]
  return [...combined.values()].sort(
    (a, b) =>
      fabricOrder.indexOf(a.fabricId) - fabricOrder.indexOf(b.fabricId) ||
      b.width * b.height - a.width * a.height ||
      b.height - a.height,
  )
}

function squareCut(fabricId: FabricId, size: Eighths, quantity: number, use: CutUse): Cut {
  return { fabricId, width: size, height: size, quantity, use }
}

class Totals<Item> {
  private entries = new Map<string, { item: Item; quantity: number }>()

  add(item: Item, quantity: number) {
    const key = JSON.stringify(item)
    const entry = this.entries.get(key)
    if (entry) entry.quantity += quantity
    else this.entries.set(key, { item, quantity })
  }

  list() {
    return [...this.entries.values()]
  }
}

function findDirectionalTriangles(
  needs: UnitNeed[],
  directionalFabrics: ReadonlySet<FabricId>,
): FabricId[] {
  const triangleFabrics = needs
    .filter((need) => need.kind !== 'square' && need.kind !== 'rectangle' && need.quantity > 0)
    .flatMap((need) => need.fabrics)
  return [...new Set(triangleFabrics)].filter((fabricId) => directionalFabrics.has(fabricId))
}

export function planCutting(
  needs: UnitNeed[],
  directionalFabrics: ReadonlySet<FabricId> = noDirectionalFabrics,
): CuttingPlan {
  const fabricIds = findDirectionalTriangles(needs, directionalFabrics)
  if (fabricIds.length > 0) {
    return { status: 'notSupported', reason: 'directionalTriangles', fabricIds }
  }

  const cuts: Cut[] = []
  const spares: SpareUnits[] = []
  const pairs = new Totals<{ size: Eighths; fabrics: [FabricId, FabricId] }>()
  const halfTriangles = new Totals<{ size: Eighths; fabricId: FabricId }>()
  const quarterTriangles = new Totals<{ size: Eighths; fabricId: FabricId }>()
  const matchingGeese = new Totals<{
    width: Eighths
    height: Eighths
    corner: FabricId
    center: FabricId
  }>()

  const addSingleGeese = (
    width: Eighths,
    height: Eighths,
    corners: FabricId[],
    center: FabricId,
    quantity: number,
  ) => {
    cuts.push({
      fabricId: center,
      width: unfinished(width),
      height: unfinished(height),
      quantity,
      use: 'singleGooseCenter',
    })
    for (const corner of corners) {
      cuts.push(squareCut(corner, unfinished(height), quantity, 'singleGooseCorners'))
    }
  }

  for (const { kind, width, height, fabrics, quantity } of needs) {
    requireWholeQuantity(quantity)
    const [first, second, third] = fabrics as [FabricId, FabricId, FabricId]
    switch (kind) {
      case 'square':
      case 'rectangle':
        cuts.push({
          fabricId: first,
          width: unfinished(width),
          height: unfinished(height),
          quantity,
          use: 'wholePiece',
        })
        break
      case 'hst':
        pairs.add(
          { size: width, fabrics: first < second ? [first, second] : [second, first] },
          quantity,
        )
        break
      case 'qst':
        for (const fabricId of fabrics) quarterTriangles.add({ size: width, fabricId }, quantity)
        break
      case 'threeTriangle':
        quarterTriangles.add({ size: width, fabricId: first }, quantity)
        halfTriangles.add({ size: width, fabricId: second }, quantity)
        quarterTriangles.add({ size: width, fabricId: third }, quantity)
        break
      case 'flyingGeese':
        if (first === second) {
          matchingGeese.add({ width, height, corner: first, center: third }, quantity)
        } else {
          addSingleGeese(width, height, [first, second], third, quantity)
        }
        break
    }
  }

  for (const { item, quantity } of pairs.list()) {
    const squares = Math.ceil(quantity / 2)
    for (const fabricId of item.fabrics) {
      cuts.push(
        squareCut(fabricId, item.size + HALF_TRIANGLE_EXTRA, squares, 'halfSquareTrianglePairs'),
      )
    }
    if (quantity % 2 === 1) {
      spares.push({ kind: 'hst', size: item.size, fabrics: item.fabrics, quantity: 1 })
    }
  }

  for (const { item, quantity } of halfTriangles.list()) {
    const squares = Math.ceil(quantity / 2)
    cuts.push(
      squareCut(item.fabricId, item.size + HALF_TRIANGLE_EXTRA, squares, 'cutOnceDiagonally'),
    )
  }

  for (const { item, quantity } of quarterTriangles.list()) {
    const squares = Math.ceil(quantity / 4)
    cuts.push(
      squareCut(item.fabricId, item.size + QUARTER_TRIANGLE_EXTRA, squares, 'cutTwiceDiagonally'),
    )
  }

  for (const { item, quantity } of matchingGeese.list()) {
    const { width, height, corner, center } = item
    const groups = Math.floor(quantity / 4)
    cuts.push(
      squareCut(center, width + QUARTER_TRIANGLE_EXTRA, groups, 'fourGeeseCenter'),
      squareCut(corner, height + HALF_TRIANGLE_EXTRA, groups * 4, 'fourGeeseCorners'),
    )
    addSingleGeese(width, height, [corner, corner], center, quantity % 4)
  }

  return {
    status: 'ready',
    cuts: combineCuts(cuts.map((cut) => uprightCut(cut, directionalFabrics))),
    spares,
  }
}
