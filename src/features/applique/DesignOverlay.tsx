import { piecesBounds, ringNodes } from '../../domain/applique'
import { boundsCenter, isCorner } from '../../domain/paths'
import type { AppliquePiece, PathNode } from '../../domain/types'
import { type ChosenNode, TURN_HANDLE_GAP } from './useDesignTools'

const HANDLE = 9
const ink = '#493A31'
const rose = '#BE7B77'

export function SelectionBox({ pieces, scale }: { pieces: AppliquePiece[]; scale: number }) {
  const bounds = piecesBounds(pieces)
  const { x } = boundsCenter(bounds)
  const turnerY = bounds.top - TURN_HANDLE_GAP / scale
  const size = HANDLE / scale
  return (
    <g fill="white" stroke={rose} strokeWidth={2 / scale}>
      <rect
        x={bounds.left}
        y={bounds.top}
        width={bounds.right - bounds.left}
        height={bounds.bottom - bounds.top}
        fill="none"
        strokeDasharray={`${6 / scale} ${4 / scale}`}
      />
      <path d={`M${x} ${bounds.top}V${turnerY}`} />
      <circle cx={x} cy={turnerY} r={size} />
      <rect
        x={bounds.right - size}
        y={bounds.bottom - size}
        width={size * 2}
        height={size * 2}
      />
    </g>
  )
}

type NodeMarksProps = { piece: AppliquePiece; chosen: ChosenNode | null; scale: number }

export function NodeMarks({ piece, chosen, scale }: NodeMarksProps) {
  const size = 6 / scale
  const chosenNode = chosen && ringNodes(piece, chosen.ring)[chosen.index]
  return (
    <g stroke={ink} strokeWidth={1.5 / scale} fill="white">
      {chosenNode && !isCorner(chosenNode) && <HandleMarks node={chosenNode} scale={scale} />}
      {[piece.nodes, ...piece.holes].map((nodes, ring) =>
        nodes.map((node, index) => {
          const fill = chosen?.ring === ring && chosen.index === index ? rose : 'white'
          return isCorner(node) ? (
            <rect
              key={`${ring}-${index}`}
              x={node.x - size}
              y={node.y - size}
              width={size * 2}
              height={size * 2}
              fill={fill}
            />
          ) : (
            <circle key={`${ring}-${index}`} cx={node.x} cy={node.y} r={size} fill={fill} />
          )
        }),
      )}
    </g>
  )
}

function HandleMarks({ node, scale }: { node: PathNode; scale: number }) {
  const ends = [
    { x: node.x + node.inX, y: node.y + node.inY },
    { x: node.x + node.outX, y: node.y + node.outY },
  ]
  return (
    <g stroke={rose}>
      {ends.map((end, index) => (
        <g key={index}>
          <path d={`M${node.x} ${node.y}L${end.x} ${end.y}`} />
          <circle cx={end.x} cy={end.y} r={5 / scale} />
        </g>
      ))}
    </g>
  )
}

export function InchGrid({ width, height }: { width: number; height: number }) {
  const upright = Array.from({ length: Math.ceil(width) + 1 }, (_, x) => Math.min(x, width))
  const flat = Array.from({ length: Math.ceil(height) + 1 }, (_, y) => Math.min(y, height))
  return (
    <g stroke={ink} fill="none">
      <path
        d={[
          ...upright.map((x) => `M${x} 0V${height}`),
          ...flat.map((y) => `M0 ${y}H${width}`),
        ].join('')}
        strokeOpacity="0.14"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={`M${width / 2} 0V${height}M0 ${height / 2}H${width}`}
        strokeOpacity="0.4"
        strokeDasharray="6 4"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        width={width}
        height={height}
        strokeOpacity="0.6"
        vectorEffect="non-scaling-stroke"
      />
    </g>
  )
}
