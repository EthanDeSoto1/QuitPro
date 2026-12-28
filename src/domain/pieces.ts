import type { Eighths, PiecedBlock, Rotation, SlotId, Unit, UnitKind } from './types'
import { isValidCell, isValidGrid } from './units'

export type Point = { x: Eighths; y: Eighths }
export type Patch = { unitId: string; slotId: SlotId; points: Point[] }
export type Cell = { row: number; col: number }

export type BlockProblem =
  | { kind: 'badGrid' }
  | { kind: 'badUnitShape'; unitId: string }
  | { kind: 'badSlots'; unitId: string }
  | { kind: 'outsideBlock'; unitId: string }
  | { kind: 'overlap'; cell: Cell }
  | { kind: 'emptyCell'; cell: Cell }

export const slotCounts: Record<UnitKind, number> = {
  square: 1,
  rectangle: 1,
  hst: 2,
  qst: 4,
  threeTriangle: 3,
  flyingGeese: 3,
}

export function isTurnedSideways(rotation: Rotation): boolean {
  return rotation === 90 || rotation === 270
}

export function turn(rotation: Rotation, by: number): Rotation {
  return ((((rotation + by) % 360) + 360) % 360) as Rotation
}

function hasValidShape(unit: Unit): boolean {
  const { rowSpan, colSpan } = unit
  if (![unit.row, unit.col, rowSpan, colSpan].every(Number.isInteger)) return false
  if (rowSpan < 1 || colSpan < 1) return false
  if (unit.kind === 'rectangle') return rowSpan !== colSpan
  if (unit.kind === 'flyingGeese') {
    return isTurnedSideways(unit.rotation) ? rowSpan === colSpan * 2 : colSpan === rowSpan * 2
  }
  return rowSpan === colSpan
}

function coveredCells(unit: Unit): Cell[] {
  const cells: Cell[] = []
  for (let row = unit.row; row < unit.row + unit.rowSpan; row++) {
    for (let col = unit.col; col < unit.col + unit.colSpan; col++) cells.push({ row, col })
  }
  return cells
}

export function findBlockProblems(block: PiecedBlock): BlockProblem[] {
  const { gridSize } = block
  if (!isValidGrid(gridSize) || !isValidCell(block.cell)) return [{ kind: 'badGrid' }]

  const problems: BlockProblem[] = []
  const knownSlots = new Set(block.slots.map((slot) => slot.id))
  const timesCovered = new Array<number>(gridSize * gridSize).fill(0)

  for (const unit of block.units) {
    if (!hasValidShape(unit)) {
      problems.push({ kind: 'badUnitShape', unitId: unit.id })
      continue
    }
    if (
      unit.slots.length !== slotCounts[unit.kind] ||
      unit.slots.some((slotId) => !knownSlots.has(slotId))
    ) {
      problems.push({ kind: 'badSlots', unitId: unit.id })
    }
    const isOutside =
      unit.row < 0 ||
      unit.col < 0 ||
      unit.row + unit.rowSpan > gridSize ||
      unit.col + unit.colSpan > gridSize
    if (isOutside) {
      problems.push({ kind: 'outsideBlock', unitId: unit.id })
      continue
    }
    for (const { row, col } of coveredCells(unit)) timesCovered[row * gridSize + col]! += 1
  }

  timesCovered.forEach((times, index) => {
    const cell = { row: Math.floor(index / gridSize), col: index % gridSize }
    if (times === 0) problems.push({ kind: 'emptyCell', cell })
    if (times > 1) problems.push({ kind: 'overlap', cell })
  })
  return problems
}

export function requireFinishedBlock(block: PiecedBlock): void {
  const problem = findBlockProblems(block)[0]
  if (problem) throw new Error(`The block is not finished: ${problem.kind}`)
}

type Shape = [number, number][]

