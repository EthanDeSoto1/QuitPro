import { piecesBounds } from '../../domain/applique'
import type { AppliqueDesign } from '../../domain/types'
import { AppliqueShapes } from './AppliqueShapes'

export function DesignPicture({ design }: { design: AppliqueDesign }) {
  const colors = new Map(design.slots.map((slot) => [slot.id, slot.color]))
  const isEmpty = design.pieces.length === 0
  const bounds = isEmpty
    ? { left: 0, top: 0, right: design.width, bottom: design.height }
    : piecesBounds(design.pieces)
  const size = Math.max(bounds.right - bounds.left, bounds.bottom - bounds.top) * 1.08
  const left = (bounds.left + bounds.right - size) / 2
  const top = (bounds.top + bounds.bottom - size) / 2
  return (
    <svg
      viewBox={`${left} ${top} ${size} ${size}`}
      aria-hidden="true"
      className="block aspect-square w-full bg-white"
    >
      <AppliqueShapes pieces={design.pieces} colors={colors} />
    </svg>
  )
}
