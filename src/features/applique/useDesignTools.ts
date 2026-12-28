import { useRef, useState } from 'react'
import { newId } from '../../data/records'
import {
  addHole,
  addPieces,
  changePieces,
  hasCleanRings,
  pieceAt,
  piecesBounds,
  replaceRing,
  ringNodes,
  transformPieces,
  withGroups,
} from '../../domain/applique'
import {
  addNode,
  around,
  boundsCenter,
  closestOnPath,
  distance,
  isCorner,
  moveBy,
  moveHandle,
  moveNode,
  rotateBy,
  scaleBy,
} from '../../domain/paths'
import type { Point } from '../../domain/pieces'
import { shapeFromStroke } from '../../domain/strokes'
import type { AppliqueDesign, AppliquePiece, SlotId } from '../../domain/types'
import { showToast } from '../../ui/toasts'

export type DesignTool = 'draw' | 'select' | 'points' | 'hole' | 'photo'
export type ChosenNode = { ring: number; index: number }

type Edit = (design: AppliqueDesign) => AppliqueDesign
type Press =
  | { kind: 'stroke'; points: Point[] }
  | { kind: 'move'; from: Point; start: AppliqueDesign }
  | { kind: 'resize' | 'turn'; from: Point; center: Point; start: AppliqueDesign }
  | { kind: 'node'; node: ChosenNode }
  | { kind: 'handle'; node: ChosenNode; side: 'in' | 'out' }

type DesignToolsOptions = {
  design: AppliqueDesign
  activeSlot: SlotId
  change: (edit: Edit) => void
  beginGesture: () => void
  endGesture: () => void
  cancelGesture: () => void
}

export const TURN_HANDLE_GAP = 34
const REACH = 22
const SMALLEST_SCALE = 0.05

