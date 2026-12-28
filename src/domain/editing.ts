import type { Block, Eighths, PiecedBlock, SlotId, Unit, UnitKind } from './types'
import {
  type Cell,
  flipUnitSideways,
  isTurnedSideways,
  patchesForUnit,
  type Point,
  rotateUnit,
  slotCounts,
  turn,
} from './pieces'

export type UnitTemplate = Pick<Unit, 'kind' | 'rowSpan' | 'colSpan' | 'rotation' | 'slots'>
export type NewId = () => string
export type Symmetry = 'mirror' | 'turn'

type Area = Pick<Unit, 'row' | 'col' | 'rowSpan' | 'colSpan'>

const mainPatches: Record<UnitKind, number[]> = {
  square: [0],
  rectangle: [0],
  hst: [1],
  qst: [0, 2],
  threeTriangle: [1],
  flyingGeese: [2],
}

function areasOverlap(a: Area, b: Area): boolean {
  return (
    a.row < b.row + b.rowSpan &&
    b.row < a.row + a.rowSpan &&
    a.col < b.col + b.colSpan &&
    b.col < a.col + a.colSpan
  )
}

function areasMatch(a: Area, b: Area): boolean {
  return (
    a.row === b.row && a.col === b.col && a.rowSpan === b.rowSpan && a.colSpan === b.colSpan
  )
}

function isInsideGrid(area: Area, gridSize: number): boolean {
  return (
    area.row >= 0 &&
    area.col >= 0 &&
    area.row + area.rowSpan <= gridSize &&
    area.col + area.colSpan <= gridSize
  )
}

export function makeTemplate(
  kind: UnitKind,
  mainSlot: SlotId,
  backgroundSlot: SlotId,
): UnitTemplate {
  const isWide = kind === 'rectangle' || kind === 'flyingGeese'
  const slots = Array.from({ length: slotCounts[kind] }, (_, index) =>
    mainPatches[kind].includes(index) ? mainSlot : backgroundSlot,
  )
  return { kind, rowSpan: 1, colSpan: isWide ? 2 : 1, rotation: 0, slots }
}

export function setMainSlot(template: UnitTemplate, slotId: SlotId): UnitTemplate {
  const main = mainPatches[template.kind]
  const previousMain = template.slots[main[0]!]!
  const slots = template.slots.map((current, index) => {
    if (main.includes(index)) return slotId
    return current === slotId ? previousMain : current
  })
  return { ...template, slots }
}

export function setTemplatePatch(
  template: UnitTemplate,
  patchIndex: number,
  slotId: SlotId,
): UnitTemplate {
  return {
    ...template,
    slots: template.slots.map((current, index) => (index === patchIndex ? slotId : current)),
  }
}

export function templateAsUnit(template: UnitTemplate): Unit {
  return { ...template, id: 'template', row: 0, col: 0 }
}

function unitAsTemplate({ kind, rowSpan, colSpan, rotation, slots }: Unit): UnitTemplate {
  return { kind, rowSpan, colSpan, rotation, slots }
}

export function rotateTemplate(template: UnitTemplate): UnitTemplate {
  return unitAsTemplate(rotateUnit(templateAsUnit(template), 0))
}

export function flipTemplate(template: UnitTemplate): UnitTemplate {
  return unitAsTemplate(flipUnitSideways(templateAsUnit(template), 0))
}

export function templateSize(template: UnitTemplate): number {
  return Math.min(template.rowSpan, template.colSpan)
}

export function largestTemplateSize(kind: UnitKind, gridSize: number): number {
  return kind === 'flyingGeese' ? Math.floor(gridSize / 2) : gridSize
}

export function resizeTemplate(template: UnitTemplate, size: number): UnitTemplate {
  if (template.kind !== 'flyingGeese') return { ...template, rowSpan: size, colSpan: size }
  return isTurnedSideways(template.rotation)
    ? { ...template, rowSpan: size * 2, colSpan: size }
    : { ...template, rowSpan: size, colSpan: size * 2 }
}

