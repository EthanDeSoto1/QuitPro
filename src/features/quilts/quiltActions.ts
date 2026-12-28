import { setQuiltDeleted } from '../../data/database'
import type { Quilt } from '../../domain/types'
import { showToast } from '../../ui/toasts'

export async function deleteQuiltWithUndo(quilt: Quilt): Promise<void> {
  await setQuiltDeleted(quilt.id, true)
  showToast(`${quilt.name || 'Quilt'} deleted`, {
    label: 'Undo',
    run: () => void setQuiltDeleted(quilt.id, false),
  })
}
