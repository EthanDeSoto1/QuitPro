import { piecesBounds, transformPiece } from './applique'
import {
  boundsOf,
  boundsSize,
  distance,
  distanceToRing,
  flatten,
  inOrder,
  isInsideRing,
  moveBy,
  type Ring,
  scaleBy,
} from './paths'
import type { Point } from './pieces'
import type { AppliqueDesign, AppliquePiece, PathNode, PrintDirection, Settings } from './types'

export const OVERLAP = 0.5
export const RULER_LENGTH = 6
export const SMALLEST_CORRECTION = 0.9
export const LARGEST_CORRECTION = 1.1

export const PRINT_MARGIN = 0.5
export const STRIP_HEIGHT = 1.5

const GUIDE_EDGE = 0.1
const SAME_POINT = 0.01
const SAME_COVER = 0.06
const FINE_STEP = 0.02
const PIECE_GAP = 0.25
export const LABEL_HEIGHT = 0.55
export const LABEL_WIDTH = 1.9

export type Size = { width: number; height: number }
export type OutlineRun = { points: Point[]; isCovered: boolean }

export type Template = {
  number: number
  name: string
  slotId: string
  quantity: number
  size: Size
  runs: OutlineRun[]
  markAt: Point
  markRoom: number
}

export type GuidePiece = {
  label: string
  number: number
  name: string
  slotId: string
  runs: OutlineRun[]
  markAt: Point
  markRoom: number
}

export type PlacementGuide = { size: Size; center: Point; pieces: GuidePiece[] }

export type Tile = {
  row: number
  col: number
  rows: number
  cols: number
  x: number
  y: number
}

export type TemplatePage =
  | { kind: 'pieces'; items: { template: Template; x: number; y: number }[] }
  | { kind: 'tile'; template: Template; tile: Tile }

const paperSizes: Record<Settings['paper'], Size> = {
  letter: { width: 8.5, height: 11 },
  a4: { width: 210 / 25.4, height: 297 / 25.4 },
}

export function printArea(paper: Settings['paper'], correction: number): Size {
  const { width, height } = paperSizes[paper]
  return {
    width: (width - PRINT_MARGIN * 2) / correction,
    height: (height - PRINT_MARGIN * 2) / correction - STRIP_HEIGHT,
  }
}

export type TemplateOptions = {
  scale: number
  flipped: boolean
  direction: PrintDirection
  copies: number
}

function preparePieces(design: AppliqueDesign, scale: number, isMirrored: boolean) {
  const transform = inOrder(
    scaleBy(isMirrored ? -scale : scale, scale),
    moveBy(isMirrored ? design.width * scale : 0, 0),
  )
  return design.pieces.map((piece) => transformPiece(piece, transform))
}

function ringsOf(piece: AppliquePiece): Ring[] {
  return [piece.nodes, ...piece.holes].map((nodes) => flatten(nodes, FINE_STEP))
}

function isOnRings([outline, ...holes]: Ring[], point: Point): boolean {
  return isInsideRing(outline!, point) && !holes.some((hole) => isInsideRing(hole, point))
}

function runsOf(ring: Ring, above: Ring[][]): OutlineRun[] {
  const isCovered = (from: Point, to: Point) => {
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
    return above.some((rings) => isOnRings(rings, middle))
  }
  const runs: OutlineRun[] = []
  ring.forEach((point, index) => {
    const next = ring[(index + 1) % ring.length]!
    const covered = isCovered(point, next)
    const current = runs.at(-1)
    if (current?.isCovered === covered) current.points.push(next)
    else runs.push({ points: [point, next], isCovered: covered })
  })
  return runs
}

function markPoint(rings: Ring[]): { point: Point; room: number } {
  const { left, top, right, bottom } = boundsOf(rings[0]!)
  let best = { point: { x: (left + right) / 2, y: (top + bottom) / 2 }, room: -1 }
  const steps = 16
  for (let row = 1; row < steps; row++) {
    for (let col = 1; col < steps; col++) {
      const point = {
        x: left + ((right - left) * col) / steps,
        y: top + ((bottom - top) * row) / steps,
      }
      if (!isOnRings(rings, point)) continue
      const room = Math.min(...rings.map((ring) => distanceToRing(ring, point)))
      if (room > best.room + 1e-6) best = { point, room }
    }
  }
  return { point: best.point, room: Math.max(0, best.room) }
}

