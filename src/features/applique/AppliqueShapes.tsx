import { piecePath } from '../../domain/applique'
import type { Transform } from '../../domain/paths'
import type { AppliquePiece, SlotId } from '../../domain/types'

type AppliqueShapesProps = {
  pieces: AppliquePiece[]
  colors: ReadonlyMap<SlotId, string>
  transform?: Transform
}

export function AppliqueShapes({ pieces, colors, transform }: AppliqueShapesProps) {
  const matrix =
    transform &&
    `matrix(${transform.a} ${transform.b} ${transform.c} ${transform.d} ${transform.e} ${transform.f})`
  return (
    <g
      transform={matrix}
      stroke="#493A31"
      strokeOpacity="0.6"
      strokeWidth="1"
      strokeLinejoin="round"
      fillRule="evenodd"
    >
      {pieces.map((piece) => (
        <path
          key={piece.id}
          d={piecePath(piece)}
          fill={colors.get(piece.slotId)}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
}
