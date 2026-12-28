import {
  around,
  type Bounds,
  boundsCenter,
  boundsOf,
  boundsSize,
  crossesItself,
  distanceToRing,
  flatten,
  inOrder,
  isInsideRing,
  moveBy,
  pathData,
  type Ring,
  ringsCross,
  rotateBy,
  scaleBy,
  type Transform,
  transformNodes,
  transformPoint,
  undoTransform,
} from './paths'
import type { Point } from './pieces'
import type {
  AppliqueDesign,
  AppliquePiece,
  AppliquePlacement,
  Block,
  BlockSlot,
  PathNode,
  SlotId,
} from './types'

export const NARROW = 0.25
export const SMALLEST_DESIGN = 1
export const LARGEST_DESIGN = 120
const ROUNDING = 0.005
const TOUCHING = 0.02
const TIP_LENGTH = 1
const DUPLICATE_SHIFT = 0.5

export type AppliqueWarning =
  | { kind: 'crossesItself'; pieceId: string }
  | { kind: 'narrow'; pieceId: string; at: Point }
  | { kind: 'thinOverlap'; pieceId: string; otherId: string }

const savedOutlines = new WeakMap<PathNode[], Ring>()
const savedNarrowParts = new WeakMap<AppliquePiece, Point | null>()

export function outlineOf(nodes: PathNode[]): Ring {
  const saved = savedOutlines.get(nodes)
  if (saved) return saved
  const outline = flatten(nodes)
  savedOutlines.set(nodes, outline)
  return outline
}

export function piecePath(piece: Pick<AppliquePiece, 'nodes' | 'holes'>): string {
  return pathData([piece.nodes, ...piece.holes])
}

export function piecesBounds(pieces: Pick<AppliquePiece, 'nodes'>[]): Bounds {
  return boundsOf(pieces.flatMap((piece) => outlineOf(piece.nodes)))
}

export function isOnPiece(piece: AppliquePiece, point: Point): boolean {
  return (
    isInsideRing(outlineOf(piece.nodes), point) &&
    !piece.holes.some((hole) => isInsideRing(outlineOf(hole), point))
  )
}

export function pieceAt(pieces: AppliquePiece[], point: Point, reach = 0): AppliquePiece | null {
  const topFirst = [...pieces].reverse()
  return (
    topFirst.find((piece) => isOnPiece(piece, point)) ??
    topFirst.find((piece) => distanceToRing(outlineOf(piece.nodes), point) <= reach) ??
    null
  )
}

export function withGroups(pieces: AppliquePiece[], ids: string[]): string[] {
  const groups = new Set(
    pieces.filter((piece) => ids.includes(piece.id)).map((piece) => piece.groupId),
  )
  return pieces
    .filter((piece) => ids.includes(piece.id) || (piece.groupId && groups.has(piece.groupId)))
    .map((piece) => piece.id)
}

function editPieces(
  design: AppliqueDesign,
  ids: string[],
  edit: (piece: AppliquePiece) => AppliquePiece,
): AppliqueDesign {
  if (ids.length === 0) return design
  return {
    ...design,
    pieces: design.pieces.map((piece) => (ids.includes(piece.id) ? edit(piece) : piece)),
  }
}

export function changePieces(
  design: AppliqueDesign,
  ids: string[],
  changes: Partial<AppliquePiece>,
): AppliqueDesign {
  return editPieces(design, ids, (piece) => ({ ...piece, ...changes }))
}

export function transformPiece(piece: AppliquePiece, transform: Transform): AppliquePiece {
  return {
    ...piece,
    nodes: transformNodes(piece.nodes, transform),
    holes: piece.holes.map((hole) => transformNodes(hole, transform)),
  }
}

export function transformPieces(
  design: AppliqueDesign,
  ids: string[],
  transform: Transform,
): AppliqueDesign {
  return editPieces(design, ids, (piece) => transformPiece(piece, transform))
}

export function transformInPlace(
  design: AppliqueDesign,
  ids: string[],
  transform: Transform,
): AppliqueDesign {
  const chosen = design.pieces.filter((piece) => ids.includes(piece.id))
  if (chosen.length === 0) return design
  return transformPieces(design, ids, around(boundsCenter(piecesBounds(chosen)), transform))
}

