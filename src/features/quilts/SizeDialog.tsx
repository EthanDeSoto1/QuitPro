import type { Block, Eighths } from '../../domain/types'
import { blockSizesForGrid, formatInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { blockSizeOf, canResize } from './resizeBlocks'

type SizeDialogProps = {
  blocks: Block[]
  blockSize: Eighths
  onResize: () => void
  onClose: () => void
}

export function SizeDialog({ blocks, blockSize, onResize, onClose }: SizeDialogProps) {
  const resizable = blocks.filter((block) => canResize(block, blockSize))
  const stuck = blocks.filter((block) => !canResize(block, blockSize))
  const wanted = formatInches(blockSize)

  return (
    <Dialog title={`This quilt uses ${wanted} blocks`} onClose={onClose}>
      <div className="grid gap-4 text-lg">
        {resizable.length > 0 && (
          <p>
            {resizable.map(describeBlock).join(', ')} can be copied in the right size. The original
            stays as it is.
          </p>
        )}
        {stuck.map((block) => (
          <div key={block.id}>
            <p>
              <strong>{block.name || 'Unnamed block'}</strong> can’t be {wanted}, because its{' '}
              {block.gridSize} × {block.gridSize} grid would need cells that don’t fall on a ¼" line.
            </p>
            <p className="mt-1">Sizes that work: {sizesThatWork(block, blockSize)}.</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button onClick={onClose}>{resizable.length > 0 ? 'Not now' : 'OK'}</Button>
        {resizable.length > 0 && (
          <Button tone="confirm" onClick={onResize}>
            Make {wanted} {resizable.length === 1 ? 'copy' : 'copies'}
          </Button>
        )}
      </div>
    </Dialog>
  )
}

function describeBlock(block: Block): string {
  return `${block.name || 'Unnamed block'} (${formatInches(blockSizeOf(block))})`
}

function sizesThatWork(block: Block, blockSize: Eighths): string {
  return blockSizesForGrid(block.gridSize)
    .sort((a, b) => Math.abs(a - blockSize) - Math.abs(b - blockSize))
    .slice(0, 8)
    .sort((a, b) => a - b)
    .map(formatInches)
    .join(', ')
}
