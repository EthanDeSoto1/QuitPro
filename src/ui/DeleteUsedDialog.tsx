import { Button } from './Button'
import { Dialog } from './Dialog'

type DeleteUsedDialogProps = {
  name: string
  uses: string[]
  onDelete: () => void
  onClose: () => void
}

export function DeleteUsedDialog({ name, uses, onDelete, onClose }: DeleteUsedDialogProps) {
  return (
    <Dialog title={`Delete ${name}?`} onClose={onClose}>
      <p className="text-lg">It is used in:</p>
      <ul className="mt-2 list-disc pl-6 text-lg font-semibold">
        {uses.map((use, index) => (
          <li key={index}>{use}</li>
        ))}
      </ul>
      <p className="mt-3 text-lg">
        {uses.length === 1 ? 'That design keeps' : 'Those designs keep'} looking the same. You just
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
