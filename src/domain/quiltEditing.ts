import { type Designs, isSlotInDesign } from './applique'
import { turn } from './pieces'
import type { QuiltPlace } from './quiltLayout'
import type { AppliquePlacement, Block, Fabric, FabricId, Quilt, QuiltCell, SlotId } from './types'

export type QuiltBrush =
  | { kind: 'block'; blockId: string }
  | { kind: 'plain'; fabricId: FabricId }

type CellContent = Omit<QuiltCell, 'row' | 'col'>

const emptyContent: CellContent = {
  blockId: null,
  plainFabricId: null,
  rotation: 0,
  slotFabrics: {},
}

export function emptyCells(rows: number, cols: number): QuiltCell[] {
  return Array.from({ length: rows * cols }, (_, index) => ({
    row: Math.floor(index / cols),
    col: index % cols,
    ...emptyContent,
  }))
}

export function findCell(quilt: Quilt, { row, col }: QuiltPlace): QuiltCell | undefined {
  return quilt.cells.find((cell) => cell.row === row && cell.col === col)
}

function isEmpty(cell: QuiltCell): boolean {
  return cell.blockId === null && cell.plainFabricId === null
}

export function countEmptyPlaces(quilt: Quilt): number {
  return quilt.cells.filter(isEmpty).length
}

export function quiltUsesBlock(quilt: Quilt, blockId: string): boolean {
  return quilt.cells.some((cell) => cell.blockId === blockId)
}

export function quiltUsesFabric(quilt: Quilt, fabricId: FabricId): boolean {
  const cellFabrics = quilt.cells.flatMap((cell) => [
    cell.plainFabricId,
    ...Object.values(cell.slotFabrics),
  ])
  return [
    ...cellFabrics,
    quilt.sashing?.fabricId,
    quilt.sashing?.cornerstoneFabricId,
    ...quilt.borders.map((border) => border.fabricId),
    ...quilt.applique.flatMap((placement) => Object.values(placement.slotFabrics)),
    quilt.bindingFabricId,
    quilt.backingFabricId,
  ].includes(fabricId)
}

function editCells(quilt: Quilt, edit: (cell: QuiltCell) => QuiltCell): Quilt {
  const cells = quilt.cells.map(edit)
  const hasChanged = cells.some((cell, index) => cell !== quilt.cells[index])
  return hasChanged ? { ...quilt, cells } : quilt
}

function applyBrush(cell: QuiltCell, brush: QuiltBrush): QuiltCell {
  const isSame =
    brush.kind === 'block'
      ? cell.blockId === brush.blockId
      : cell.plainFabricId === brush.fabricId
  if (isSame) return cell
  const place = { row: cell.row, col: cell.col }
  return brush.kind === 'block'
    ? { ...place, ...emptyContent, blockId: brush.blockId }
    : { ...place, ...emptyContent, plainFabricId: brush.fabricId }
}

function isAt(cell: QuiltCell, place: QuiltPlace): boolean {
  return cell.row === place.row && cell.col === place.col
}

export function changeGridSize(quilt: Quilt, rows: number, cols: number): Quilt {
  if (rows === quilt.rows && cols === quilt.cols) return quilt
  const cells = emptyCells(rows, cols).map((cell) => findCell(quilt, cell) ?? cell)
  return { ...quilt, rows, cols, cells }
}

export function placeInCell(quilt: Quilt, place: QuiltPlace, brush: QuiltBrush): Quilt {
  return editCells(quilt, (cell) => (isAt(cell, place) ? applyBrush(cell, brush) : cell))
}

export function fillQuiltRow(quilt: Quilt, row: number, brush: QuiltBrush): Quilt {
  return editCells(quilt, (cell) => (cell.row === row ? applyBrush(cell, brush) : cell))
}

export function fillQuilt(quilt: Quilt, brush: QuiltBrush): Quilt {
  return editCells(quilt, (cell) => applyBrush(cell, brush))
}

export function alternateBrushes(quilt: Quilt, first: QuiltBrush, second: QuiltBrush): Quilt {
  return editCells(quilt, (cell) =>
    applyBrush(cell, (cell.row + cell.col) % 2 === 0 ? first : second),
  )
}

export function clearCell(quilt: Quilt, place: QuiltPlace): Quilt {
  return editCells(quilt, (cell) =>
    isAt(cell, place) && !isEmpty(cell) ? { ...place, ...emptyContent } : cell,
  )
}

export function rotateCell(quilt: Quilt, place: QuiltPlace): Quilt {
  return editCells(quilt, (cell) =>
    isAt(cell, place) && cell.blockId ? { ...cell, rotation: turn(cell.rotation, 90) } : cell,
  )
}

export function recolorCells(
  quilt: Quilt,
  slotFabrics: Record<SlotId, FabricId>,
  isIncluded: (cell: QuiltCell) => boolean,
): Quilt {
  return editCells(quilt, (cell) => (isIncluded(cell) ? { ...cell, slotFabrics } : cell))
}

export function replaceBlocks(quilt: Quilt, newIds: ReadonlyMap<string, string>): Quilt {
  return editCells(quilt, (cell) => {
    const newId = cell.blockId && newIds.get(cell.blockId)
    return newId ? { ...cell, blockId: newId } : cell
  })
}

export type FabricUse = { key: string; fabricId: FabricId | null; name: string; color: string }
export type Lookup<T> = ReadonlyMap<string, T>

