import type { Point } from './pieces'
import type { PathNode } from './types'

export type Ring = Point[]
export type Bounds = { left: number; top: number; right: number; bottom: number }
export type Transform = { a: number; b: number; c: number; d: number; e: number; f: number }
export type Curve = [Point, Point, Point, Point]

const FLAT_STEP = 0.04
const MOST_STEPS = 64
const CORNER_TURN = 0.12
const SMOOTH_REACH = 1 / 3

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

export function cornerNode({ x, y }: Point): PathNode {
  return { x, y, inX: 0, inY: 0, outX: 0, outY: 0 }
}

export function curveBetween(from: PathNode, to: PathNode): Curve {
  return [
    { x: from.x, y: from.y },
    { x: from.x + from.outX, y: from.y + from.outY },
    { x: to.x + to.inX, y: to.y + to.inY },
    { x: to.x, y: to.y },
  ]
}

export function curvesOf(nodes: PathNode[]): Curve[] {
  return nodes.map((node, index) => curveBetween(node, nodes[(index + 1) % nodes.length]!))
}

export function pointOnCurve([p0, p1, p2, p3]: Curve, t: number): Point {
  const s = 1 - t
  const weights = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t] as const
  return {
    x: weights[0] * p0.x + weights[1] * p1.x + weights[2] * p2.x + weights[3] * p3.x,
    y: weights[0] * p0.y + weights[1] * p1.y + weights[2] * p2.y + weights[3] * p3.y,
  }
}

export function flatten(nodes: PathNode[], step = FLAT_STEP): Ring {
  return curvesOf(nodes).flatMap((curve) => {
    const [p0, p1, p2, p3] = curve
    const length = distance(p0, p1) + distance(p1, p2) + distance(p2, p3)
    const count = Math.min(MOST_STEPS, Math.max(1, Math.ceil(length / step)))
    return Array.from({ length: count }, (_, index) => pointOnCurve(curve, index / count))
  })
}

export function boundsOf(points: Point[]): Bounds {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
  for (const { x, y } of points) {
    bounds.left = Math.min(bounds.left, x)
    bounds.top = Math.min(bounds.top, y)
    bounds.right = Math.max(bounds.right, x)
    bounds.bottom = Math.max(bounds.bottom, y)
  }
  return bounds
}

export function boundsSize({ left, top, right, bottom }: Bounds) {
  return { width: right - left, height: bottom - top }
}

export function boundsCenter({ left, top, right, bottom }: Bounds): Point {
  return { x: (left + right) / 2, y: (top + bottom) / 2 }
}

export function ringLength(ring: Ring): number {
  return ring.reduce(
    (sum, point, index) => sum + distance(point, ring[(index + 1) % ring.length]!),
    0,
  )
}

export function ringArea(ring: Ring): number {
  const doubled = ring.reduce((sum, point, index) => {
    const next = ring[(index + 1) % ring.length]!
    return sum + point.x * next.y - next.x * point.y
  }, 0)
  return Math.abs(doubled) / 2
}

export function isInsideRing(ring: Ring, point: Point): boolean {
  let isInside = false
  ring.forEach((corner, index) => {
    const next = ring[(index + 1) % ring.length]!
    if (corner.y > point.y === next.y > point.y) return
    const crossing =
      corner.x + ((point.y - corner.y) / (next.y - corner.y)) * (next.x - corner.x)
    if (point.x < crossing) isInside = !isInside
  })
  return isInside
}

export function closestOnSegment(point: Point, from: Point, to: Point): Point {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const squared = dx * dx + dy * dy
  if (squared === 0) return from
  const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / squared
  const t = Math.min(1, Math.max(0, along))
  return { x: from.x + dx * t, y: from.y + dy * t }
}

export function distanceToRing(ring: Ring, point: Point): number {
  let closest = Infinity
  ring.forEach((corner, index) => {
    const next = ring[(index + 1) % ring.length]!
    closest = Math.min(closest, distance(point, closestOnSegment(point, corner, next)))
  })
  return closest
}

export function crossingPoint(a: Point, b: Point, c: Point, d: Point): Point | null {
  const cross = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
  if (Math.abs(cross) < 1e-12) return null
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / cross
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / cross
  const isOnBoth = t > -1e-9 && t < 1 - 1e-9 && u > -1e-9 && u < 1 - 1e-9
  return isOnBoth ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : null
}