export function addPieces(design: AppliqueDesign, pieces: AppliquePiece[]): AppliqueDesign {
  return { ...design, pieces: [...design.pieces, ...pieces] }
}

export function removePieces(design: AppliqueDesign, ids: string[]): AppliqueDesign {
  return { ...design, pieces: design.pieces.filter((piece) => !ids.includes(piece.id)) }
}

export function duplicatePieces(
  design: AppliqueDesign,
  ids: string[],
  newId: () => string,
): { design: AppliqueDesign; ids: string[] } {
  const newGroups = new Map<string, string>()
  const copyGroup = (groupId: string | null) => {
    if (!groupId) return null
    if (!newGroups.has(groupId)) newGroups.set(groupId, newId())
    return newGroups.get(groupId)!
  }
  const copies = design.pieces
    .filter((piece) => ids.includes(piece.id))
    .map((piece) => ({
      ...transformPiece(piece, moveBy(DUPLICATE_SHIFT, DUPLICATE_SHIFT)),
      id: newId(),
      groupId: copyGroup(piece.groupId),
    }))
  return { design: addPieces(design, copies), ids: copies.map((piece) => piece.id) }
}

export function moveLayers(
  design: AppliqueDesign,
  ids: string[],
  direction: 'up' | 'down',
): AppliqueDesign {
  const pieces = direction === 'up' ? [...design.pieces].reverse() : [...design.pieces]
  for (let index = 1; index < pieces.length; index++) {
    const piece = pieces[index]!
    const next = pieces[index - 1]!
    if (!ids.includes(piece.id) || ids.includes(next.id)) continue
    pieces[index] = next
    pieces[index - 1] = piece
  }
  return { ...design, pieces: direction === 'up' ? pieces.reverse() : pieces }
}

export function addHole(piece: AppliquePiece, hole: PathNode[]): AppliquePiece | null {
  const outline = outlineOf(piece.nodes)
  const ring = outlineOf(hole)
  const others = piece.holes.map(outlineOf)
  const isInside =
    ring.every((point) => isInsideRing(outline, point)) &&
    !ringsCross(outline, ring) &&
    others.every(
      (other) =>
        !ringsCross(other, ring) &&
        !isInsideRing(other, ring[0]!) &&
        !isInsideRing(ring, other[0]!),
    )
  return isInside ? { ...piece, holes: [...piece.holes, hole] } : null
}

function rayDistance(from: Point, direction: Point, a: Point, b: Point): number {
  const side = { x: b.x - a.x, y: b.y - a.y }
  const cross = direction.x * side.y - direction.y * side.x
  if (Math.abs(cross) < 1e-12) return Infinity
  const toStart = { x: a.x - from.x, y: a.y - from.y }
  const along = (toStart.x * side.y - toStart.y * side.x) / cross
  const across = (toStart.x * direction.y - toStart.y * direction.x) / cross
  return along > 1e-6 && across >= 0 && across <= 1 ? along : Infinity
}

function lengthsAlong(ring: Ring): number[] {
  const lengths = [0]
  ring.forEach((point, index) => {
    const next = ring[(index + 1) % ring.length]!
    lengths.push(lengths[index]! + Math.hypot(next.x - point.x, next.y - point.y))
  })
  return lengths
}

export function findNarrowPart(piece: AppliquePiece): Point | null {
  const saved = savedNarrowParts.get(piece)
  if (saved !== undefined) return saved
  const found = searchNarrowPart(piece)
  savedNarrowParts.set(piece, found)
  return found
}