export function resizeRectangle(
  template: UnitTemplate,
  side: 'rowSpan' | 'colSpan',
  change: 1 | -1,
  gridSize: number,
): UnitTemplate | null {
  const otherSide = side === 'rowSpan' ? 'colSpan' : 'rowSpan'
  let span = template[side] + change
  if (span === template[otherSide]) span += change
  if (span < 1 || span > gridSize) return null
  return { ...template, [side]: span }
}

export function fitTemplate(template: UnitTemplate, gridSize: number): UnitTemplate {
  if (template.rowSpan <= gridSize && template.colSpan <= gridSize) return template
  if (template.kind !== 'rectangle') {
    return resizeTemplate(template, largestTemplateSize(template.kind, gridSize))
  }
  const rowSpan = Math.min(template.rowSpan, gridSize)
  const colSpan = Math.min(template.colSpan, gridSize)
  if (rowSpan !== colSpan) return { ...template, rowSpan, colSpan }
  return template.rowSpan < template.colSpan
    ? { ...template, rowSpan: rowSpan - 1, colSpan }
    : { ...template, rowSpan, colSpan: colSpan - 1 }
}

export function placeUnit<T extends PiecedBlock>(
  block: T,
  template: UnitTemplate,
  cell: Cell,
  newId: NewId,
): T {
  const { rowSpan, colSpan } = template
  if (rowSpan > block.gridSize || colSpan > block.gridSize) return block
  const unit: Unit = {
    ...template,
    id: newId(),
    row: Math.min(cell.row, block.gridSize - rowSpan),
    col: Math.min(cell.col, block.gridSize - colSpan),
  }
  return {
    ...block,
    units: [...block.units.filter((existing) => !areasOverlap(existing, unit)), unit],
  }
}

export function fillRow<T extends PiecedBlock>(
  block: T,
  template: UnitTemplate,
  row: number,
  newId: NewId,
): T {
  let filled = block
  for (let col = 0; col + template.colSpan <= block.gridSize; col += template.colSpan) {
    filled = placeUnit(filled, template, { row, col }, newId)
  }
  return filled
}

export function unitAt(block: PiecedBlock, cell: Cell): Unit | undefined {
  return block.units.find((unit) => areasOverlap(unit, { ...cell, rowSpan: 1, colSpan: 1 }))
}

export function cellAt(block: PiecedBlock, point: Point): Cell | null {
  const row = Math.floor(point.y / block.cell)
  const col = Math.floor(point.x / block.cell)
  const isInside = row >= 0 && col >= 0 && row < block.gridSize && col < block.gridSize
  return isInside ? { row, col } : null
}

function containsPoint(corners: Point[], point: Point): boolean {
  let isInside = false
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % corners.length]!
    const crossesRow = corner.y > point.y !== next.y > point.y
    if (!crossesRow) return
    const crossing = corner.x + ((point.y - corner.y) / (next.y - corner.y)) * (next.x - corner.x)
    if (point.x < crossing) isInside = !isInside
  })
  return isInside
}

export function patchIndexAt(unit: Unit, cell: Eighths, point: Point): number {
  return patchesForUnit(unit, cell).findIndex((patch) => containsPoint(patch.points, point))
}

function replaceUnit<T extends PiecedBlock>(block: T, changed: Unit): T {
  return {
    ...block,
    units: block.units.map((unit) => (unit.id === changed.id ? changed : unit)),
  }
}

export function paintPatch<T extends PiecedBlock>(block: T, point: Point, slotId: SlotId): T {
  const cell = cellAt(block, point)
  const unit = cell && unitAt(block, cell)
  if (!unit) return block
  const patchIndex = patchIndexAt(unit, block.cell, point)
  if (patchIndex === -1 || unit.slots[patchIndex] === slotId) return block
  const slots = unit.slots.map((current, index) => (index === patchIndex ? slotId : current))
  return replaceUnit(block, { ...unit, slots })
}

export function eraseUnit<T extends PiecedBlock>(block: T, cell: Cell): T {
  const erased = unitAt(block, cell)
  if (!erased) return block
  return { ...block, units: block.units.filter((unit) => unit !== erased) }
}

