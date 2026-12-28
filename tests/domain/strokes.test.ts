import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import {
  addNode,
  boundsOf,
  boundsSize,
  crossesItself,
  distance,
  distanceToRing,
  flatten,
  isCorner,
  makeCorner,
  makeSmooth,
  ringArea,
  rotateBy,
  transformPoint,
  undoTransform,
} from '../../src/domain/paths'
import type { Point } from '../../src/domain/pieces'
import { shapeFromStroke } from '../../src/domain/strokes'

function circleStroke(radius: number, count = 90, wobble = 0, turns = 1): Point[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * 2 * Math.PI * turns
    const reach = radius + wobble * Math.sin(index * 2.7)
    return { x: 5 + Math.cos(angle) * reach, y: 5 + Math.sin(angle) * reach }
  })
}

function polygonStroke(corners: Point[], stepsPerSide = 25): Point[] {
  return corners.flatMap((from, index) => {
    const to = corners[(index + 1) % corners.length]!
    return Array.from({ length: stepsPerSide }, (_, step) => ({
      x: from.x + ((to.x - from.x) * step) / stepsPerSide,
      y: from.y + ((to.y - from.y) * step) / stepsPerSide,
    }))
  })
}

function readyNodes(stroke: Point[]) {
  const result = shapeFromStroke(stroke)
  if (result.status !== 'ready') throw new Error(result.status)
  return result.nodes
}

describe('turning a drawn line into a shape', () => {
  test('a shaky circle becomes a round shape with few points', () => {
    const nodes = readyNodes(circleStroke(2, 90, 0.02))
    expect(nodes.length).toBeLessThanOrEqual(12)
    expect(nodes.some(isCorner)).toBe(false)
    for (const point of flatten(nodes)) {
      expect(Math.abs(distance(point, { x: 5, y: 5 }) - 2)).toBeLessThan(0.08)
    }
  })

  test('a square keeps four sharp corners', () => {
    const corners = [
      { x: 1, y: 1 },
      { x: 5, y: 1 },
      { x: 5, y: 5 },
      { x: 1, y: 5 },
    ]
    const nodes = readyNodes(polygonStroke(corners).slice(0, 98))
    expect(nodes.filter(isCorner)).toHaveLength(4)
    for (const corner of corners) {
      expect(Math.min(...nodes.map((node) => distance(node, corner)))).toBeLessThan(0.1)
    }
  })

  test('a leaf keeps both tips', () => {
    const side = (sign: number) =>
      Array.from({ length: 40 }, (_, index) => ({
        x: index / 10,
        y: sign * 0.9 * Math.sin((index / 40) * Math.PI),
      }))
    const lower = side(1).map(({ x, y }) => ({ x: 4 - x, y }))
    const nodes = readyNodes([...side(-1), ...lower])
    expect(nodes.filter(isCorner)).toHaveLength(2)
    expect(boundsSize(boundsOf(flatten(nodes))).width).toBeCloseTo(4, 1)
  })

  test('ends that cross a little are trimmed', () => {
    const start = [
      { x: 1.8, y: 0.6 },
      { x: 2.2, y: 1.2 },
    ]
    const box = [
      { x: 5, y: 1 },
      { x: 5, y: 5 },
      { x: 1, y: 5 },
      { x: 1, y: 1 },
    ]
    const stroke = [...start, ...polygonStroke(box).slice(0, 78), { x: 3, y: 0.9 }]
    expect(shapeFromStroke(stroke).status).toBe('ready')
  })

  test('a figure eight and a dot are refused', () => {
    const eight = Array.from({ length: 100 }, (_, index) => {
      const angle = (index / 100) * 2 * Math.PI + 0.4
      return { x: 3 * Math.sin(angle), y: 1.5 * Math.sin(angle * 2) }
    })
    expect(shapeFromStroke(eight)).toEqual({ status: 'crossesItself' })
    expect(shapeFromStroke(circleStroke(0.04))).toEqual({ status: 'tooSmall' })
    expect(shapeFromStroke([])).toEqual({ status: 'tooSmall' })
  })

  test('any smooth blob is followed closely and never crosses itself', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: -0.16, max: 0.16, noNaN: true }), { minLength: 3, maxLength: 3 }),
        fc.double({ min: 0.5, max: 5, noNaN: true }),
        (waves, radius) => {
          const stroke = Array.from({ length: 160 }, (_, index) => {
            const angle = (index / 160) * 2 * Math.PI
            const wave = waves.reduce((sum, size, k) => sum + size * Math.cos((k + 2) * angle), 1)
            return { x: Math.cos(angle) * radius * wave, y: Math.sin(angle) * radius * wave }
          })
          const outline = flatten(readyNodes(stroke))
          expect(crossesItself(outline)).toBe(false)
          for (const point of stroke) {
            expect(distanceToRing(outline, point)).toBeLessThan(0.02 + radius * 0.08)
          }
        },
      ),
    )
  })
})

describe('editing points', () => {
  const nodes = readyNodes(circleStroke(2))

  test('adding a point leaves the outline where it was', () => {
    const added = addNode(nodes, 0, 0.4)
    expect(added).toHaveLength(nodes.length + 1)
    expect(ringArea(flatten(added, 0.01))).toBeCloseTo(ringArea(flatten(nodes, 0.01)), 2)
  })

  test('a point can be a corner or smooth', () => {
    const sharp = makeCorner(nodes, 0)
    expect(isCorner(sharp[0]!)).toBe(true)
    expect(isCorner(makeSmooth(sharp, 0)[0]!)).toBe(false)
  })

  test('undoing a transform returns every point', () => {
    const turned = { ...rotateBy(33), e: 4, f: -2 }
    const point = { x: 1.5, y: 7 }
    const back = transformPoint(undoTransform(turned), transformPoint(turned, point))
    expect(back.x).toBeCloseTo(point.x)
    expect(back.y).toBeCloseTo(point.y)
  })
})
