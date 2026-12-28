import letterShapes from './letterShapes.json'
import {
  boundsCenter,
  boundsOf,
  cornerNode,
  flatten,
  inOrder,
  moveBy,
  scaleBy,
  transformNodes,
} from './paths'
import type { Point } from './pieces'
import type { AppliquePiece, PathNode, SlotId } from './types'

export type ShapeName =
  | 'circle'
  | 'oval'
  | 'heart'
  | 'leaf'
  | 'petal'
  | 'stem'
  | 'star'

type ShapePart = Pick<AppliquePiece, 'nodes' | 'holes'>
type LetterShape = { width: number; parts: { outline: number[][]; holes: number[][][] }[] }

export const shapeNames: ShapeName[] = [
  'circle',
  'oval',
  'heart',
  'leaf',
  'petal',
  'stem',
  'star',
]

export const MOST_LETTERS = 20

const ROUND = 0.5522847
const STAR_POINTS = 5
const STAR_INNER = 0.45
const LETTER_GAP = 0.06
const SPACE_WIDTH = 0.35
const letters = letterShapes as Record<string, LetterShape>

function node(x: number, y: number, into: [number, number], out: [number, number]): PathNode {
  return { x, y, inX: into[0], inY: into[1], outX: out[0], outY: out[1] }
}

function oval(width: number, height: number): PathNode[] {
  const x = width / 2
  const y = height / 2
  return [
    node(0, -y, [-x * ROUND, 0], [x * ROUND, 0]),
    node(x, 0, [0, -y * ROUND], [0, y * ROUND]),
    node(0, y, [x * ROUND, 0], [-x * ROUND, 0]),
    node(-x, 0, [0, y * ROUND], [0, -y * ROUND]),
  ]
}

function star(): PathNode[] {
  return Array.from({ length: STAR_POINTS * 2 }, (_, index) => {
    const angle = (index * Math.PI) / STAR_POINTS - Math.PI / 2
    const reach = index % 2 === 0 ? 1.5 : 1.5 * STAR_INNER
    return cornerNode({ x: Math.cos(angle) * reach, y: Math.sin(angle) * reach })
  })
}

function shapeNodes(name: ShapeName): PathNode[] {
  switch (name) {
    case 'circle':
      return oval(2, 2)
    case 'oval':
      return oval(2, 3)
    case 'heart':
      return [
        node(0, -0.7, [-0.25, -0.7], [0.25, -0.7]),
        node(1.5, -0.45, [0, -0.6], [0, 0.75]),
        node(0, 1.4, [0.55, -0.55], [-0.55, -0.55]),
        node(-1.5, -0.45, [0, 0.75], [0, -0.6]),
      ]
    case 'leaf':
      return [node(0, -1.5, [-0.95, 0.95], [0.95, 0.95]), node(0, 1.5, [0.95, -0.95], [-0.95, -0.95])]
    case 'petal':
      return [
        node(0, 1.5, [0.35, -0.6], [-0.35, -0.6]),
        node(-0.8, -0.6, [0, 0.55], [0, -0.5]),
        node(0, -1.5, [-0.45, 0], [0.45, 0]),
        node(0.8, -0.6, [0, -0.5], [0, 0.55]),
      ]
    case 'stem':
      return [
        node(-0.2, -2.5, [0, 0], [0.75, 1.7]),
        node(-0.2, 2.5, [0.75, -1.7], [0, 0]),
        node(-0.6, 2.5, [0, 0], [0.75, -1.7]),
        node(-0.6, -2.5, [0.75, 1.7], [0, 0]),
      ]
    case 'star':
      return star()
  }
}

type NewPieceOptions = { name: string; slotId: SlotId; groupId: string | null }

function asPiece(part: ShapePart, options: NewPieceOptions, newId: () => string): AppliquePiece {
  return { id: newId(), ...options, ...part }
}

export function makeShape(
  shape: ShapeName,
  center: Point,
  slotId: SlotId,
  newId: () => string,
): AppliquePiece {
  const drawn = shapeNodes(shape)
  const middle = boundsCenter(boundsOf(flatten(drawn)))
  const nodes = transformNodes(drawn, moveBy(center.x - middle.x, center.y - middle.y))
  const name = shape[0]!.toUpperCase() + shape.slice(1)
  return asPiece({ nodes, holes: [] }, { name, slotId, groupId: null }, newId)
}

export function hasLetter(letter: string): boolean {
  return letter in letters || letter === ' '
}

export function makeLetters(
  text: string,
  height: number,
  center: Point,
  slotId: SlotId,
  newId: () => string,
): AppliquePiece[] {
  let position = 0
  const found: { letter: string; part: ShapePart }[] = []
  for (const letter of text) {
    const shape = letters[letter]
    if (!shape) {
      position += SPACE_WIDTH
      continue
    }
    const place = moveBy(position, 0)
    const toNodes = (ring: number[][]) =>
      transformNodes(
        ring.map(([x, y, inX, inY, outX, outY]) => ({
          x: x!,
          y: y!,
          inX: inX!,
          inY: inY!,
          outX: outX!,
          outY: outY!,
        })),
        place,
      )
    for (const { outline, holes } of shape.parts) {
      found.push({ letter, part: { nodes: toNodes(outline), holes: holes.map(toNodes) } })
    }
    position += shape.width + LETTER_GAP
  }
  if (found.length === 0) return []

  const middle = boundsCenter(boundsOf(found.flatMap(({ part }) => flatten(part.nodes))))
  const place = inOrder(
    moveBy(-middle.x, -middle.y),
    scaleBy(height),
    moveBy(center.x, center.y),
  )
  const groupId = found.length > 1 ? newId() : null
  return found.map(({ letter, part }) =>
    asPiece(
      {
        nodes: transformNodes(part.nodes, place),
        holes: part.holes.map((hole) => transformNodes(hole, place)),
      },
      { name: `Letter ${letter}`, slotId, groupId },
      newId,
    ),
  )
}
