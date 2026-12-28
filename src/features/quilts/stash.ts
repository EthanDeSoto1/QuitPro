import { changeYardsOwned } from '../../data/database'
import type { StashChange } from '../../domain/quiltYardage'
import { showToast } from '../../ui/toasts'

export async function takeFromStash(changes: StashChange[]): Promise<void> {
  const yards = (pick: 'before' | 'after') =>
    changes.map((change) => ({ fabricId: change.fabricId, yardsOwned: change[pick] }))
  try {
    await changeYardsOwned(yards('after'))
    showToast('Taken off the fabric you own', {
      label: 'Undo',
      run: () => void changeYardsOwned(yards('before')),
    })
  } catch {
    showToast('Your fabrics could not be changed on this device')
  }
}
