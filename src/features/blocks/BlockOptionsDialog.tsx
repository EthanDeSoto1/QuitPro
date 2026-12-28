import type { Block } from '../../domain/types'
import { countEmptyCells, type Symmetry } from '../../domain/editing'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { SizeFields } from './SizeFields'

type BlockOptionsDialogProps = {
  block: Block
  onSizeChange: (gridSize: number, cell: number) => void
  onRepeat: (symmetry: Symmetry) => void
  onCopy: () => void
  onDelete: () => void
  onClose: () => void
}

export function BlockOptionsDialog(props: BlockOptionsDialogProps) {
  const { block, onSizeChange, onRepeat, onCopy, onDelete, onClose } = props
  return (
    <Dialog title="Block options" onClose={onClose}>
      <SizeFields gridSize={block.gridSize} cell={block.cell} onChange={onSizeChange} />
      <p className="mt-2">
        A smaller grid removes pieces that no longer fit. Undo brings them back.
      </p>

      <section className="mt-6">
        <h3 className="text-2xl">Repeat the top left quarter</h3>
        <p>This replaces the other three quarters.</p>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button
            disabled={countEmptyCells(block) === block.gridSize ** 2}
            onClick={() => onRepeat('mirror')}
          >
            Mirror it
          </Button>
          <Button
            disabled={countEmptyCells(block) === block.gridSize ** 2}
            onClick={() => onRepeat('turn')}
          >
            Turn it, like a pinwheel
          </Button>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap justify-between gap-3">
        <Button onClick={onCopy}>Make a copy</Button>
        <Button tone="danger" onClick={onDelete}>
          Delete block
        </Button>
      </div>
    </Dialog>
  )
}
