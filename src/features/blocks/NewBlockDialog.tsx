import { useState } from 'react'
import { newBlock } from '../../data/records'
import type { Block } from '../../domain/types'
import { cellForBlockSize, inches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { startingSlots } from './blockSlots'
import { SizeFields } from './SizeFields'

type NewBlockDialogProps = { onClose: () => void; onCreate: (block: Block) => void }

const USUAL_SIZE = inches(12)

export function NewBlockDialog({ onClose, onCreate }: NewBlockDialogProps) {
  const [size, setSize] = useState({ gridSize: 4, cell: inches(3) })

  const changeSize = (gridSize: number, cell: number) => {
    const usualCell = cellForBlockSize(gridSize, USUAL_SIZE)
    const isNewGrid = gridSize !== size.gridSize
    setSize({ gridSize, cell: isNewGrid ? (usualCell ?? inches(2)) : cell })
  }

  const create = () => {
    onCreate(newBlock('New block', { ...size, slots: startingSlots(), units: [] }))
  }

  return (
    <Dialog title="New block" onClose={onClose}>
      <SizeFields {...size} onChange={changeSize} />
      <div className="mt-6 flex justify-end">
        <Button tone="confirm" onClick={create}>
          Start designing
        </Button>
      </div>
    </Dialog>
  )
}
