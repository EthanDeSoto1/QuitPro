import { savePhoto } from '../../data/database'
import type { AppliqueDesign, TracedPhoto } from '../../domain/types'
import { Button } from '../../ui/Button'
import { InchesField } from '../../ui/InchesField'
import { PhotoButton } from '../../ui/PhotoButton'

type TracePanelProps = {
  design: AppliqueDesign
  isMoving: boolean
  onMovingChange: (isMoving: boolean) => void
  change: (edit: (design: AppliqueDesign) => AppliqueDesign) => void
}

export function TracePanel({ design, isMoving, onMovingChange, change }: TracePanelProps) {
  const { trace } = design
  const changeTrace = (changes: Partial<TracedPhoto>) =>
    change((current) => ({
      ...current,
      trace: current.trace && { ...current.trace, ...changes },
    }))

  return (
    <section>
      <h2 className="text-2xl">Trace a photo</h2>
      {!trace && <p className="mb-2 text-sm">Put a photo or sketch behind the design to draw over.</p>}
      {trace && (
        <div className="mb-3 grid gap-3">
          <label className="block font-semibold">
            How strong the photo looks
            <input
              type="range"
              min={5}
              max={100}
              step={5}
              value={Math.round(trace.opacity * 100)}
              onChange={(event) => changeTrace({ opacity: Number(event.target.value) / 100 })}
              className="mt-1 block h-11 w-full accent-sage"
            />
          </label>
          <InchesField
            label="Photo width"
            value={trace.width}
            min={1}
            max={120}
            onChange={(width) => changeTrace({ width })}
          />
          <div className="grid grid-cols-2 gap-1.5">
            <Button
              className="px-2"
              isSelected={isMoving}
              onClick={() => onMovingChange(!isMoving)}
            >
              Move photo
            </Button>
            <Button
              className="px-2"
              tone="danger"
              onClick={() => {
                onMovingChange(false)
                change((current) => ({ ...current, trace: null }))
              }}
            >
              Remove photo
            </Button>
          </div>
        </div>
      )}
      <PhotoButton
        label="Photo to trace"
        onPhoto={async (photo) => {
          await savePhoto(photo)
          change((current) => {
            const width = Math.min(
              current.width,
              (current.height * photo.width) / photo.height,
            )
            const height = (width * photo.height) / photo.width
            return {
              ...current,
              trace: {
                photoId: photo.id,
                x: (current.width - width) / 2,
                y: (current.height - height) / 2,
                width,
                opacity: 0.4,
              },
            }
          })
        }}
      >
        {trace ? 'Choose another photo' : 'Choose a photo'}
      </PhotoButton>
    </section>
  )
}
