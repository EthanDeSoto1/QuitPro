import { patchesForBlock } from '../../domain/pieces'
import type { PiecedBlock } from '../../domain/types'

export function BlockPatches({ block }: { block: PiecedBlock }) {
  const colors = new Map(block.slots.map((slot) => [slot.id, slot.color]))
  return (
    <g stroke="#493A31" strokeOpacity="0.45" strokeWidth="1" strokeLinejoin="round">
      {patchesForBlock(block).map((patch, index) => (
        <polygon
          key={`${patch.unitId}-${index}`}
          points={patch.points.map(({ x, y }) => `${x},${y}`).join(' ')}
          fill={colors.get(patch.slotId)}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
}

export function BlockPicture({ block, label }: { block: PiecedBlock; label?: string }) {
  const size = block.gridSize * block.cell
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className="block aspect-square w-full bg-white"
    >
      <BlockPatches block={block} />
      <rect
        width={size}
        height={size}
        fill="none"
        stroke="#493A31"
        strokeOpacity="0.45"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
