import { Fragment, useId } from 'react'
import { appliqueColors, type Designs, placementTransform } from '../../domain/applique'
import { inOrder, scaleBy } from '../../domain/paths'
import { patchesForBlock } from '../../domain/pieces'
import type { Block, PiecedBlock } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'
import { AppliqueShapes } from '../applique/AppliqueShapes'
import { PrintPattern, spotFor, usePrints } from '../fabric/prints'

export function BlockPatches({ block }: { block: PiecedBlock }) {
  const slots = new Map(block.slots.map((slot) => [slot.id, slot]))
  const prints = usePrints()
  const patternId = useId()
  return (
    <g stroke="#493A31" strokeOpacity="0.45" strokeWidth="1" strokeLinejoin="round">
      {patchesForBlock(block).map((patch, index) => {
        const slot = slots.get(patch.slotId)
        const print = prints.get(slot?.defaultFabricId ?? '')
        const key = `${patch.unitId}-${index}`
        return (
          <Fragment key={key}>
            {print && (
              <PrintPattern
                id={`${patternId}-${index}`}
                print={print}
                unitsPerInch={EIGHTHS_PER_INCH}
                spot={spotFor(key)}
              />
            )}
            <polygon
              points={patch.points.map(({ x, y }) => `${x},${y}`).join(' ')}
              fill={print ? `url(#${patternId}-${index})` : slot?.color}
              vectorEffect="non-scaling-stroke"
            />
          </Fragment>
        )
      })}
    </g>
  )
}

type BlockAppliqueProps = { block: PiecedBlock & Pick<Block, 'applique'>; designs: Designs }

export function BlockApplique({ block, designs }: BlockAppliqueProps) {
  const slots = new Map(block.slots.map((slot) => [slot.id, slot]))
  const prints = usePrints()
  return block.applique.map((placement) => {
    const design = designs.get(placement.designId)
    if (!design) return null
    const slotPrints = new Map(
      design.slots.flatMap(({ id }) => {
        const slot = slots.get(placement.slotFabrics[id] ?? '')
        const print = prints.get(slot?.defaultFabricId ?? '')
        return print ? [[id, print] as const] : []
      }),
    )
    return (
      <AppliqueShapes
        key={placement.id}
        pieces={design.pieces}
        colors={appliqueColors(design, placement.slotFabrics, (slotId) => slots.get(slotId)?.color)}
        prints={slotPrints}
        scale={placement.scale}
        isFlipped={placement.flipped}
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
