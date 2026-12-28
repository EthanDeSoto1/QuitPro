import { useState } from 'react'
import { newSolidFabric } from '../../data/records'
import type { Fabric } from '../../domain/types'
import { formatEighths } from '../../domain/units'
import { Button } from '../../ui/Button'
import { ColorPicker } from '../../ui/ColorPicker'
import { Dialog } from '../../ui/Dialog'
import { SelectField } from '../../ui/SelectField'
import { Stepper } from '../../ui/Stepper'
import { solidColors } from '../../ui/solidColors'
import { TextField } from '../../ui/TextField'

type FabricDialogProps = {
  fabric: Fabric | null
  onSave: (fabric: Fabric) => void
  onDelete: (fabric: Fabric) => void
  onClose: () => void
}

const firstColor = solidColors[0]!
const eighthOptions = Array.from({ length: 8 }, (_, value) => ({
  value,
  label: value === 0 ? 'No extra' : `${formatEighths(value)} yd`,
}))

export function FabricDialog({ fabric, onSave, onDelete, onClose }: FabricDialogProps) {
  const [name, setName] = useState(fabric?.name ?? firstColor.name)
  const [isNameTyped, setIsNameTyped] = useState(fabric !== null)
  const [color, setColor] = useState(fabric?.color ?? firstColor.color)
  const [eighthYards, setEighthYards] = useState((fabric?.yardsOwned ?? 0) * 8)
  const wholeYards = Math.floor(eighthYards / 8)

  const changeColor = (newColor: string, colorName: string | null) => {
    setColor(newColor)
    if (!isNameTyped && colorName) setName(colorName)
  }

  const save = () => {
    const details = { name: name.trim(), color, yardsOwned: eighthYards / 8 }
    onSave(
      fabric ? { ...fabric, ...details } : newSolidFabric({ ...details, directional: false }),
    )
  }

  return (
    <Dialog title={fabric ? 'Edit fabric' : 'Add a solid color'} onClose={onClose}>
      <ColorPicker value={color} onChange={changeColor} />
      <div className="mt-5 grid items-end gap-4 sm:grid-cols-2">
        <TextField
          label="Name"
          value={name}
          maxLength={60}
          onChange={(event) => {
            setName(event.target.value)
            setIsNameTyped(true)
          }}
        />
        <div className="flex flex-wrap items-end gap-3">
          <Stepper
            label="Yards owned"
            value={String(wholeYards)}
            onLess={wholeYards > 0 ? () => setEighthYards(eighthYards - 8) : null}
            onMore={wholeYards < 99 ? () => setEighthYards(eighthYards + 8) : null}
          />
          <SelectField
            label="Plus"
            value={eighthYards % 8}
            options={eighthOptions}
            onChange={(value) => setEighthYards(wholeYards * 8 + value)}
          />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-between gap-3">
        {fabric ? (
          <Button tone="danger" onClick={() => onDelete(fabric)}>
            Delete fabric
          </Button>
        ) : (
          <span />
        )}
        <Button tone="confirm" disabled={name.trim() === ''} onClick={save}>
          Save fabric
        </Button>
      </div>
    </Dialog>
  )
}