function searchNarrowPart(piece: AppliquePiece): Point | null {
  const rings = [outlineOf(piece.nodes), ...piece.holes.map(outlineOf)]
  const { width, height } = boundsSize(boundsOf(rings[0]!))
  const limit = NARROW - ROUNDING
  if (Math.min(width, height) < limit) return boundsCenter(boundsOf(rings[0]!))

  for (const ring of rings) {
    const lengths = lengthsAlong(ring)
    const total = lengths.at(-1)!
    for (let index = 0; index < ring.length; index++) {
      const from = ring[index]!
      const to = ring[(index + 1) % ring.length]!
      const size = Math.hypot(to.x - from.x, to.y - from.y)
      if (size < 1e-9) continue
      const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }
      const sideways = { x: -(to.y - from.y) / size, y: (to.x - from.x) / size }
      const isInward = isOnPiece(piece, {
        x: middle.x + sideways.x * 0.002,
        y: middle.y + sideways.y * 0.002,
      })
      const inward = isInward ? sideways : { x: -sideways.x, y: -sideways.y }
      const here = lengths[index]! + size / 2

      for (const other of rings) {
        const otherLengths = other === ring ? lengths : null
        for (let position = 0; position < other.length; position++) {
          const start = other[position]!
          if (Math.abs(start.x - middle.x) > 4 && Math.abs(start.y - middle.y) > 4) continue
          const away = rayDistance(middle, inward, start, other[(position + 1) % other.length]!)
          if (away >= limit) continue
          if (otherLengths) {
            const apart = Math.abs(otherLengths[position]! - here)
            if (Math.min(apart, total - apart) < TIP_LENGTH) continue
          }
          return { x: middle.x + (inward.x * away) / 2, y: middle.y + (inward.y * away) / 2 }
        }
      }
    }
  }
  return null
}

function deepestInside(points: Ring, ring: Ring): number {
  let deepest = 0
  for (const point of points) {
    if (isInsideRing(ring, point)) deepest = Math.max(deepest, distanceToRing(ring, point))
  }
  return deepest
}

function haveThinOverlap(first: AppliquePiece, second: AppliquePiece): boolean {
  const a = outlineOf(first.nodes)
  const b = outlineOf(second.nodes)
  const boundsA = boundsOf(a)
  const boundsB = boundsOf(b)
  const isApart =
    boundsA.left > boundsB.right + TOUCHING ||
    boundsB.left > boundsA.right + TOUCHING ||
    boundsA.top > boundsB.bottom + TOUCHING ||
    boundsB.top > boundsA.bottom + TOUCHING
  if (isApart) return false
  const overlap = Math.max(deepestInside(a, b), deepestInside(b, a))
  if (overlap >= NARROW - ROUNDING) return false
  return (
    overlap > 0 || ringsCross(a, b) || a.some((point) => distanceToRing(b, point) < TOUCHING)
  )
}

export function findWarnings(pieces: AppliquePiece[]): AppliqueWarning[] {
  const warnings: AppliqueWarning[] = []
  pieces.forEach((piece, index) => {
    if (crossesItself(outlineOf(piece.nodes))) {
      warnings.push({ kind: 'crossesItself', pieceId: piece.id })
    } else {
      const at = findNarrowPart(piece)
      if (at) warnings.push({ kind: 'narrow', pieceId: piece.id, at })
    }
    for (const other of pieces.slice(index + 1)) {
      if (haveThinOverlap(piece, other)) {
        warnings.push({ kind: 'thinOverlap', pieceId: piece.id, otherId: other.id })
      }
    }
  })
  return warnings
}

export function resizeDesign(
  design: AppliqueDesign,
  width: number,
  height: number,
): AppliqueDesign {
  const shift = moveBy((width - design.width) / 2, (height - design.height) / 2)
  return {
    ...design,
    width,
    height,
    pieces: design.pieces.map((piece) => transformPiece(piece, shift)),
    trace: design.trace && {
      ...design.trace,
      x: design.trace.x + shift.e,
      y: design.trace.y + shift.f,
    },
  }
}

export function placementTransform(
  placement: AppliquePlacement,
  design: Pick<AppliqueDesign, 'width' | 'height'>,
): Transform {
  return inOrder(
    moveBy(-design.width / 2, -design.height / 2),
    scaleBy(placement.flipped ? -placement.scale : placement.scale, placement.scale),
    rotateBy(placement.rotation),
    moveBy(placement.x, placement.y),
  )
}

export type Designs = ReadonlyMap<string, AppliqueDesign>

