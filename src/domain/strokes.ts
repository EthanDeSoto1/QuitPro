import {
  boundsOf,
  boundsSize,
  type Curve,
  crossesItself,
  crossingPoint,
  distance,
  flatten,
  pointOnCurve,
  type Ring,
  ringArea,
  ringLength,
} from './paths'
import type { Point } from './pieces'
import type { PathNode } from './types'

export type StrokeResult =
  | { status: 'ready'; nodes: PathNode[] }
  | { status: 'tooSmall' }
  | { status: 'crossesItself' }

const SMALLEST_SIDE = 0.15
const SAMPLE_GAP = 0.05
const CORNER_ANGLE = (55 * Math.PI) / 180
const ENDS_TO_TRIM = 0.2
const MOST_ROUNDS = 8

function resample(points: Point[], count: number): Ring {
  const total = ringLength(points)
  const gap = total / count
  const samples: Ring = []
  let travelled = 0
  let next = 0
  points.forEach((from, index) => {
    const to = points[(index + 1) % points.length]!
    const length = distance(from, to)
    while (samples.length < count && next <= travelled + length && length > 0) {
      const t = (next - travelled) / length
      samples.push({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t })
      next += gap
    }
    travelled += length
  })
  return samples
}

function trimCrossedEnds(points: Point[]): Point[] {
  const reach = Math.floor(points.length * ENDS_TO_TRIM)
  for (let start = 0; start < reach; start++) {
    for (let end = points.length - 2; end > points.length - 2 - reach; end--) {
      if (end <= start + 1) break
      const crossing = crossingPoint(
        points[start]!,
        points[start + 1]!,
        points[end]!,
        points[end + 1]!,
      )
      if (crossing) return [crossing, ...points.slice(start + 1, end + 1)]
    }
  }
  return points
}

function wrapAround(ring: Ring, index: number): Point {
  return ring[((index % ring.length) + ring.length) % ring.length]!
}

function findCorners(ring: Ring): number[] {
  const window = Math.min(0.5, Math.max(0.1, ringLength(ring) * 0.03))
  const reach = Math.max(2, Math.round(window / (ringLength(ring) / ring.length)))
  const turns = ring.map((point, index) => {
    const before = wrapAround(ring, index - reach)
    const after = wrapAround(ring, index + reach)
    const first = Math.atan2(point.y - before.y, point.x - before.x)
    const second = Math.atan2(after.y - point.y, after.x - point.x)
    const turned = Math.abs(second - first)
    return Math.min(turned, 2 * Math.PI - turned)
  })
  return turns.flatMap((turned, index) => {
    if (turned < CORNER_ANGLE) return []
    for (let offset = 1; offset <= reach; offset++) {
      const before = turns[(index - offset + ring.length) % ring.length]!
      const after = turns[(index + offset) % ring.length]!
      if (before >= turned || after > turned) return []
    }
    return [index]
  })
}

function soften(ring: Ring, corners: number[]): Ring {
  const fixed = new Set(corners)
  let softened = ring
  for (let round = 0; round < 2; round++) {
    softened = softened.map((point, index, current) => {
      if (fixed.has(index)) return point
      const before = wrapAround(current, index - 1)
      const after = wrapAround(current, index + 1)
      return {
        x: (before.x + 2 * point.x + after.x) / 4,
        y: (before.y + 2 * point.y + after.y) / 4,
      }
    })
  }
  return softened
}

const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y })
const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y
const along = (from: Point, direction: Point, length: number): Point => ({
  x: from.x + direction.x * length,
  y: from.y + direction.y * length,
})

function directionOf(vector: Point): Point {
  const length = Math.hypot(vector.x, vector.y) || 1
  return { x: vector.x / length, y: vector.y / length }
}

function evenSpacing(points: Point[]): number[] {
  const lengths = [0]
  for (let index = 1; index < points.length; index++) {
    lengths.push(lengths[index - 1]! + distance(points[index - 1]!, points[index]!))
  }
  const total = lengths.at(-1) || 1
  return lengths.map((length) => length / total)
}

function bestCurve(points: Point[], times: number[], leaving: Point, arriving: Point): Curve {
  const first = points[0]!
  const last = points.at(-1)!
  let c00 = 0
  let c01 = 0
  let c11 = 0
  let x0 = 0
  let x1 = 0
  points.forEach((point, index) => {
    const t = times[index]!
    const s = 1 - t
    const b1 = 3 * s * s * t
    const b2 = 3 * s * t * t
    const startWeight = s * s * s + b1
    const endWeight = t * t * t + b2
    const a0 = { x: leaving.x * b1, y: leaving.y * b1 }
    const a1 = { x: arriving.x * b2, y: arriving.y * b2 }
    const rest = {
      x: point.x - first.x * startWeight - last.x * endWeight,
      y: point.y - first.y * startWeight - last.y * endWeight,
    }
    c00 += dot(a0, a0)
    c01 += dot(a0, a1)
    c11 += dot(a1, a1)
    x0 += dot(a0, rest)
    x1 += dot(a1, rest)
  })
  const scale = c00 * c11 - c01 * c01
  const reach = distance(first, last)
  let startLength = scale === 0 ? 0 : (x0 * c11 - x1 * c01) / scale
  let endLength = scale === 0 ? 0 : (c00 * x1 - c01 * x0) / scale
  if (startLength < reach * 0.01 || endLength < reach * 0.01) {
    startLength = reach / 3
    endLength = reach / 3
  }
  return [first, along(first, leaving, startLength), along(last, arriving, endLength), last]
}

