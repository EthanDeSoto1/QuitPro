import type { Quilt } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'

type DeleteUsedDialogProps = {
  name: string
  quilts: Quilt[]
  onDelete: () => void
  onClose: () => void
}

export function DeleteUsedDialog({ name, quilts, onDelete, onClose }: DeleteUsedDialogProps) {
  return (
    <Dialog title={`Delete ${name}?`} onClose={onClose}>
      <p className="text-lg">It is used in {quilts.length === 1 ? 'this quilt' : 'these quilts'}:</p>
      <ul className="mt-2 list-disc pl-6 text-lg font-semibold">
        {quilts.map((quilt) => (
          <li key={quilt.id}>{quilt.name || 'Unnamed quilt'}</li>
        ))}
      </ul>
      <p className="mt-3 text-lg">
        {quilts.length === 1 ? 'That quilt keeps' : 'Those quilts keep'} looking the same. You just
        won’t be able to pick {name} again.
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button onClick={onClose}>Keep it</Button>
        <Button tone="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </Dialog>
  )
}