export function slotUse(
  cell: Pick<QuiltCell, 'slotFabrics'>,
  block: Pick<Block, 'slots'>,
  slotId: SlotId,
  fabrics: Lookup<Fabric>,
): FabricUse {
  const slot = block.slots.find((candidate) => candidate.id === slotId)!
  const fabric =
    fabrics.get(cell.slotFabrics[slotId] ?? '') ?? fabrics.get(slot.defaultFabricId ?? '')
  if (fabric) return fabricUse(fabric)
  const name = slot.label.trim() || `Fabric ${slotId}`
  return { key: `color:${slot.color}`, fabricId: null, name, color: slot.color }
}

function fabricUse(fabric: Fabric): FabricUse {
  return { key: fabric.id, fabricId: fabric.id, name: fabric.name, color: fabric.color }
}

export function slotsInUse(block: Pick<Block, 'slots' | 'units' | 'applique'>): SlotId[] {
  const used = new Set([
    ...block.units.flatMap((unit) => unit.slots),
    ...block.applique.flatMap((placement) => Object.values(placement.slotFabrics)),
  ])
  return block.slots.map((slot) => slot.id).filter((slotId) => used.has(slotId))
}

export function slotColors(
  cell: Pick<QuiltCell, 'slotFabrics'>,
  block: Pick<Block, 'slots'>,
  fabrics: Lookup<Fabric>,
): Map<SlotId, string> {
  return new Map(
    block.slots.map(({ id }) => [id, slotUse(cell, block, id, fabrics).color]),
  )
}

export function placementUses(
  placement: AppliquePlacement,
  fabrics: Lookup<Fabric>,
  designs: Designs,
): { slotId: SlotId; slotName: string; use: FabricUse }[] {
  const design = designs.get(placement.designId)
  if (!design) return []
  return design.slots
    .filter((slot) => isSlotInDesign(design, slot.id))
    .map(({ id, label, color }) => {
      const fabric = fabrics.get(placement.slotFabrics[id] ?? '')
      const name = label || `Fabric ${id}`
      const own = { key: `color:${color}`, fabricId: null, name, color }
      return { slotId: id, slotName: name, use: fabric ? fabricUse(fabric) : own }
    })
}

export function fabricsInQuilt(
  quilt: Quilt,
  blocks: Lookup<Block>,
  fabrics: Lookup<Fabric>,
  designs: Designs = new Map(),
): FabricUse[] {
  const uses = new Map<string, FabricUse>()
  const add = (use: FabricUse) => {
    if (!uses.has(use.key)) uses.set(use.key, use)
  }
  const addFabric = (fabricId: FabricId | null | undefined) => {
    const fabric = fabrics.get(fabricId ?? '')
    if (fabric) add(fabricUse(fabric))
  }

  for (const cell of quilt.cells) {
    const block = blocks.get(cell.blockId ?? '')
    if (block) slotsInUse(block).forEach((slotId) => add(slotUse(cell, block, slotId, fabrics)))
    addFabric(cell.plainFabricId)
  }
  for (const placement of quilt.applique) {
    placementUses(placement, fabrics, designs).forEach(({ use }) => add(use))
  }
  addFabric(quilt.sashing?.fabricId)
  addFabric(quilt.sashing?.cornerstoneFabricId)
  quilt.borders.forEach((border) => addFabric(border.fabricId))
  addFabric(quilt.bindingFabricId)
  addFabric(quilt.backingFabricId)
  return [...uses.values()]
}

export function swapFabric(
  quilt: Quilt,
  fromKey: string,
  toId: FabricId,
  blocks: Lookup<Block>,
  fabrics: Lookup<Fabric>,
  designs: Designs = new Map(),
): Quilt {
  const swapId = <T extends FabricId | null>(fabricId: T): T | FabricId =>
    fabricId === fromKey ? toId : fabricId

  const swapCell = (cell: QuiltCell): QuiltCell => {
    if (cell.plainFabricId === fromKey) return { ...cell, plainFabricId: toId }
    const block = blocks.get(cell.blockId ?? '')
    if (!block) return cell
    const swapped = slotsInUse(block).filter(
      (slotId) => slotUse(cell, block, slotId, fabrics).key === fromKey,
    )
    if (swapped.length === 0) return cell
    const changes = Object.fromEntries(swapped.map((slotId) => [slotId, toId]))
    return { ...cell, slotFabrics: { ...cell.slotFabrics, ...changes } }
  }

  const swapPlacement = (placement: AppliquePlacement): AppliquePlacement => {
    const swapped = placementUses(placement, fabrics, designs).filter(
      ({ use }) => use.key === fromKey,
    )
    if (swapped.length === 0) return placement
    const changes = Object.fromEntries(swapped.map(({ slotId }) => [slotId, toId]))
    return { ...placement, slotFabrics: { ...placement.slotFabrics, ...changes } }
  }

  return {
    ...editCells(quilt, swapCell),
    applique: quilt.applique.map(swapPlacement),
    sashing: quilt.sashing && {
      ...quilt.sashing,
      fabricId: swapId(quilt.sashing.fabricId),
      cornerstoneFabricId: swapId(quilt.sashing.cornerstoneFabricId),
    },
    borders: quilt.borders.map((border) => ({ ...border, fabricId: swapId(border.fabricId) })),
    bindingFabricId: swapId(quilt.bindingFabricId),
    backingFabricId: swapId(quilt.backingFabricId),
  }
}
