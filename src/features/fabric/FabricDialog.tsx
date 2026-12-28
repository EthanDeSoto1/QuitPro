import { useState } from 'react'
import { newSolidFabric } from '../../data/records'
import type { Fabric } from '../../domain/types'
import { formatEighths } from '../../domain/units'
import { Button } from '../../ui/Button'
import { CheckField } from '../../ui/CheckField'
import { ColorPicker } from '../../ui/ColorPicker'
import { Dialog } from '../../ui/Dialog'
import { InchesField } from '../../ui/InchesField'
import type { LoadedPhoto } from '../../ui/photos'
import { SelectField } from '../../ui/SelectField'
import { Stepper } from '../../ui/Stepper'
import { solidColors } from '../../ui/solidColors'
import { TextField } from '../../ui/TextField'
import { PrintPreview } from './PrintPreview'

export type OpenedFabric =
  | { kind: 'newSolid' }
  | { kind: 'newPrint'; fabric: Fabric }
  | { kind: 'saved'; fabric: Fabric }

type FabricDialogProps = {
  opened: OpenedFabric
  photo: LoadedPhoto | null
  onSave: (fabric: Fabric) => void
  onDelete: (fabric: Fabric) => void
  onClose: () => void
}

const firstColor = solidColors[0]!
const eighthOptions = Array.from({ length: 8 }, (_, value) => ({
  value,
  label: value === 0 ? 'No extra' : `${formatEighths(value)} yd`,
}))

function titleFor(opened: OpenedFabric): string {
  if (opened.kind === 'newSolid') return 'Add a solid color'
  return opened.kind === 'newPrint' ? 'About this fabric' : 'Edit fabric'
}

export function FabricDialog(props: FabricDialogProps) {
  const { opened, photo, onSave, onDelete, onClose } = props
  const [fabric, setFabric] = useState<Fabric>(() =>
    opened.kind === 'newSolid'
      ? newSolidFabric({ ...firstColor, yardsOwned: 0, directional: false })
      : opened.fabric,
  )
  const [isNameTyped, setIsNameTyped] = useState(opened.kind !== 'newSolid')
  const change = (changes: Partial<Fabric>) => setFabric({ ...fabric, ...changes })
  const eighthYards = Math.round(fabric.yardsOwned * 8)
  const wholeYards = Math.floor(eighthYards / 8)

  const changeColor = (color: string, colorName: string | null) =>
    change({ color, name: !isNameTyped && colorName ? colorName : fabric.name })

  return (
    <Dialog title={titleFor(opened)} onClose={onClose}>
      {fabric.photoId ? (
        <div className="flex flex-wrap items-start gap-5">
          {photo && (
            <PrintPreview
              photo={photo}
              pixelsPerInch={fabric.pixelsPerInch}
              isMirrored={fabric.mirrorTiles}
            />
          )}
          <div className="flex min-w-60 flex-1 flex-col gap-3">
            {photo && (
              <InchesField
                label="Real width of this part"
                value={fabric.pixelsPerInch && photo.width / fabric.pixelsPerInch}
                placeholder="Not set"
                min={0.5}
                max={120}
                onChange={(width) => change({ pixelsPerInch: photo.width / width })}
              />
            )}
            <CheckField
              label="Mirror the repeats, to hide the seams between them"
              isChecked={fabric.mirrorTiles}
              onChange={(mirrorTiles) => change({ mirrorTiles })}
            />
          </div>
        </div>
      ) : (
        <ColorPicker value={fabric.color} onChange={changeColor} />
      )}
      <div className="mt-5 grid items-end gap-4 sm:grid-cols-2">
        <TextField
          label="Name"
          value={fabric.name}
          maxLength={60}
          onChange={(event) => {
            change({ name: event.target.value })
            setIsNameTyped(true)
          }}
        />
        <div className="flex flex-wrap items-end gap-3">
          <Stepper
            label="Yards owned"
            value={String(wholeYards)}
            onLess={wholeYards > 0 ? () => change({ yardsOwned: fabric.yardsOwned - 1 }) : null}
            onMore={wholeYards < 99 ? () => change({ yardsOwned: fabric.yardsOwned + 1 }) : null}
          />
          <SelectField
            label="Plus"
            value={eighthYards % 8}
            options={eighthOptions}
            onChange={(value) => change({ yardsOwned: wholeYards + value / 8 })}
          />
        </div>
      </div>
      <div className="mt-3">
        <CheckField
          label="The print has an up and a down"
          isChecked={fabric.directional}
          onChange={(directional) => change({ directional })}
        />
      </div>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        {opened.kind === 'saved' ? (
          <Button tone="danger" onClick={() => onDelete(opened.fabric)}>
            Delete fabric
          </Button>
        ) : (
          <span />
        )}
        <Button
          tone="confirm"
          disabled={fabric.name.trim() === ''}
          onClick={() => onSave({ ...fabric, name: fabric.name.trim() })}
        >
          Save fabric
        </Button>
      </div>
    </Dialog>
  )
}