function isSameRing(first: PathNode[], second: PathNode[]): boolean {
  const isNear = (a: number, b: number) => Math.abs(a - b) < SAME_POINT
  return (
    first.length === second.length &&
    first.every((node, index) => {
      const other = second[index]!
      return (
        isNear(node.x - first[0]!.x, other.x - second[0]!.x) &&
        isNear(node.y - first[0]!.y, other.y - second[0]!.y) &&
        isNear(node.inX, other.inX) &&
        isNear(node.inY, other.inY) &&
        isNear(node.outX, other.outX) &&
        isNear(node.outY, other.outY)
      )
    })
  )
}

function isSameShape(first: AppliquePiece, second: AppliquePiece): boolean {
  return (
    first.slotId === second.slotId &&
    first.holes.length === second.holes.length &&
    isSameRing(first.nodes, second.nodes) &&
    first.holes.every((hole, index) => isSameRing(hole, second.holes[index]!))
  )
}

function runLength({ points }: OutlineRun): number {
  return points
    .slice(1)
    .reduce((sum, point, index) => sum + distance(points[index]!, point), 0)
}

function areCoveredAlike(first: OutlineRun[], second: OutlineRun[]): boolean {
  return (
    first.length === second.length &&
    first.every((run, index) => {
      const other = second[index]!
      const difference = Math.abs(runLength(run) - runLength(other))
      return run.isCovered === other.isCovered && difference < SAME_COVER
    })
  )
}

export function makeTemplates(
  design: AppliqueDesign,
  options: TemplateOptions,
): { templates: Template[]; numbers: number[] } {
  const isMirrored = options.flipped !== (options.direction === 'mirrored')
  const pieces = preparePieces(design, options.scale, isMirrored)
  const rings = pieces.map(ringsOf)
  const templates: Template[] = []
  const firstUse: number[] = []

  const numbers = pieces.map((piece, index) => {
    const own = rings[index]!
    const bounds = boundsOf(own[0]!)
    const shift = ({ x, y }: Point) => ({ x: x - bounds.left, y: y - bounds.top })
    const runs = own
      .flatMap((ring) => runsOf(ring, rings.slice(index + 1)))
      .map((run) => ({ ...run, points: run.points.map(shift) }))
    const same = templates.find(
      (template, place) =>
        isSameShape(pieces[firstUse[place]!]!, piece) && areCoveredAlike(template.runs, runs),
    )
    if (same) {
      same.quantity += options.copies
      return same.number
    }
    const mark = markPoint(own)
    const template: Template = {
      number: templates.length + 1,
      name: piece.name,
      slotId: piece.slotId,
      quantity: options.copies,
      size: boundsSize(bounds),
      runs,
      markAt: shift(mark.point),
      markRoom: mark.room,
    }
    templates.push(template)
    firstUse.push(index)
    return template.number
  })
  return { templates, numbers }
}

function letterFor(index: number): string {
  const last = String.fromCharCode(97 + (index % 26))
  return index < 26 ? last : letterFor(Math.floor(index / 26) - 1) + last
}

export function makePlacementGuide(
  design: AppliqueDesign,
  options: TemplateOptions,
): PlacementGuide {
  const { numbers } = makeTemplates(design, options)
  const pieces = preparePieces(design, options.scale, options.flipped)
  const rings = pieces.map(ringsOf)
  const bounds = piecesBounds(pieces)
  const middle = { x: (design.width * options.scale) / 2, y: (design.height * options.scale) / 2 }
  const left = Math.min(bounds.left, middle.x) - GUIDE_EDGE
  const top = Math.min(bounds.top, middle.y) - GUIDE_EDGE
  const right = Math.max(bounds.right, middle.x) + GUIDE_EDGE
  const bottom = Math.max(bounds.bottom, middle.y) + GUIDE_EDGE
  const shift = ({ x, y }: Point) => ({ x: x - left, y: y - top })

  return {
    size: { width: right - left, height: bottom - top },
    center: shift(middle),
    pieces: pieces.map((piece, index) => {
      const own = rings[index]!
      const number = numbers[index]!
      const isRepeated = numbers.filter((other) => other === number).length > 1
      const earlier = numbers.slice(0, index).filter((other) => other === number).length
      const mark = markPoint(own)
      return {
        label: isRepeated ? `${number}${letterFor(earlier)}` : String(number),
        number,
        name: piece.name,
        slotId: piece.slotId,
        runs: own
          .flatMap((ring) => runsOf(ring, rings.slice(index + 1)))
          .map((run) => ({ ...run, points: run.points.map(shift) })),
        markAt: shift(mark.point),
        markRoom: mark.room,
      }
    }),
  }
}

