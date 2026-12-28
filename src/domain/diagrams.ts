import type { JoinStep, Region } from './assembly'
import { HALF_TRIANGLE_EXTRA, QUARTER_TRIANGLE_EXTRA } from './cutting'
import { type Designs, outlineOf, placementTransform } from './applique'
import { inOrder, scaleBy, transformPoint } from './paths'
import { type Patch, patchArea, patchesForBlock, patchesForUnit, type Point } from './pieces'
import type { AppliquePlacement, Eighths, PiecedBlock, SlotId, Unit } from './types'
import { EIGHTHS_PER_INCH, inches, unfinished } from './units'

export type DiagramShape = { slotId: SlotId; points: Point[]; holes?: Point[][] }
export type DiagramLine = { from: Point; to: Point; kind: 'sew' | 'cut' }
export type DiagramLabel = { text: string; slotId: SlotId; center: Point; size: number }
export type DiagramOutline = { x: number; y: number; width: number; height: number }
export type DiagramFrame = {
  width: number
  height: number
  shapes: DiagramShape[]
  lines: DiagramLine[]
  labels: DiagramLabel[]
  outlines: DiagramOutline[]
}

const SEAM: Eighths = inches(0.25)
const JOIN_GAP = 0.09

export function makeFrame(shapes: DiagramShape[], lines: DiagramLine[] = []): DiagramFrame {
  const points = shapes.flatMap((shape) => shape.points)
  const left = Math.min(...points.map((point) => point.x))
  const top = Math.min(...points.map((point) => point.y))
  const move = ({ x, y }: Point): Point => ({ x: x - left, y: y - top })
  return {
    width: Math.max(...points.map((point) => point.x)) - left,
    height: Math.max(...points.map((point) => point.y)) - top,
    shapes: shapes.map((shape) => ({ ...shape, points: shape.points.map(move) })),
    lines: lines.map((line) => ({ ...line, from: move(line.from), to: move(line.to) })),
    labels: [],
    outlines: [],
  }
}

function square(slotId: SlotId, x: number, y: number, size: number): DiagramShape {
  return {
    slotId,
    points: [
      { x, y },
      { x: x + size, y },
      { x: x + size, y: y + size },
      { x, y: y + size },
    ],
  }
}

function shape(slotId: SlotId, ...corners: [number, number][]): DiagramShape {
  return { slotId, points: corners.map(([x, y]) => ({ x, y })) }
}

function moveShape(moved: DiagramShape, x: number, y: number): DiagramShape {
  return { ...moved, points: moved.points.map((point) => ({ x: point.x + x, y: point.y + y })) }
}

function sewBothSides(from: Point, to: Point): DiagramLine[] {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const shiftX = (-(to.y - from.y) / length) * SEAM
  const shiftY = ((to.x - from.x) / length) * SEAM
  const beside = (side: 1 | -1): DiagramLine => ({
    kind: 'sew',
    from: { x: from.x + shiftX * side, y: from.y + shiftY * side },
    to: { x: to.x + shiftX * side, y: to.y + shiftY * side },
  })
  return [{ kind: 'cut', from, to }, beside(1), beside(-1)]
}

export function uprightUnit(unit: Unit): Unit {
  const short = Math.min(unit.rowSpan, unit.colSpan)
  const long = Math.max(unit.rowSpan, unit.colSpan)
  return { ...unit, row: 0, col: 0, rowSpan: short, colSpan: long, rotation: 0 }
}

export function finishedUnitFrame(unit: Unit, cell: Eighths): DiagramFrame {
  return makeFrame(patchesForUnit(uprightUnit(unit), cell))
}

export function halfSquareFrames(unit: Unit, cell: Eighths): DiagramFrame[] {
  const [first, second] = unit.slots as [SlotId, SlotId]
  const size = unit.colSpan * cell + HALF_TRIANGLE_EXTRA
  const peek = size * 0.08
  return [
    makeFrame(
      [square(second, peek, peek, size), square(first, 0, 0, size)],
      sewBothSides({ x: 0, y: size }, { x: size, y: 0 }),
    ),
    finishedUnitFrame(unit, cell),
  ]
}

export function quarterSquareFrames(unit: Unit, cell: Eighths): DiagramFrame[] {
  const triangles: DiagramShape[] = patchesForUnit(uprightUnit(unit), cell)
  const [top, right, bottom, left] = triangles as [
    DiagramShape,
    DiagramShape,
    DiagramShape,
    DiagramShape,
  ]
  const gap = unit.colSpan * cell * 0.12
  return [
    makeFrame([
      moveShape(top, gap, -gap * 2),
      moveShape(right, gap * 2, -gap),
      moveShape(bottom, -gap, gap * 2),
      moveShape(left, -gap * 2, gap),
    ]),
    makeFrame([
      moveShape(top, gap, -gap),
      moveShape(right, gap, -gap),
      moveShape(bottom, -gap, gap),
      moveShape(left, -gap, gap),
    ]),
    finishedUnitFrame(unit, cell),
  ]
}

export function threeTriangleFrames(unit: Unit, cell: Eighths): DiagramFrame[] {
  const triangles: DiagramShape[] = patchesForUnit(uprightUnit(unit), cell)
  const [top, large, left] = triangles as [DiagramShape, DiagramShape, DiagramShape]
  const gap = unit.colSpan * cell * 0.12
  return [
    makeFrame([
      moveShape(top, 0, -gap * 2),
      moveShape(left, -gap * 2, 0),
      moveShape(large, gap, gap),
    ]),
    makeFrame([
      moveShape(top, -gap, -gap),
      moveShape(left, -gap, -gap),
      moveShape(large, gap, gap),
    ]),
    finishedUnitFrame(unit, cell),
  ]
}