export function rotatePlacedUnit<T extends PiecedBlock>(block: T, cell: Cell): T {
  const unit = unitAt(block, cell)
  if (!unit || unit.kind === 'square') return block

  const turned: Unit = {
    ...unit,
    rowSpan: unit.colSpan,
    colSpan: unit.rowSpan,
    rotation: unit.kind === 'rectangle' ? unit.rotation : turn(unit.rotation, 90),
  }
  const others = block.units.filter((other) => other !== unit)
  const hasRoom =
    isInsideGrid(turned, block.gridSize) && !others.some((other) => areasOverlap(other, turned))
  if (hasRoom) return replaceUnit(block, turned)
  if (unit.kind === 'rectangle') return block
  return replaceUnit(block, { ...unit, rotation: turn(unit.rotation, 180) })
}

export function flipPlacedUnit<T extends PiecedBlock>(block: T, cell: Cell): T {
  const unit = unitAt(block, cell)
  if (!unit) return block
  return replaceUnit(block, { ...flipUnitSideways(unit, block.gridSize), col: unit.col })
}

function symmetryImages(unit: Unit, symmetry: Symmetry, gridSize: number): Unit[] {
  const quarterTurn = rotateUnit(unit, gridSize)
  const halfTurn = rotateUnit(quarterTurn, gridSize)
  if (symmetry === 'turn') return [unit, quarterTurn, halfTurn, rotateUnit(halfTurn, gridSize)]
  return [
    unit,
    flipUnitSideways(unit, gridSize),
    flipUnitSideways(halfTurn, gridSize),
    halfTurn,
  ]
}

export function repeatQuarter<T extends PiecedBlock>(
  block: T,
  symmetry: Symmetry,
  newId: NewId,
): T | null {
  const { gridSize } = block
  const half = Math.ceil(gridSize / 2)
  const isOddTurn = symmetry === 'turn' && gridSize % 2 === 1
  const quarter: Area = {
    row: 0,
    col: 0,
    rowSpan: isOddTurn ? half - 1 : half,
    colSpan: half,
  }
  const center: Area = { row: half - 1, col: half - 1, rowSpan: 1, colSpan: 1 }
  const sources = block.units.filter(
    (unit) => areasOverlap(unit, quarter) || (isOddTurn && areasOverlap(unit, center)),
  )

  const units: Unit[] = []
  for (const source of sources) {
    for (const image of symmetryImages(source, symmetry, gridSize)) {
      const blocking = units.filter((unit) => areasOverlap(unit, image))
      if (blocking.length === 0) {
        units.push({ ...image, id: image === source ? source.id : newId() })
      } else if (!areasMatch(blocking[0]!, image)) {
        return null
      }
    }
  }
  return { ...block, units }
}

export function changeGrid<T extends PiecedBlock>(block: T, gridSize: number): T {
  return {
    ...block,
    gridSize,
    units: block.units.filter((unit) => isInsideGrid(unit, gridSize)),
  }
}

export function resizeBlock<T extends PiecedBlock & Pick<Block, 'applique'>>(
  block: T,
  cell: Eighths,
): T {
  const factor = cell / block.cell
  const applique = block.applique.map((placement) => ({
    ...placement,
    x: placement.x * factor,
    y: placement.y * factor,
    scale: placement.scale * factor,
  }))
  return { ...block, cell, applique }
}

export function countEmptyCells(block: PiecedBlock): number {
  const covered = block.units.reduce((sum, unit) => sum + unit.rowSpan * unit.colSpan, 0)
  return block.gridSize ** 2 - covered
}

export function isSlotUsed(
  block: PiecedBlock & Partial<Pick<Block, 'applique'>>,
  slotId: SlotId,
): boolean {
  return (
    block.units.some((unit) => unit.slots.includes(slotId)) ||
    (block.applique ?? []).some((placement) =>
      Object.values(placement.slotFabrics).includes(slotId),
    )
  )
}