function uprightShapes(kind: UnitKind, width: Eighths, height: Eighths): Shape[] {
  const middle: [number, number] = [width / 2, height / 2]
  const topLeft: [number, number] = [0, 0]
  const topRight: [number, number] = [width, 0]
  const bottomRight: [number, number] = [width, height]
  const bottomLeft: [number, number] = [0, height]
  const topMiddle: [number, number] = [width / 2, 0]

  switch (kind) {
    case 'square':
    case 'rectangle':
      return [[topLeft, topRight, bottomRight, bottomLeft]]
    case 'hst':
      return [
        [topLeft, topRight, bottomLeft],
        [topRight, bottomRight, bottomLeft],
      ]
    case 'qst':
      return [
        [topLeft, topRight, middle],
        [topRight, bottomRight, middle],
        [bottomRight, bottomLeft, middle],
        [bottomLeft, topLeft, middle],
      ]
    case 'threeTriangle':
      return [
        [topLeft, topRight, middle],
        [topRight, bottomRight, bottomLeft],
        [bottomLeft, topLeft, middle],
      ]
    case 'flyingGeese':
      return [
        [topLeft, topMiddle, bottomLeft],
        [topMiddle, topRight, bottomRight],
        [topMiddle, bottomRight, bottomLeft],
      ]
  }
}

function rotatePoint(
  [x, y]: [number, number],
  rotation: Rotation,
  width: Eighths,
  height: Eighths,
): Point {
  switch (rotation) {
    case 0:
      return { x, y }
    case 90:
      return { x: height - y, y: x }
    case 180:
      return { x: width - x, y: height - y }
    case 270:
      return { x: y, y: width - x }
  }
}

export function patchesForUnit(unit: Unit, cell: Eighths): Patch[] {
  const isSideways = isTurnedSideways(unit.rotation)
  const width = (isSideways ? unit.rowSpan : unit.colSpan) * cell
  const height = (isSideways ? unit.colSpan : unit.rowSpan) * cell
  const left = unit.col * cell
  const top = unit.row * cell

  return uprightShapes(unit.kind, width, height).map((shape, index) => ({
    unitId: unit.id,
    slotId: unit.slots[index]!,
    points: shape.map((corner) => {
      const point = rotatePoint(corner, unit.rotation, width, height)
      return { x: left + point.x, y: top + point.y }
    }),
  }))
}

export function patchesForBlock(block: PiecedBlock): Patch[] {
  return block.units.flatMap((unit) => patchesForUnit(unit, block.cell))
}

export function patchArea(patch: Patch): number {
  const doubled = patch.points.reduce((sum, point, index) => {
    const next = patch.points[(index + 1) % patch.points.length]!
    return sum + point.x * next.y - next.x * point.y
  }, 0)
  return Math.abs(doubled) / 2
}

export function rotateUnit(unit: Unit, gridSize: number): Unit {
  return {
    ...unit,
    row: unit.col,
    col: gridSize - unit.row - unit.rowSpan,
    rowSpan: unit.colSpan,
    colSpan: unit.rowSpan,
    rotation: turn(unit.rotation, 90),
  }
}

function mirroredSlots(unit: Unit): SlotId[] {
  const [first, second, third, fourth] = unit.slots as [SlotId, SlotId, SlotId, SlotId]
  switch (unit.kind) {
    case 'square':
    case 'rectangle':
    case 'hst':
      return unit.slots
    case 'qst':
      return [first, fourth, third, second]
    case 'threeTriangle':
      return [third, second, first]
    case 'flyingGeese':
      return [second, first, third]
  }
}

export function flipUnitSideways(unit: Unit, gridSize: number): Unit {
  const seamTurn = unit.kind === 'hst' || unit.kind === 'threeTriangle' ? 90 : 0
  return {
    ...unit,
    col: gridSize - unit.col - unit.colSpan,
    rotation: turn(0, seamTurn - unit.rotation),
    slots: mirroredSlots(unit),
  }
}

export function rotateBlock<T extends PiecedBlock>(block: T): T {
  return { ...block, units: block.units.map((unit) => rotateUnit(unit, block.gridSize)) }
}

export function flipBlockSideways<T extends PiecedBlock>(block: T): T {
  return { ...block, units: block.units.map((unit) => flipUnitSideways(unit, block.gridSize)) }
}
