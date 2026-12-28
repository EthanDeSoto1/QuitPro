import { type Designs, piecesBounds } from './applique'
import { type Cut, combineCuts, needsForBlock, planCutting, type UnitNeed } from './cutting'
import { countEmptyCells } from './editing'
import { type FabricUse, type Lookup, placementUses, slotUse } from './quiltEditing'
import type {
  AppliqueDesign,
  AppliquePlacement,
  Block,
  Eighths,
  Fabric,
  FabricId,
  Quilt,
  QuiltCell,
  Settings,
} from './types'
import { EIGHTHS_PER_INCH, HALF_INCH } from './units'
import {
  type BackingPlan,
  battingSize,
  type BorderPlan,
  eighthYardsToBuy,
  finishedQuiltSize,
  lengthForCuts,
  planBacking,
  planBinding,
  planBorders,
  type QuiltSize,
  sashingCuts,
  type StripPlan,
} from './yardage'

const SHAPE_ALLOWANCE = 2 * HALF_INCH
const SMALLEST_ROUNDING = 1e-6

export type Yardage =
  | { status: 'ready'; eighthYards: number }
  | { status: 'needsWideFabric'; width: Eighths; height: Eighths }
  | { status: 'directionalTriangles' }

export type FabricNeed = {
  use: FabricUse
  needed: Yardage
  owned: number
  toBuy: number | null
}

export type QuiltPlan = {
  size: QuiltSize
  uses: ReadonlyMap<string, FabricUse>
  pieceCuts: Cut[]
  sashingCuts: Cut[]
  appliqueCuts: Cut[]
  borders: (BorderPlan & { key: string })[]
  binding: StripPlan & { key: string }
  backing: BackingPlan & { key: string }
  batting: QuiltSize
  needs: FabricNeed[]
  emptyPlaces: number
  unfinishedBlocks: string[]
  hasSidewaysBorders: boolean
}

export type YardageLibrary = {
  blocks: Lookup<Block>
  fabrics: Lookup<Fabric>
  designs: Designs
}

export type YardageSettings = Pick<Settings, 'usableWidth' | 'extraPercent' | 'bindingStrip'>

const bindingWithoutFabric: FabricUse = {
  key: 'binding',
  fabricId: null,
  name: 'Binding, no fabric chosen',
  color: '#FFFFFF',
}
const backingWithoutFabric: FabricUse = {
  key: 'backing',
  fabricId: null,
  name: 'Backing, no fabric chosen',
  color: '#FFFFFF',
}

function roundUp(inchesLong: number): Eighths {
  return Math.ceil(inchesLong * EIGHTHS_PER_INCH - SMALLEST_ROUNDING)
}

function shapeCuts(
  design: AppliqueDesign,
  scale: number,
  quantity: number,
  keyForSlot: (slotId: string) => string,
): Cut[] {
  return design.pieces.map((piece) => {
    const { left, top, right, bottom } = piecesBounds([piece])
    return {
      fabricId: keyForSlot(piece.slotId),
      width: roundUp((right - left) * scale) + SHAPE_ALLOWANCE,
      height: roundUp((bottom - top) * scale) + SHAPE_ALLOWANCE,
      quantity,
      use: 'wholePiece',
    }
  })
}

type SameBlocks = { block: Block; cell: QuiltCell; quantity: number }

function groupBlocks(quilt: Quilt, library: YardageLibrary): SameBlocks[] {
  const groups = new Map<string, SameBlocks>()
  for (const cell of quilt.cells) {
    const block = library.blocks.get(cell.blockId ?? '')
    if (!block) continue
    const keys = block.slots.map(({ id }) => slotUse(cell, block, id, library.fabrics).key)
    const groupKey = [block.id, ...keys].join('|')
    const group = groups.get(groupKey)
    if (group) group.quantity += 1
    else groups.set(groupKey, { block, cell, quantity: 1 })
  }
  return [...groups.values()]
}

