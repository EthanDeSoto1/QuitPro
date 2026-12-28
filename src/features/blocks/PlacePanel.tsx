import {
  fitTemplate,
  flipTemplate,
  largestTemplateSize,
  makeTemplate,
  resizeRectangle,
  resizeTemplate,
  rotateTemplate,
  setTemplatePatch,
  templateSize,
  type UnitTemplate,
} from '../../domain/editing'
import type { PiecedBlock, SlotId } from '../../domain/types'
import { formatSize } from '../../domain/units'
import { Button } from '../../ui/Button'
import { FlipIcon, RotateIcon } from '../../ui/icons'
import { Stepper } from '../../ui/Stepper'
import { TemplatePicture } from './TemplatePicture'
import { unitChoices } from './unitChoices'

type PlacePanelProps = {
  block: PiecedBlock
  template: UnitTemplate
  mainSlot: SlotId
  backgroundSlot: SlotId
  onChange: (template: UnitTemplate) => void
}

export function PlacePanel(props: PlacePanelProps) {
  const { block, template, mainSlot, backgroundSlot, onChange } = props
  const { gridSize, cell, slots } = block
  const width = template.colSpan * cell
  const height = template.rowSpan * cell

  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Pieces" className="grid max-w-sm grid-cols-6 gap-1.5">
        {unitChoices.map(({ kind, label }) => {
          const choice = makeTemplate(kind, mainSlot, backgroundSlot)
          return (
            <Button
              key={kind}
              aria-label={label}
              title={label}
              isSelected={template.kind === kind}
              className="!min-w-0 px-0"
              onClick={() => onChange(fitTemplate(choice, gridSize))}
            >
              <TemplatePicture template={choice} slots={slots} className="size-8" />
            </Button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <TemplatePicture
          template={template}
          slots={slots}
          className="m-1 size-20"
          onPatchPress={(index) => onChange(setTemplatePatch(template, index, mainSlot))}
        />
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            {unitChoices.find((choice) => choice.kind === template.kind)!.label}
            <br />
            {formatSize(width, height)} finished
          </p>
          <div className="flex gap-2">
            <Button className="px-0" aria-label="Turn piece" onClick={() => onChange(rotateTemplate(template))}>
              <RotateIcon />
            </Button>
            <Button className="px-0" aria-label="Flip piece" onClick={() => onChange(flipTemplate(template))}>
              <FlipIcon />
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {template.kind === 'rectangle' ? (
            <>
              <RectangleStepper side="colSpan" label="Wide" {...props} />
              <RectangleStepper side="rowSpan" label="Tall" {...props} />
            </>
          ) : (
            <SizeStepper {...props} />
          )}
        </div>
      </div>
    </div>
  )
}

function SizeStepper({ template, block, onChange }: PlacePanelProps) {
  const size = templateSize(template)
  const canGrow = size < largestTemplateSize(template.kind, block.gridSize)
  return (
    <Stepper
      label="Size"
      value={String(size)}
      onLess={size > 1 ? () => onChange(resizeTemplate(template, size - 1)) : null}
      onMore={canGrow ? () => onChange(resizeTemplate(template, size + 1)) : null}
    />
  )
}

type RectangleStepperProps = PlacePanelProps & { side: 'rowSpan' | 'colSpan'; label: string }

function RectangleStepper({ template, block, onChange, side, label }: RectangleStepperProps) {
  const smaller = resizeRectangle(template, side, -1, block.gridSize)
  const larger = resizeRectangle(template, side, 1, block.gridSize)
  return (
    <Stepper
      label={label}
      value={String(template[side])}
      onLess={smaller && (() => onChange(smaller))}
      onMore={larger && (() => onChange(larger))}
    />
  )
}