export function placementAt(
  placements: AppliquePlacement[],
  designs: Designs,
  point: Point,
  reach = 0,
): AppliquePlacement | null {
  const found = [...placements].reverse().find((placement) => {
    const design = designs.get(placement.designId)
    if (!design) return false
    const inside = transformPoint(undoTransform(placementTransform(placement, design)), point)
    return pieceAt(design.pieces, inside, reach / placement.scale) !== null
  })
  return found ?? null
}

export function appliqueColors(
  design: Pick<AppliqueDesign, 'slots'>,
  slotFabrics: Record<SlotId, string>,
  colorOf: (fabricOrSlotId: string) => string | undefined,
): Map<SlotId, string> {
  return new Map(
    design.slots.map(({ id, color }) => [id, colorOf(slotFabrics[id] ?? '') ?? color]),
  )
}

export function isSlotInDesign(design: Pick<AppliqueDesign, 'pieces'>, slotId: SlotId): boolean {
  return design.pieces.some((piece) => piece.slotId === slotId)
}

export function replaceRing(piece: AppliquePiece, ring: number, nodes: PathNode[]): AppliquePiece {
  if (ring === 0) return { ...piece, nodes }
  return {
    ...piece,
    holes: piece.holes.map((hole, index) => (index === ring - 1 ? nodes : hole)),
  }
}

export function ringNodes(piece: AppliquePiece, ring: number): PathNode[] {
  return ring === 0 ? piece.nodes : (piece.holes[ring - 1] ?? piece.nodes)
}

export function hasCleanRings(piece: AppliquePiece): boolean {
  const rings = [piece.nodes, ...piece.holes].map(outlineOf)
  if (rings.some(crossesItself)) return false
  return rings.every((ring, index) =>
    rings.slice(index + 1).every((other) => !ringsCross(ring, other)),
  )
}

export function newPlacement(
  design: AppliqueDesign,
  center: Point,
  room: number,
  slotFabrics: Record<SlotId, string>,
  id: string,
): AppliquePlacement {
  const largest = Math.max(design.width, design.height)
  return {
    id,
    designId: design.id,
    x: center.x,
    y: center.y,
    scale: largest > room ? room / largest : 1,
    rotation: 0,
    flipped: false,
    slotFabrics,
  }
}

export type HasApplique = { applique: AppliquePlacement[] }

export function changePlacement<T extends HasApplique>(
  parent: T,
  id: string,
  changes: Partial<AppliquePlacement>,
): T {
  return {
    ...parent,
    applique: parent.applique.map((placement) =>
      placement.id === id ? { ...placement, ...changes } : placement,
    ),
  }
}

export function removePlacement<T extends HasApplique>(parent: T, id: string): T {
  return { ...parent, applique: parent.applique.filter((placement) => placement.id !== id) }
}

export function movePlacementLayer<T extends HasApplique>(
  parent: T,
  id: string,
  step: 1 | -1,
): T {
  const from = parent.applique.findIndex((placement) => placement.id === id)
  const to = from + step
  if (from === -1 || to < 0 || to >= parent.applique.length) return parent
  const applique = [...parent.applique]
  const [moved] = applique.splice(from, 1)
  applique.splice(to, 0, moved!)
  return { ...parent, applique }
}

export function addDesignToBlock(
  block: Block,
  design: AppliqueDesign,
  room: number,
  id: string,
  nextSlot: (slots: BlockSlot[]) => BlockSlot | null,
): Block {
  let slots = block.slots
  const slotFabrics: Record<SlotId, SlotId> = {}
  for (const { id: designSlot, label, color } of design.slots) {
    if (!isSlotInDesign(design, designSlot)) continue
    const same = slots.find((slot) => slot.color.toUpperCase() === color.toUpperCase())
    const added = same ? null : nextSlot(slots)
    if (added) slots = [...slots, { ...added, label: label || added.label, color }]
    slotFabrics[designSlot] = (same ?? added ?? slots[0]!).id
  }
  const middle = (block.gridSize * block.cell) / 16
  const placement = newPlacement(design, { x: middle, y: middle }, room, slotFabrics, id)
  return { ...block, slots, applique: [...block.applique, placement] }
}
