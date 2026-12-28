import { setBlockDeleted } from '../../data/database'
import type { Block } from '../../domain/types'
import { showToast } from '../../ui/toasts'

export async function deleteBlockWithUndo(block: Block): Promise<void> {
  await setBlockDeleted(block.id, true)
  showToast(`${block.name || 'Block'} deleted`, {
    label: 'Undo',
    run: () => void setBlockDeleted(block.id, false),
  })
}
