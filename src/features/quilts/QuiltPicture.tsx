import { useEffect, useRef } from 'react'
import type { Library } from '../../data/database'
import { quiltSize } from '../../domain/quiltLayout'
import type { Quilt } from '../../domain/types'
import { fitViewport } from '../../ui/canvas/viewport'
import { usePrints } from '../fabric/prints'
import { paintQuilt } from './quiltPainter'

const PICTURE_PIXELS = 480

export function QuiltPicture({ quilt, library }: { quilt: Quilt; library: Library }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const prints = usePrints()

  useEffect(() => {
    const context = canvasRef.current!.getContext('2d')
    if (!context) return
    const screen = { width: PICTURE_PIXELS, height: PICTURE_PIXELS }
    const view = fitViewport(quiltSize(quilt), screen)
    paintQuilt(context, { quilt, library, prints, look: 'color' }, view, screen, new Map())
  }, [quilt, library, prints])

  return (
    <canvas
      ref={canvasRef}
      width={PICTURE_PIXELS}
      height={PICTURE_PIXELS}
      aria-hidden="true"
      className="block aspect-square w-full"
    />
  )
}
