import type { Designs } from '../../domain/applique'
import type { QuiltBrush } from '../../domain/quiltEditing'
import type { Block, Eighths, Fabric } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { BrushPicker } from './BrushPicker'

type FillDialogProps = {
  brushName: string
  blocks: Block[]
  fabrics: Fabric[]
  designs: Designs
  blockSize: Eighths
  onFill: () => void
  onAlternate: (second: QuiltBrush) => void
  onClose: () => void
}

export function FillDialog(props: FillDialogProps) {
  const { brushName, blocks, fabrics, designs, blockSize, onFill, onAlternate, onClose } = props
  return (
    <Dialog title="Fill the quilt" onClose={onClose}>
      <p className="text-lg">This replaces every block in the quilt. Undo brings them back.</p>
      <Button tone="confirm" className="mt-4" onClick={onFill}>
        Use only {brushName}
      </Button>
      <h3 className="mt-6 mb-2 text-2xl">Or take turns with</h3>
      <BrushPicker
        blocks={blocks}
        fabrics={fabrics}
        designs={designs}
        blockSize={blockSize}
        chosen={null}
        onChoose={onAlternate}
      />
    </Dialog>
  )
}