export function crossesItself(ring: Ring): boolean {
  const count = ring.length
  for (let first = 0; first < count; first++) {
    for (let second = first + 2; second < count; second++) {
      if (first === 0 && second === count - 1) continue
      const crossing = crossingPoint(
        ring[first]!,
        ring[first + 1]!,
        ring[second]!,
        ring[(second + 1) % count]!,
      )
      if (crossing) return true
    }
  }
  return false
}

export function ringsCross(first: Ring, second: Ring): boolean {
  return first.some((a, i) => {
    const b = first[(i + 1) % first.length]!
    return second.some((c, j) => crossingPoint(a, b, c, second[(j + 1) % second.length]!))
  })
}

export const unchanged: Transform = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }

export function moveBy(x: number, y: number): Transform {
  return { ...unchanged, e: x, f: y }
}

export function scaleBy(x: number, y = x): Transform {
  return { ...unchanged, a: x, d: y }
}

export function rotateBy(degrees: number): Transform {
  const angle = (degrees * Math.PI) / 180
  const isQuarter = degrees % 90 === 0
  const cos = isQuarter ? Math.round(Math.cos(angle)) : Math.cos(angle)
  const sin = isQuarter ? Math.round(Math.sin(angle)) : Math.sin(angle)
  return { a: cos, b: sin, c: -sin, d: cos, e: 0, f: 0 }
}

function followedBy(first: Transform, next: Transform): Transform {
  return {
    a: next.a * first.a + next.c * first.b,
    b: next.b * first.a + next.d * first.b,
    c: next.a * first.c + next.c * first.d,
    d: next.b * first.c + next.d * first.d,
    e: next.a * first.e + next.c * first.f + next.e,
    f: next.b * first.e + next.d * first.f + next.f,
  }
}

export function inOrder(...steps: Transform[]): Transform {
  return steps.reduce(followedBy, unchanged)
}

export function around(center: Point, transform: Transform): Transform {
  return inOrder(moveBy(-center.x, -center.y), transform, moveBy(center.x, center.y))
}

export function transformPoint({ a, b, c, d, e, f }: Transform, { x, y }: Point): Point {
  return { x: a * x + c * y + e, y: b * x + d * y + f }
}

export function undoTransform({ a, b, c, d, e, f }: Transform): Transform {
  const scale = a * d - b * c
  return {
    a: d / scale,
    b: -b / scale,
    c: -c / scale,
    d: a / scale,
    e: (c * f - d * e) / scale,
    f: (b * e - a * f) / scale,
  }
}

export function transformNodes(nodes: PathNode[], transform: Transform): PathNode[] {
  const turnOnly = { ...transform, e: 0, f: 0 }
  return nodes.map((node) => {
    const { x, y } = transformPoint(transform, node)
    const handleIn = transformPoint(turnOnly, { x: node.inX, y: node.inY })
    const handleOut = transformPoint(turnOnly, { x: node.outX, y: node.outY })
    return {
      x,
      y,
      inX: handleIn.x,
      inY: handleIn.y,
      outX: handleOut.x,
      outY: handleOut.y,
    }
  })
}

export function pathData(rings: PathNode[][]): string {
  const at = ({ x, y }: Point) => `${round(x)} ${round(y)}`
  return rings
    .filter((nodes) => nodes.length > 0)
    .map((nodes) => {
      const curves = curvesOf(nodes).map(([, p1, p2, p3]) => `C${at(p1)} ${at(p2)} ${at(p3)}`)
      return `M${at(nodes[0]!)}${curves.join('')}Z`
    })
    .join('')
}

function round(value: number): number {
  return Math.round(value * 10000) / 10000
}

export function isCorner({ inX, inY, outX, outY }: PathNode): boolean {
  const lengthIn = Math.hypot(inX, inY)
  const lengthOut = Math.hypot(outX, outY)
  if (lengthIn < 1e-6 || lengthOut < 1e-6) return true
  const cross = Math.abs(inX * outY - inY * outX) / (lengthIn * lengthOut)
  const isOpposite = inX * outX + inY * outY < 0
  return !isOpposite || cross > CORNER_TURN
}

