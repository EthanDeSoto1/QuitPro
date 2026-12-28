import { Button } from '../Button'
import type { CanvasView } from './useCanvasGestures'

export function CanvasControls({ canvasView }: { canvasView: CanvasView }) {
  const { movedView, setMovedView, isPencilMode, setIsPencilMode } = canvasView
  return (
    <>
      {isPencilMode && <Button onClick={() => setIsPencilMode(false)}>Use finger</Button>}
      <Button disabled={!movedView} onClick={() => setMovedView(null)}>
        Fit
      </Button>
    </>
  )
}