export function fourGeeseFrames(unit: Unit, cell: Eighths): DiagramFrame[] {
  const upright = uprightUnit(unit)
  const [corner, , goose] = unit.slots as [SlotId, SlotId, SlotId]
  const large = upright.colSpan * cell + QUARTER_TRIANGLE_EXTRA
  const small = upright.rowSpan * cell + HALF_TRIANGLE_EXTRA
  const rest = large - small
  return [
    makeFrame(
      [
        square(goose, 0, 0, large),
        square(corner, 0, 0, small),
        square(corner, rest, rest, small),
      ],
      sewBothSides({ x: 0, y: 0 }, { x: large, y: large }),
    ),
    makeFrame(
      [
        shape(goose, [0, 0], [large, 0], [large, large]),
        shape(corner, [0, 0], [small, small], [0, small]),
        shape(corner, [rest, rest], [large, large], [rest, large]),
        square(corner, rest, 0, small),
      ],
      sewBothSides({ x: large, y: 0 }, { x: rest, y: small }),
    ),
    finishedUnitFrame(unit, cell),
  ]
}

export function singleGooseFrames(unit: Unit, cell: Eighths): DiagramFrame[] {
  const upright = uprightUnit(unit)
  const [left, right, goose] = unit.slots as [SlotId, SlotId, SlotId]
  const width = unfinished(upright.colSpan * cell)
  const height = unfinished(upright.rowSpan * cell)
  const rectangle = shape(goose, [0, 0], [width, 0], [width, height], [0, height])
  const sew = (from: Point, to: Point): DiagramLine => ({ kind: 'sew', from, to })
  return [
    makeFrame(
      [rectangle, square(left, 0, 0, height)],
      [sew({ x: 0, y: height }, { x: height, y: 0 })],
    ),
    makeFrame(
      [
        rectangle,
        shape(left, [0, 0], [height, 0], [0, height]),
        square(right, width - height, 0, height),
      ],
      [sew({ x: width - height, y: 0 }, { x: width, y: height })],
    ),
    finishedUnitFrame(unit, cell),
  ]
}

function shapesInside(block: PiecedBlock, region: Region): DiagramShape[] {
  const unitIds = new Set(
    block.units
      .filter(
        (unit) =>
          unit.row >= region.row &&
          unit.col >= region.col &&
          unit.row < region.row + region.rowSpan &&
          unit.col < region.col + region.colSpan,
      )
      .map((unit) => unit.id),
  )
  return patchesForBlock(block).filter((patch) => unitIds.has(patch.unitId))
}

export function joinFrames(block: PiecedBlock, step: JoinStep): DiagramFrame[] {
  const region = step.regions[0]!
  const gap = Math.max(region.rowSpan, region.colSpan) * block.cell * JOIN_GAP
  const isStacked = step.direction === 'stacked'
  const apart = step.parts.flatMap((part, index) =>
    shapesInside(block, part).map((patch) =>
      moveShape(patch, isStacked ? 0 : index * gap, isStacked ? index * gap : 0),
    ),
  )
  return [makeFrame(apart), makeFrame(shapesInside(block, region))]
}

function labelFor(patch: Patch, cell: Eighths): DiagramLabel {
  const count = patch.points.length
  return {
    text: patch.slotId,
    slotId: patch.slotId,
    center: {
      x: patch.points.reduce((sum, point) => sum + point.x, 0) / count,
      y: patch.points.reduce((sum, point) => sum + point.y, 0) / count,
    },
    size: Math.min(Math.sqrt(patchArea(patch)) * 0.42, cell * 0.5),
  }
}

export function labeledBlockFrame(block: PiecedBlock): DiagramFrame {
  const patches = patchesForBlock(block)
  return { ...makeFrame(patches), labels: patches.map((patch) => labelFor(patch, block.cell)) }
}

export function outlinedBlockFrame(block: PiecedBlock, regions: Region[]): DiagramFrame {
  return {
    ...makeFrame(patchesForBlock(block)),
    outlines: regions.map((region) => ({
      x: region.col * block.cell,
      y: region.row * block.cell,
      width: region.colSpan * block.cell,
      height: region.rowSpan * block.cell,
    })),
  }
}

export function appliqueShapes(
  placements: AppliquePlacement[],
  designs: Designs,
  fallbackSlot: SlotId,
): DiagramShape[] {
  return placements.flatMap((placement) => {
    const design = designs.get(placement.designId)
    if (!design) return []
    const transform = inOrder(placementTransform(placement, design), scaleBy(EIGHTHS_PER_INCH))
    const place = (point: Point) => transformPoint(transform, point)
    return design.pieces.map((piece) => ({
      slotId: placement.slotFabrics[piece.slotId] ?? fallbackSlot,
      points: outlineOf(piece.nodes).map(place),
      holes: piece.holes.map((hole) => outlineOf(hole).map(place)),
    }))
  })
}

export function appliqueFrame(block: PiecedBlock, applique: DiagramShape[]): DiagramFrame {
  const frame = outlinedBlockFrame(block, [])
  return { ...frame, shapes: [...frame.shapes, ...applique] }
}
