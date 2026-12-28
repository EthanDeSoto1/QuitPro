import { describe, expect, test } from 'vitest'
import { newAppliqueDesign, newId } from '../../src/data/records'
import {
  addHole,
  addPieces,
  duplicatePieces,
  findWarnings,
  isOnPiece,
  moveLayers,
  pieceAt,
  placementAt,
  placementTransform,
  piecesBounds,
  resizeDesign,
  transformInPlace,
  transformPiece,
  withGroups,
} from '../../src/domain/applique'
import { makeLetters, makeShape, shapeNames } from '../../src/domain/appliqueShapes'
import { letterStyles, plainLetters } from '../../src/domain/letterStyles'
import {
  boundsSize,
  cornerNode,
  moveBy,
  rotateBy,
  scaleBy,
  transformPoint,
} from '../../src/domain/paths'
import type { AppliqueDesign, AppliquePiece } from '../../src/domain/types'

const middle = { x: 5, y: 5 }
const shape = (name: (typeof shapeNames)[number], at = middle) => makeShape(name, at, 'A', newId)

function box(left: number, top: number, width: number, height: number): AppliquePiece {
  const corners = [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height },
  ]
  return {
    id: newId(),
    name: 'Box',
    nodes: corners.map(cornerNode),
    holes: [],
    slotId: 'A',
    groupId: null,
  }
}

function designOf(...pieces: AppliquePiece[]): AppliqueDesign {
  return { ...newAppliqueDesign('Test', { width: 10, height: 10 }), pieces }
}

const kindsOf = (...pieces: AppliquePiece[]) => findWarnings(pieces).map((found) => found.kind)

describe('starter shapes', () => {
  test.each(shapeNames)('%s is centered, simple and wide enough to cut', (name) => {
    const piece = shape(name)
    const { left, right, top, bottom } = piecesBounds([piece])
    expect((left + right) / 2).toBeCloseTo(5)
    expect((top + bottom) / 2).toBeCloseTo(5)
    expect(kindsOf(piece)).toEqual([])
  })

  test('letters are as tall as asked, with holes and grouped', () => {
    const pieces = makeLetters('BOAi', plainLetters, 3, middle, 'A', newId)
    expect(pieces.map((piece) => piece.holes.length)).toEqual([2, 1, 1, 0, 0])
    expect(new Set(pieces.map((piece) => piece.groupId)).size).toBe(1)
    expect(boundsSize(piecesBounds([pieces[0]!])).height).toBeCloseTo(3, 1)
    const o = makeLetters('O', plainLetters, 3, middle, 'A', newId)[0]!
    expect(isOnPiece(o, middle)).toBe(false)
    expect(makeLetters('  ', plainLetters, 3, middle, 'A', newId)).toEqual([])
  })
})

describe.each(letterStyles)('the $name font', (style) => {
  const characters = Object.keys(plainLetters.shapes)

  test('has every letter, wide enough to sew at its smallest height', () => {
    expect(Object.keys(style.shapes)).toEqual(characters)
    const isKnownNarrow = (letter: string) => style.name === 'Storybook' && letter === '7'
    const narrow = characters.filter((letter) =>
      kindsOf(...makeLetters(letter, style, style.smallestHeight, middle, 'A', newId)).length > 0,
    )
    expect(narrow.filter((letter) => !isKnownNarrow(letter))).toEqual([])
  })

  test('makes capitals the height asked for and words with few thin overlaps', () => {
    const [capital] = makeLetters('H', style, 4, middle, 'A', newId)
    expect(boundsSize(piecesBounds([capital!])).height).toBeCloseTo(4, 0)
    const mostWarnings = style.name === 'Cursive' ? 1 : 0
    for (const word of ['Emma', 'Grace', 'Oliver', 'Baby', 'Quilts', 'Love']) {
      const warnings = kindsOf(...makeLetters(word, style, 4, middle, 'A', newId))
      expect(warnings.length, word).toBeLessThanOrEqual(mostWarnings)
    }
  })
})

describe('warnings', () => {
  test('parts narrower than a quarter inch', () => {
    expect(kindsOf(box(1, 1, 4, 0.2))).toEqual(['narrow'])
    expect(kindsOf(box(1, 1, 4, 0.25))).toEqual([])
    const ring = { ...box(1, 1, 4, 4), holes: [box(1.2, 1.2, 3.6, 3.6).nodes] }
    expect(kindsOf(ring)).toEqual(['narrow'])
    const thickRing = { ...box(1, 1, 4, 4), holes: [box(1.5, 1.5, 3, 3).nodes] }
    expect(kindsOf(thickRing)).toEqual([])
  })

  test('pieces that touch but overlap less than a quarter inch', () => {
    expect(kindsOf(box(1, 1, 2, 2), box(2.8, 1, 2, 2))).toEqual(['thinOverlap'])
    expect(kindsOf(box(1, 1, 2, 2), box(3, 1, 2, 2))).toEqual(['thinOverlap'])
    expect(kindsOf(box(1, 1, 2, 2), box(2.75, 1, 2, 2))).toEqual([])
    expect(kindsOf(box(1, 1, 2, 2), box(3.1, 1, 2, 2))).toEqual([])
    expect(kindsOf(box(1, 1, 4, 4), box(2, 2, 1, 1))).toEqual([])
  })

  test('a bow tie crosses itself', () => {
    const [a, b, c, d] = box(1, 1, 3, 3).nodes
    expect(kindsOf({ ...box(0, 0, 1, 1), nodes: [a!, b!, d!, c!] })).toEqual(['crossesItself'])
  })
})

