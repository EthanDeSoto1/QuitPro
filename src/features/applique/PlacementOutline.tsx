import { type Designs, placementTransform, piecesBounds } from '../../domain/applique'
import { inOrder, scaleBy, transformPoint } from '../../domain/paths'
import type { AppliquePlacement } from '../../domain/types'
import { EIGHTHS_PER_INCH } from '../../domain/units'

export function placementCorners(placement: AppliquePlacement, designs: Designs) {
  const design = designs.get(placement.designId)
  if (!design || design.pieces.length === 0) return []
  const { left, top, right, bottom } = piecesBounds(design.pieces)
  const transform = inOrder(placementTransform(placement, design), scaleBy(EIGHTHS_PER_INCH))
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ].map((corner) => transformPoint(transform, corner))
}

type PlacementOutlineProps = { placement: AppliquePlacement; designs: Designs }

export function PlacementOutline({ placement, designs }: PlacementOutlineProps) {
  return (
    <polygon
      points={placementCorners(placement, designs)
        .map(({ x, y }) => `${x},${y}`)
        .join(' ')}
      fill="none"
      stroke="#BE7B77"
      strokeWidth="2.5"
      strokeDasharray="7 5"
      vectorEffect="non-scaling-stroke"
    />
  )
}