export function useDesignTools(options: DesignToolsOptions) {
  const { design, activeSlot, change, beginGesture, endGesture, cancelGesture } = options
  const [tool, setTool] = useState<DesignTool>('draw')
  const [chosenIds, setChosenIds] = useState<string[]>([])
  const [isChoosingMore, setIsChoosingMore] = useState(false)
  const [chosenNode, setChosenNode] = useState<ChosenNode | null>(null)
  const [stroke, setStroke] = useState<Point[]>([])
  const press = useRef<Press | null>(null)
  const latest = useRef(design)
  latest.current = design

  const selectedIds = design.pieces
    .map((piece) => piece.id)
    .filter((pieceId) => chosenIds.includes(pieceId))
  const selected = design.pieces.filter((piece) => selectedIds.includes(piece.id))
  const single = selected.length === 1 ? selected[0]! : null

  const select = (ids: string[]) => {
    setChosenIds(ids)
    setChosenNode(null)
  }

  const chooseTool = (chosen: DesignTool) => {
    setTool(chosen)
    setChosenNode(null)
    if (chosen === 'points' && selected.length > 1) select(selectedIds.slice(-1))
  }

  const pressPiece = (point: Point, reach: number) => {
    const piece = pieceAt(design.pieces, point, reach)
    if (!piece) {
      if (!isChoosingMore) select([])
      return
    }
    const ids = withGroups(design.pieces, [piece.id])
    const isChosen = selectedIds.includes(piece.id)
    if (isChoosingMore) {
      select(
        isChosen ? selectedIds.filter((id) => !ids.includes(id)) : [...selectedIds, ...ids],
      )
      return
    }
    if (!isChosen) select(ids)
    press.current = { kind: 'move', from: point, start: design }
  }

  const pressSelect = (point: Point, scale: number) => {
    if (selected.length > 0) {
      const bounds = piecesBounds(selected)
      const center = boundsCenter(bounds)
      const corner = { x: bounds.right, y: bounds.bottom }
      const turner = { x: center.x, y: bounds.top - TURN_HANDLE_GAP / scale }
      for (const [kind, handle] of [
        ['resize', corner],
        ['turn', turner],
      ] as const) {
        if (distance(point, handle) < REACH / scale) {
          press.current = { kind, from: point, center, start: design }
          return
        }
      }
    }
    pressPiece(point, REACH / scale / 2)
  }

  const pressPoints = (point: Point, scale: number) => {
    if (!single) {
      const piece = pieceAt(design.pieces, point, REACH / scale)
      select(piece ? [piece.id] : [])
      return
    }
    const reach = REACH / scale
    if (chosenNode) {
      const node = ringNodes(single, chosenNode.ring)[chosenNode.index]
      if (node && !isCorner(node)) {
        for (const side of ['in', 'out'] as const) {
          const handle =
            side === 'in'
              ? { x: node.x + node.inX, y: node.y + node.inY }
              : { x: node.x + node.outX, y: node.y + node.outY }
          if (distance(point, handle) < reach && distance(point, handle) < distance(point, node)) {
            press.current = { kind: 'handle', node: chosenNode, side }
            return
          }
        }
      }
    }
    const rings = [single.nodes, ...single.holes]
    let closest: { node: ChosenNode; away: number } | null = null
    rings.forEach((nodes, ring) =>
      nodes.forEach((node, index) => {
        const away = distance(point, node)
        if (away < reach && (!closest || away < closest.away)) {
          closest = { node: { ring, index }, away }
        }
      }),
    )
    const found = closest as { node: ChosenNode; away: number } | null
    if (found) {
      setChosenNode(found.node)
      press.current = { kind: 'node', node: found.node }
      return
    }
    for (const [ring, nodes] of rings.entries()) {
      const place = closestOnPath(nodes, point)
      if (place.distance > reach) continue
      const added = { ring, index: place.after + 1 }
      change((current) =>
        editPiece(current, single.id, (piece) =>
          replaceRing(piece, ring, addNode(ringNodes(piece, ring), place.after, place.t)),
        ),
      )
      setChosenNode(added)
      press.current = { kind: 'node', node: added }
      return
    }
    const other = pieceAt(design.pieces, point)
    select(other ? [other.id] : [])
  }

  const onPress = (point: Point, scale: number) => {
    beginGesture()
    press.current = null
    if (tool === 'draw' || tool === 'hole') {
      press.current = { kind: 'stroke', points: [point] }
      setStroke([point])
    }
    if (tool === 'select') pressSelect(point, scale)
    if (tool === 'points') pressPoints(point, scale)
    if (tool === 'photo') press.current = { kind: 'move', from: point, start: design }
  }

  const onDrag = (point: Point) => {
    const current = press.current
    if (!current) return
    switch (current.kind) {
      case 'stroke':
        current.points.push(point)
        setStroke([...current.points])
        return
      case 'move': {
        const x = point.x - current.from.x
        const y = point.y - current.from.y
        if (tool === 'photo') {
          const trace = current.start.trace
          if (trace) change((now) => ({ ...now, trace: { ...trace, x: trace.x + x, y: trace.y + y } }))
        } else {
          change((now) => ({
            ...now,
            pieces: transformPieces(current.start, selectedIds, moveBy(x, y)).pieces,
          }))
        }
        return
      }
      case 'resize': {
        const before = distance(current.from, current.center)
        const factor = Math.max(SMALLEST_SCALE, distance(point, current.center) / before)
        const transform = around(current.center, scaleBy(factor))
        change((now) => ({
          ...now,
          pieces: transformPieces(current.start, selectedIds, transform).pieces,
        }))
        return
      }
      case 'turn': {
        const angle = Math.atan2(point.x - current.center.x, current.center.y - point.y)
        const degrees = Math.round((angle * 180) / Math.PI)
        const nearest = Math.round(degrees / 45) * 45
        const snapped = Math.abs(degrees - nearest) <= 3 ? nearest : degrees
        const transform = around(current.center, rotateBy(snapped))
        change((now) => ({
          ...now,
          pieces: transformPieces(current.start, selectedIds, transform).pieces,
        }))
        return
      }
      case 'node':
      case 'handle': {
        if (!single) return
        const { ring, index } = current.node
        change((now) =>
          editPiece(now, single.id, (piece) => {
            const nodes = ringNodes(piece, ring)
            return replaceRing(
              piece,
              ring,
              current.kind === 'node'
                ? moveNode(nodes, index, point)
                : moveHandle(nodes, index, current.side, point),
            )
          }),
        )
      }
    }
  }

  const finishStroke = (points: Point[]) => {
    const result = shapeFromStroke(points)
    if (result.status === 'tooSmall') return
    if (result.status === 'crossesItself') {
      showToast('That line crosses itself, so it was not kept. Try drawing it again.')
      return
    }
    if (tool === 'draw') {
      const piece: AppliquePiece = {
        id: newId(),
        name: `Shape ${design.pieces.length + 1}`,
        nodes: result.nodes,
        holes: [],
        slotId: activeSlot,
        groupId: null,
      }
      change((current) => addPieces(current, [piece]))
      select([piece.id])
      return
    }
    const target = single ?? pieceAt(design.pieces, points[0]!)
    const holed = target && addHole(target, result.nodes)
    if (!holed) {
      showToast('Draw the hole all the way inside one piece')
      return
    }
    change((current) => editPiece(current, target.id, () => holed))
    select([target.id])
  }

  const onRelease = () => {
    const current = press.current
    press.current = null
    if (current?.kind === 'stroke') {
      setStroke([])
      finishStroke(current.points)
    }
    if (current?.kind === 'node' || current?.kind === 'handle') {
      const piece = latest.current.pieces.find((candidate) => candidate.id === single?.id)
      if (piece && !hasCleanRings(piece)) {
        cancelGesture()
        setChosenNode(null)
        showToast('That would make the edge cross itself, so the point went back')
        return
      }
    }
    endGesture()
  }

  const onCancel = () => {
    press.current = null
    setStroke([])
    setChosenNode(null)
    cancelGesture()
  }

  return {
    tool,
    chooseTool,
    selectedIds,
    selected,
    single,
    select,
    isChoosingMore,
    setIsChoosingMore,
    chosenNode,
    setChosenNode,
    stroke,
    gestures: { onPress, onDrag, onRelease, onCancel },
  }
}

function editPiece(
  design: AppliqueDesign,
  pieceId: string,
  edit: (piece: AppliquePiece) => AppliquePiece,
): AppliqueDesign {
  const piece = design.pieces.find((candidate) => candidate.id === pieceId)
  return piece ? changePieces(design, [pieceId], edit(piece)) : design
}
