import { useState } from 'react'
import { newQuilt } from '../../data/records'
import { gridForPreset, quiltPresets } from '../../domain/quiltLayout'
import type { Quilt } from '../../domain/types'
import { inches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { SelectField } from '../../ui/SelectField'
import { describeSize } from './quiltLabels'
import { sizeOptions } from './sizeOptions'

type NewQuiltDialogProps = { onCreate: (quilt: Quilt) => void; onClose: () => void }

export function NewQuiltDialog({ onCreate, onClose }: NewQuiltDialogProps) {
  const [blockSize, setBlockSize] = useState(inches(12))
  const [presetName, setPresetName] = useState('Throw')
  const choices = quiltPresets.map((preset) => {
    const plain = { blockSize, sashing: null, borders: [] }
    return { name: preset.name, layout: { ...plain, ...gridForPreset(preset, plain) } }
  })
  const chosen = choices.find((choice) => choice.name === presetName)!

  return (
    <Dialog title="New quilt" onClose={onClose}>
      <div role="group" aria-label="Quilt size" className="grid gap-2 sm:grid-cols-2">
        {choices.map(({ name, layout }) => (
          <Button
            key={name}
            isSelected={name === presetName}
            className="!justify-start"
            onClick={() => setPresetName(name)}
          >
            <span className="text-left">
              <span className="text-lg">{name}</span>, {describeSize(layout)}
              <span className="block text-sm font-normal">
                {layout.cols} blocks across, {layout.rows} down
              </span>
            </span>
          </Button>
        ))}
      </div>
      <div className="mt-4">
        <SelectField
          label="Finished block size"
          value={blockSize}
          options={sizeOptions(3, 24, 0.5)}
          onChange={setBlockSize}
        />
      </div>
      <p className="mt-3">You can change all of this later, and add sashing and borders.</p>
      <div className="mt-6 flex justify-end">
        <Button
          tone="confirm"
          onClick={() => onCreate(newQuilt(`New ${presetName.toLowerCase()} quilt`, chosen.layout))}
        >
          Start planning
        </Button>
      </div>
    </Dialog>
  )
}