export function planQuilt(
  quilt: Quilt,
  library: YardageLibrary,
  settings: YardageSettings,
): QuiltPlan {
  const { blocks, fabrics, designs } = library
  const uses = new Map<string, FabricUse>()
  const add = (use: FabricUse): string => {
    if (!uses.has(use.key)) uses.set(use.key, use)
    return use.key
  }
  const addFabric = (fabricId: FabricId | null, missing: FabricUse): string => {
    const fabric = fabrics.get(fabricId ?? '')
    if (!fabric) return add(missing)
    return add({ key: fabric.id, fabricId: fabric.id, name: fabric.name, color: fabric.color })
  }
  const noFabric: FabricUse = {
    key: 'none',
    fabricId: null,
    name: 'No fabric chosen',
    color: '#FFFFFF',
  }

  const unitNeeds: UnitNeed[] = []
  const shapes: Cut[] = []
  const unfinishedBlocks = new Set<string>()

  for (const { block, cell, quantity } of groupBlocks(quilt, library)) {
    if (countEmptyCells(block) > 0) {
      unfinishedBlocks.add(block.name || 'Unnamed block')
      continue
    }
    const keyForSlot = (slotId: string) => add(slotUse(cell, block, slotId, fabrics))
    unitNeeds.push(...needsForBlock(block, quantity, keyForSlot))
    for (const placement of block.applique) {
      const design = designs.get(placement.designId)
      if (!design) continue
      shapes.push(
        ...shapeCuts(design, placement.scale, quantity, (designSlot) => {
          const blockSlot = placement.slotFabrics[designSlot]
          return keyForSlot(blockSlot ?? block.slots[0]!.id)
        }),
      )
    }
  }

  for (const cell of quilt.cells) {
    if (blocks.has(cell.blockId ?? '') || !cell.plainFabricId) continue
    unitNeeds.push({
      kind: 'square',
      width: quilt.blockSize,
      height: quilt.blockSize,
      fabrics: [addFabric(cell.plainFabricId, noFabric)],
      quantity: 1,
    })
  }

  for (const placement of quilt.applique) {
    const design = designs.get(placement.designId)
    if (design) shapes.push(...quiltShapeCuts(placement, design, library, add))
  }

  const directional = new Set(
    [...uses.values()]
      .filter(({ fabricId }) => fabrics.get(fabricId ?? '')?.directional)
      .map(({ key }) => key),
  )
  const { cuts: pieceCuts, unsupported } = cutsWithoutGuessing(unitNeeds, directional)

  const { sashing } = quilt
  const strips = sashing
    ? sashingCuts({
        rows: quilt.rows,
        cols: quilt.cols,
        blockSize: quilt.blockSize,
        sashingWidth: sashing.width,
        sashingFabricId: addFabric(sashing.fabricId, noFabric),
        cornerstoneFabricId: addFabric(sashing.cornerstoneFabricId, noFabric),
      })
    : []

  const layout = {
    rows: quilt.rows,
    cols: quilt.cols,
    blockSize: quilt.blockSize,
    sashingWidth: sashing?.width ?? 0,
  }
  const size = finishedQuiltSize({
    ...layout,
    borderWidths: quilt.borders.map(({ width }) => width),
  })
  const borderKeys = quilt.borders.map(({ fabricId }) => addFabric(fabricId, noFabric))
  const borders = planBorders(
    finishedQuiltSize(layout),
    quilt.borders.map(({ width }) => width),
    settings.usableWidth,
  ).map((border, index) => ({ ...border, key: borderKeys[index]! }))
  const binding = {
    ...planBinding(size, settings.bindingStrip, settings.usableWidth),
    key: addFabric(quilt.bindingFabricId, bindingWithoutFabric),
  }
  const backing = {
    ...planBacking(size, settings.usableWidth),
    key: addFabric(quilt.backingFabricId, backingWithoutFabric),
  }

  const isDirectional = (key: string) => fabrics.get(key)?.directional ?? false
  const appliqueCuts = combineCuts(shapes)
  const allCuts = [...pieceCuts, ...strips, ...appliqueCuts]
  const needs = [...uses.values()].map((use): FabricNeed => {
    const needed = yardageFor(use.key)
    const owned = Math.floor((fabrics.get(use.key)?.yardsOwned ?? 0) * 8)
    const toBuy = needed.status === 'ready' ? Math.max(0, needed.eighthYards - owned) : null
    return { use, needed, owned, toBuy }
  })

  function yardageFor(key: string): Yardage {
    if (unsupported.has(key)) return { status: 'directionalTriangles' }
    const length = lengthForCuts(
      allCuts.filter((cut) => cut.fabricId === key),
      { usableWidth: settings.usableWidth, isDirectional: isDirectional(key) },
    )
    if (length.status === 'needsWideFabric') return length
    const stripLength = [...borders, binding]
      .filter((plan) => plan.key === key)
      .reduce((sum, plan) => sum + plan.length, 0)
    const forTop = eighthYardsToBuy({
      pieces: length.length,
      strips: stripLength,
      extraPercent: settings.extraPercent,
    })
    const forBack = backing.key === key ? backing.eighthYards : 0
    return { status: 'ready', eighthYards: forTop + forBack }
  }

  return {
    size,
    uses,
    pieceCuts,
    sashingCuts: combineCuts(strips),
    appliqueCuts,
    borders,
    binding,
    backing,
    batting: battingSize(size),
    needs,
    emptyPlaces: quilt.cells.filter(
      (cell) => !blocks.has(cell.blockId ?? '') && !cell.plainFabricId,
    ).length,
    unfinishedBlocks: [...unfinishedBlocks],
    hasSidewaysBorders: borderKeys.some(isDirectional),
  }
}

function quiltShapeCuts(
  placement: AppliquePlacement,
  design: AppliqueDesign,
  { fabrics, designs }: YardageLibrary,
  add: (use: FabricUse) => string,
): Cut[] {
  const keys = new Map(
    placementUses(placement, fabrics, designs).map(({ slotId, use }) => [slotId, add(use)]),
  )
  return shapeCuts(design, placement.scale, 1, (slotId) => keys.get(slotId)!)
}

function cutsWithoutGuessing(
  needs: UnitNeed[],
  directional: ReadonlySet<string>,
): { cuts: Cut[]; unsupported: ReadonlySet<string> } {
  const plan = planCutting(needs, directional)
  if (plan.status === 'ready') return { cuts: plan.cuts, unsupported: new Set() }
  const unsupported = new Set(plan.fabricIds)
  const others = new Set([...directional].filter((key) => !unsupported.has(key)))
  const otherPlan = planCutting(needs, others)
  if (otherPlan.status !== 'ready') throw new Error('The cutting plan could not be made')
  return {
    cuts: otherPlan.cuts.filter((cut) => !unsupported.has(cut.fabricId)),
    unsupported,
  }
}

export type StashChange = { fabricId: FabricId; before: number; after: number }

export function stashChanges(needs: FabricNeed[]): StashChange[] {
  return needs.flatMap(({ use, needed, owned }) => {
    if (!use.fabricId || needed.status !== 'ready') return []
    const used = Math.min(owned, needed.eighthYards)
    if (used === 0) return []
    return [{ fabricId: use.fabricId, before: owned / 8, after: (owned - used) / 8 }]
  })
}
