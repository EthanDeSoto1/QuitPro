import * as fc from 'fast-check'
import { describe, expect, test } from 'vitest'
import { newAppliqueDesign, newId } from '../../src/data/records'
import { duplicatePieces } from '../../src/domain/applique'
import { makeLetters, makeShape } from '../../src/domain/appliqueShapes'
import { plainLetters } from '../../src/domain/letterStyles'
import {
  correctionAfterMeasuring,
  crossesFor,
  layOutTemplates,
  makeTemplates,
  OVERLAP,
  tilesFor,
} from '../../src/domain/templates'
import type { AppliqueDesign, AppliquePiece } from '../../src/domain/types'

const area = { width: 7.5, height: 8.5 }
const plain = { scale: 1, flipped: false, direction: 'notMirrored', copies: 1 } as const

const designOf = (pieces: AppliquePiece[]): AppliqueDesign => ({
  ...newAppliqueDesign('Test', { width: 10, height: 10 }),
  pieces,
})

describe('templates', () => {
  const heart = makeShape('heart', { x: 5, y: 5 }, 'A', newId)

  test('same shapes are listed once with a quantity', () => {
    const design = duplicatePieces(designOf([heart]), [heart.id], newId).design
    const apart = {
      ...design,
      pieces: [design.pieces[0]!, makeShape('heart', { x: 1, y: 1 }, 'A', newId)],
    }
    const { templates, numbers } = makeTemplates(apart, { ...plain, copies: 3 })
    expect(templates).toHaveLength(1)
    expect(templates[0]!.quantity).toBe(6)
    expect(numbers).toEqual([1, 1])
  })

  test('a covered edge is marked, and a hole is not a cover', () => {
    const cover = makeShape('circle', { x: 5, y: 4 }, 'B', newId)
    const { templates } = makeTemplates(designOf([heart, cover]), plain)
    expect(templates[0]!.runs.some((run) => run.isCovered)).toBe(true)
    expect(templates[1]!.runs.every((run) => !run.isCovered)).toBe(true)
  })

  test('mirroring flips the shape, and flipping a mirrored print flips it back', () => {
    const letter = makeLetters('L', plainLetters, 3, { x: 5, y: 5 }, 'A', newId)
    const leftReach = (options: Partial<Parameters<typeof makeTemplates>[1]>) => {
      const template = makeTemplates(designOf(letter), { ...plain, ...options }).templates[0]!
      const top = template.runs.flatMap((run) => run.points).filter((point) => point.y < 1)
      return Math.min(...top.map((point) => point.x))
    }
    expect(leftReach({})).toBeCloseTo(0, 1)
    expect(leftReach({ direction: 'mirrored' })).toBeGreaterThan(0.8)
    expect(leftReach({ direction: 'mirrored', flipped: true })).toBeCloseTo(0, 1)
  })

  test('a larger placement gives larger templates', () => {
    const size = makeTemplates(designOf([heart]), plain).templates[0]!.size
    const doubled = makeTemplates(designOf([heart]), { ...plain, scale: 2 }).templates[0]!.size
    expect(doubled.width).toBeCloseTo(size.width * 2, 5)
  })

  test('small pieces share pages without touching or leaving the page', () => {
    const word = makeLetters('Quilts 2026', plainLetters, 2, { x: 5, y: 5 }, 'A', newId)
    const { templates } = makeTemplates(designOf(word), plain)
    const pages = layOutTemplates(templates, area)
    const placed = pages.flatMap((page) => (page.kind === 'pieces' ? page.items : []))
    expect(placed).toHaveLength(templates.length)
    for (const { template, x, y } of placed) {
      expect(x + template.size.width).toBeLessThanOrEqual(area.width)
      expect(y + template.size.height).toBeLessThanOrEqual(area.height)
    }
    for (const page of pages) {
      if (page.kind !== 'pieces') continue
      page.items.forEach((a, index) => {
        for (const b of page.items.slice(index + 1)) {
          const isApart =
            a.x + a.template.size.width <= b.x ||
            b.x + b.template.size.width <= a.x ||
            a.y + a.template.size.height <= b.y ||
            b.y + b.template.size.height <= a.y
          expect(isApart).toBe(true)
        }
      })
    }
  })
})

test('split pages cover any size, overlap by half an inch and share their crosses', () => {
  const length = fc.double({ min: 0.5, max: 60, noNaN: true })
  fc.assert(
    fc.property(length, length, (width, height) => {
      const tiles = tilesFor({ width, height }, area)
      const last = tiles.at(-1)!
      expect(last.x + area.width).toBeGreaterThanOrEqual(width - 1e-5)
      expect(last.y + area.height).toBeGreaterThanOrEqual(height - 1e-5)
      if (last.cols > 1) expect(last.x + OVERLAP).toBeLessThan(width)
      for (const tile of tiles) {
        const right = tiles.find((other) => other.row === tile.row && other.col === tile.col + 1)
        if (!right) continue
        expect(tile.x + area.width - right.x).toBeCloseTo(OVERLAP)
        const shared = crossesFor(tile, area).filter(({ x }) => x > right.x && x < right.x + OVERLAP)
        expect(shared).toHaveLength(2)
        const theirs = crossesFor(right, area)
        for (const cross of shared) {
          expect(
            theirs.some(
              ({ x, y }) => Math.abs(x - cross.x) < 1e-9 && Math.abs(y - cross.y) < 1e-9,
            ),
          ).toBe(true)
        }
      }
    }),
  )
})

test('a measured ruler line gives the correction', () => {
  expect(correctionAfterMeasuring(1, 5.75)).toEqual({ status: 'ready', correction: 1.0435 })
  expect(correctionAfterMeasuring(1.0435, 6)).toEqual({ status: 'ready', correction: 1.0435 })
  expect(correctionAfterMeasuring(1, 5)).toEqual({ status: 'checkPrinter' })
  expect(correctionAfterMeasuring(1, 7)).toEqual({ status: 'checkPrinter' })
})