function improveTime(curve: Curve, point: Point, t: number): number {
  const [p0, p1, p2, p3] = curve
  const s = 1 - t
  const away = minus(pointOnCurve(curve, t), point)
  const [d0, d1, d2] = [minus(p1, p0), minus(p2, p1), minus(p3, p2)]
  const speed = {
    x: 3 * (s * s * d0.x + 2 * s * t * d1.x + t * t * d2.x),
    y: 3 * (s * s * d0.y + 2 * s * t * d1.y + t * t * d2.y),
  }
  const [e0, e1] = [minus(d1, d0), minus(d2, d1)]
  const bend = { x: 6 * (s * e0.x + t * e1.x), y: 6 * (s * e0.y + t * e1.y) }
  const slope = dot(speed, speed) + dot(away, bend)
  if (Math.abs(slope) < 1e-12) return t
  return Math.min(1, Math.max(0, t - dot(away, speed) / slope))
}

function fitCurves(points: Point[], leaving: Point, arriving: Point, tolerance: number): Curve[] {
  if (points.length <= 2) {
    const [first, last] = [points[0]!, points.at(-1)!]
    const reach = distance(first, last) / 3
    return [[first, along(first, leaving, reach), along(last, arriving, reach), last]]
  }
  let times = evenSpacing(points)
  let worst = { index: 0, away: Infinity }
  for (let round = 0; round < MOST_ROUNDS; round++) {
    const curve = bestCurve(points, times, leaving, arriving)
    worst = { index: Math.floor(points.length / 2), away: 0 }
    points.forEach((point, index) => {
      const away = distance(point, pointOnCurve(curve, times[index]!))
      if (away > worst.away) worst = { index, away }
    })
    if (worst.away <= tolerance) return [curve]
    if (worst.away > tolerance * 8) break
    times = times.map((t, index) => improveTime(curve, points[index]!, t))
  }
  const split = Math.min(points.length - 2, Math.max(1, worst.index))
  const reach = Math.min(2, split, points.length - 1 - split)
  const backward = directionOf(minus(points[split - reach]!, points[split + reach]!))
  const forward = { x: -backward.x, y: -backward.y }
  return [
    ...fitCurves(points.slice(0, split + 1), leaving, backward, tolerance),
    ...fitCurves(points.slice(split), forward, arriving, tolerance),
  ]
}

function nodesFrom(curves: Curve[]): PathNode[] {
  return curves.map(([start, control], index) => {
    const before = curves[(index + curves.length - 1) % curves.length]!
    return {
      x: start.x,
      y: start.y,
      inX: before[2].x - start.x,
      inY: before[2].y - start.y,
      outX: control.x - start.x,
      outY: control.y - start.y,
    }
  })
}

function fitRing(ring: Ring, corners: number[], tolerance: number): PathNode[] {
  const reach = Math.min(3, Math.floor(ring.length / 8))
  if (corners.length === 0) {
    const direction = directionOf(minus(wrapAround(ring, reach), wrapAround(ring, -reach)))
    const opposite = { x: -direction.x, y: -direction.y }
    return nodesFrom(fitCurves([...ring, ring[0]!], direction, opposite, tolerance))
  }
  const curves = corners.flatMap((corner, position) => {
    const nextCorner = corners[position + 1] ?? corners[0]! + ring.length
    const points = Array.from({ length: nextCorner - corner + 1 }, (_, step) =>
      wrapAround(ring, corner + step),
    )
    const near = Math.min(reach, points.length - 1)
    const leaving = directionOf(minus(points[near]!, points[0]!))
    const arriving = directionOf(minus(points[points.length - 1 - near]!, points.at(-1)!))
    return fitCurves(points, leaving, arriving, tolerance)
  })
  return nodesFrom(curves)
}

export function shapeFromStroke(stroke: Point[]): StrokeResult {
  const points = trimCrossedEnds(
    stroke.filter((point, index) => index === 0 || distance(point, stroke[index - 1]!) > 0.005),
  )
  if (points.length < 3) return { status: 'tooSmall' }
  const { width, height } = boundsSize(boundsOf(points))
  if (Math.min(width, height) < SMALLEST_SIDE) return { status: 'tooSmall' }

  const count = Math.min(400, Math.max(40, Math.round(ringLength(points) / SAMPLE_GAP)))
  const ring = resample(points, count)
  if (crossesItself(ring)) return { status: 'crossesItself' }
  if (ringArea(ring) < SMALLEST_SIDE ** 2 / 2) return { status: 'tooSmall' }
  const corners = findCorners(ring)
  const tolerance = Math.max(0.015, Math.hypot(width, height) * 0.008)
  const nodes = fitRing(soften(ring, corners), corners, tolerance)
  return crossesItself(flatten(nodes)) ? { status: 'crossesItself' } : { status: 'ready', nodes }
}
