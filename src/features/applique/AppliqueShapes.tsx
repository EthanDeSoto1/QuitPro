import { Fragment, useId } from 'react'
import { piecePath } from '../../domain/applique'
import type { Transform } from '../../domain/paths'
import type { AppliquePiece, SlotId } from '../../domain/types'
import { type FabricPrint, PrintPattern, spotFor } from '../fabric/prints'

type AppliqueShapesProps = {
  pieces: AppliquePiece[]
  colors: ReadonlyMap<SlotId, string>
  transform?: Transform
  prints?: ReadonlyMap<SlotId, FabricPrint>
  scale?: number
  isFlipped?: boolean
}

export function AppliqueShapes(props: AppliqueShapesProps) {
  const { pieces, colors, transform, prints, scale = 1, isFlipped } = props
  const patternId = useId()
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
      {pieces.map((piece, index) => {
        const print = prints?.get(piece.slotId)
        const id = `${patternId}-${index}`
        return (
          <Fragment key={piece.id}>
            {print && (
              <PrintPattern
                id={id}
                print={print}
                unitsPerInch={1 / scale}
                spot={spotFor(piece.id)}
                isFlipped={isFlipped}
              />
            )}
            <path
              d={piecePath(piece)}
              fill={print ? `url(#${id})` : colors.get(piece.slotId)}
              vectorEffect="non-scaling-stroke"
            />
          </Fragment>
        )
      })}
    </g>
  )
}
