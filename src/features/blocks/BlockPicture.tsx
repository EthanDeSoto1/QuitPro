import { appliqueColors, type Designs, placementTransform } from '../../domain/applique'
import { inOrder, scaleBy } from '../../domain/paths'
import { patchesForBlock } from '../../domain/pieces'
import type { Block, PiecedBlock } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'
import { AppliqueShapes } from '../applique/AppliqueShapes'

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

type BlockAppliqueProps = { block: PiecedBlock & Pick<Block, 'applique'>; designs: Designs }

export function BlockApplique({ block, designs }: BlockAppliqueProps) {
  const colors = new Map(block.slots.map((slot) => [slot.id, slot.color]))
  return block.applique.map((placement) => {
    const design = designs.get(placement.designId)
    if (!design) return null
    return (
      <AppliqueShapes
        key={placement.id}
        pieces={design.pieces}
        colors={appliqueColors(design, placement.slotFabrics, (slotId) => colors.get(slotId))}
        transform={inOrder(placementTransform(placement, design), scaleBy(EIGHTHS_PER_INCH))}
      />
    )
  })
}

type BlockPictureProps = {
  block: PiecedBlock & Partial<Pick<Block, 'applique'>>
  designs?: Designs
  label?: string
}

export function BlockPicture({ block, designs, label }: BlockPictureProps) {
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
      {designs && block.applique && (
        <BlockApplique block={{ ...block, applique: block.applique }} designs={designs} />
      )}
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