export function tilesFor(size: Size, area: Size): Tile[] {
  const pagesFor = (length: number, room: number) =>
    Math.max(1, Math.ceil((length - OVERLAP - 1e-6) / (room - OVERLAP)))
  const rows = pagesFor(size.height, area.height)
  const cols = pagesFor(size.width, area.width)
  return Array.from({ length: rows * cols }, (_, index) => {
    const row = Math.floor(index / cols)
    const col = index % cols
    return {
      row,
      col,
      rows,
      cols,
      x: col * (area.width - OVERLAP),
      y: row * (area.height - OVERLAP),
    }
  })
}

export function crossesFor(tile: Tile, area: Size): Point[] {
  const crosses: Point[] = []
  const upright = [tile.col > 0 ? tile.x : null, tile.col < tile.cols - 1 ? tile.x + area.width - OVERLAP : null]
  const flat = [tile.row > 0 ? tile.y : null, tile.row < tile.rows - 1 ? tile.y + area.height - OVERLAP : null]
  for (const x of upright) {
    if (x === null) continue
    for (const part of [0.25, 0.75]) {
      crosses.push({ x: x + OVERLAP / 2, y: tile.y + area.height * part })
    }
  }
  for (const y of flat) {
    if (y === null) continue
    for (const part of [0.25, 0.75]) {
      crosses.push({ x: tile.x + area.width * part, y: y + OVERLAP / 2 })
    }
  }
  return crosses
}

export function layOutTemplates(templates: Template[], area: Size): TemplatePage[] {
  const boxOf = ({ size }: Template): Size => ({
    width: Math.max(size.width, LABEL_WIDTH),
    height: size.height + LABEL_HEIGHT,
  })
  const fits = (template: Template) => {
    const box = boxOf(template)
    return box.width <= area.width && box.height <= area.height
  }
  const small = templates
    .filter(fits)
    .sort((a, b) => b.size.height - a.size.height || a.number - b.number)

  const pages: TemplatePage[] = []
  let items: { template: Template; x: number; y: number }[] = []
  let x = 0
  let y = 0
  let shelfHeight = 0
  for (const template of small) {
    const box = boxOf(template)
    if (x > 0 && x + box.width > area.width) {
      x = 0
      y += shelfHeight + PIECE_GAP
      shelfHeight = 0
    }
    if (items.length > 0 && y + box.height > area.height) {
      pages.push({ kind: 'pieces', items })
      items = []
      x = 0
      y = 0
      shelfHeight = 0
    }
    items.push({ template, x, y })
    x += box.width + PIECE_GAP
    shelfHeight = Math.max(shelfHeight, box.height)
  }
  if (items.length > 0) pages.push({ kind: 'pieces', items })

  for (const template of templates.filter((candidate) => !fits(candidate))) {
    for (const tile of tilesFor(template.size, area)) {
      pages.push({ kind: 'tile', template, tile })
    }
  }
  return pages
}

export function correctionAfterMeasuring(
  current: number,
  measured: number,
): { status: 'ready'; correction: number } | { status: 'checkPrinter' } {
  const correction = Math.round(((current * RULER_LENGTH) / measured) * 10000) / 10000
  const isAllowed = correction >= SMALLEST_CORRECTION && correction <= LARGEST_CORRECTION
  return isAllowed ? { status: 'ready', correction } : { status: 'checkPrinter' }
}