function changeNode(
  nodes: PathNode[],
  index: number,
  change: (node: PathNode) => PathNode,
): PathNode[] {
  return nodes.map((node, position) => (position === index ? change(node) : node))
}

export function moveNode(nodes: PathNode[], index: number, { x, y }: Point): PathNode[] {
  return changeNode(nodes, index, (node) => ({ ...node, x, y }))
}

export function makeCorner(nodes: PathNode[], index: number): PathNode[] {
  return changeNode(nodes, index, cornerNode)
}

function directionThrough(before: PathNode, node: PathNode, after: PathNode): Point {
  const across = distance(before, after)
  if (across > 1e-6) {
    return { x: (after.x - before.x) / across, y: (after.y - before.y) / across }
  }
  const x = before.x - node.x
  const y = before.y - node.y
  const length = Math.hypot(x, y) || 1
  const side = -y * after.inX + x * after.inY < 0 ? -1 : 1
  return { x: (-y / length) * side, y: (x / length) * side }
}

export function makeSmooth(nodes: PathNode[], index: number): PathNode[] {
  const before = nodes[(index + nodes.length - 1) % nodes.length]!
  const after = nodes[(index + 1) % nodes.length]!
  return changeNode(nodes, index, (node) => {
    const direction = directionThrough(before, node, after)
    const reachIn = distance(before, node) * SMOOTH_REACH
    const reachOut = distance(node, after) * SMOOTH_REACH
    return {
      x: node.x,
      y: node.y,
      inX: -direction.x * reachIn,
      inY: -direction.y * reachIn,
      outX: direction.x * reachOut,
      outY: direction.y * reachOut,
    }
  })
}

export function moveHandle(
  nodes: PathNode[],
  index: number,
  side: 'in' | 'out',
  point: Point,
): PathNode[] {
  return changeNode(nodes, index, (node) => {
    const x = point.x - node.x
    const y = point.y - node.y
    const moved =
      side === 'in' ? { ...node, inX: x, inY: y } : { ...node, outX: x, outY: y }
    const length = Math.hypot(x, y)
    if (isCorner(node) || length < 1e-6) return moved
    const other = side === 'in' ? Math.hypot(node.outX, node.outY) : Math.hypot(node.inX, node.inY)
    const opposite = { x: (-x / length) * other, y: (-y / length) * other }
    return side === 'in'
      ? { ...moved, outX: opposite.x, outY: opposite.y }
      : { ...moved, inX: opposite.x, inY: opposite.y }
  })
}

export function addNode(nodes: PathNode[], after: number, t: number): PathNode[] {
  const next = (after + 1) % nodes.length
  const from = nodes[after]!
  const to = nodes[next]!
  const [p0, p1, p2, p3] = curveBetween(from, to)
  const between = (a: Point, b: Point) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  const [q0, q1, q2] = [between(p0, p1), between(p1, p2), between(p2, p3)]
  const [r0, r1] = [between(q0, q1), between(q1, q2)]
  const middle = between(r0, r1)
  const added: PathNode = {
    ...middle,
    inX: r0.x - middle.x,
    inY: r0.y - middle.y,
    outX: r1.x - middle.x,
    outY: r1.y - middle.y,
  }
  const changed = nodes.map((node, index) => {
    let result = node
    if (index === after) result = { ...result, outX: q0.x - from.x, outY: q0.y - from.y }
    if (index === next) result = { ...result, inX: q2.x - to.x, inY: q2.y - to.y }
    return result
  })
  return [...changed.slice(0, after + 1), added, ...changed.slice(after + 1)]
}

export function removeNode(nodes: PathNode[], index: number): PathNode[] {
  return nodes.length <= 2 ? nodes : nodes.filter((_, position) => position !== index)
}

export function closestOnPath(
  nodes: PathNode[],
  point: Point,
): { after: number; t: number; distance: number } {
  let best = { after: 0, t: 0.5, distance: Infinity }
  curvesOf(nodes).forEach((curve, after) => {
    for (let step = 1; step < 40; step++) {
      const t = step / 40
      const away = distance(point, pointOnCurve(curve, t))
      if (away < best.distance) best = { after, t, distance: away }
    }
  })
  return best
}