describe('editing pieces', () => {
  test('holes must be inside the piece and apart from each other', () => {
    const piece = box(1, 1, 5, 5)
    const holed = addHole(piece, box(2, 2, 1, 1).nodes)!
    expect(holed.holes).toHaveLength(1)
    expect(addHole(piece, box(5, 5, 2, 2).nodes)).toBeNull()
    expect(addHole(holed, box(2.5, 2.5, 1, 1).nodes)).toBeNull()
    expect(addHole(holed, box(1.5, 1.5, 3, 3).nodes)).toBeNull()
    expect(addHole(holed, box(4, 4, 1, 1).nodes)!.holes).toHaveLength(2)
  })

  test('layers move one step and stay in order when moved together', () => {
    const [a, b, c, d] = [box(0, 0, 1, 1), box(0, 0, 1, 1), box(0, 0, 1, 1), box(0, 0, 1, 1)]
    const design = designOf(a, b, c, d)
    const order = (changed: AppliqueDesign) => changed.pieces.map((piece) => piece.id)
    expect(order(moveLayers(design, [a.id, b.id], 'up'))).toEqual([c.id, a.id, b.id, d.id])
    expect(order(moveLayers(design, [c.id], 'down'))).toEqual([a.id, c.id, b.id, d.id])
    expect(order(moveLayers(design, [d.id], 'up'))).toEqual(order(design))
    expect(pieceAt(design.pieces, { x: 0.5, y: 0.5 })!.id).toBe(d.id)
  })

  test('groups are chosen and copied together', () => {
    const pieces = makeLetters('Hi', plainLetters, 2, middle, 'A', newId)
    const design = addPieces(designOf(box(0, 0, 1, 1)), pieces)
    const ids = withGroups(design.pieces, [pieces[0]!.id])
    expect(ids).toHaveLength(3)
    const copy = duplicatePieces(design, ids, newId)
    expect(copy.design.pieces).toHaveLength(7)
    const copied = copy.design.pieces.filter((piece) => copy.ids.includes(piece.id))
    expect(new Set(copied.map((piece) => piece.groupId)).size).toBe(1)
    expect(copied[0]!.groupId).not.toBe(pieces[0]!.groupId)
  })

  test('turning and resizing keep the middle in place', () => {
    const design = designOf(shape('heart', { x: 3, y: 4 }))
    const ids = [design.pieces[0]!.id]
    const changed = transformInPlace(transformInPlace(design, ids, rotateBy(90)), ids, scaleBy(2))
    const { left, right, top, bottom } = piecesBounds(changed.pieces)
    expect((left + right) / 2).toBeCloseTo(3)
    expect((top + bottom) / 2).toBeCloseTo(4)
    expect(right - left).toBeCloseTo(2 * boundsSize(piecesBounds(design.pieces)).height)
    const larger = resizeDesign(design, 12, 10)
    expect(piecesBounds(larger.pieces).left).toBeCloseTo(piecesBounds(design.pieces).left + 1)
  })
})

describe('placing a design', () => {
  const heart = designOf(transformPiece(box(0, 0, 2, 1), moveBy(4, 0)))
  const placement = {
    id: 'p',
    designId: heart.id,
    x: 20,
    y: 30,
    scale: 0.5,
    rotation: 90,
    flipped: false,
    slotFabrics: {},
  }

  test('the middle of the design lands on the placement point', () => {
    const transform = placementTransform(placement, heart)
    expect(transformPoint(transform, middle)).toEqual({ x: 20, y: 30 })
    expect(transformPoint(transform, { x: 5, y: 0 })).toEqual({ x: 22.5, y: 30 })
    const flipped = placementTransform({ ...placement, rotation: 0, flipped: true }, heart)
    expect(transformPoint(flipped, { x: 0, y: 5 })).toEqual({ x: 22.5, y: 30 })
  })

  test('a tap finds the design only where it has a piece', () => {
    const designs = new Map([[heart.id, heart]])
    expect(placementAt([placement], designs, { x: 22.3, y: 30 })).toBe(placement)
    expect(placementAt([placement], designs, { x: 20, y: 30 })).toBeNull()
  })
})
