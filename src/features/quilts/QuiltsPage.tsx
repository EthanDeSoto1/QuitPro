import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { type Library, listQuilts, readLibrary, saveQuilt } from '../../data/database'
import { copyQuilt } from '../../data/records'
import type { Quilt } from '../../domain/types'
import { Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { showToast } from '../../ui/toasts'
import { NewQuiltDialog } from './NewQuiltDialog'
import { deleteQuiltWithUndo } from './quiltActions'
import { describeSize, statusLabels } from './quiltLabels'
import { QuiltPicture } from './QuiltPicture'

export function QuiltsPage() {
  const [isCreating, setIsCreating] = useState(false)
  const quilts = useLiveQuery(listQuilts)
  const library = useLiveQuery(readLibrary)
  const navigate = useNavigate()

  const createAndOpen = async (quilt: Quilt) => {
    try {
      await saveQuilt(quilt)
      await navigate(`/quilts/${quilt.id}`)
    } catch {
      showToast('The quilt could not be saved on this device')
    }
  }

  return (
    <Page title="Quilts">
      <Button tone="confirm" onClick={() => setIsCreating(true)}>
        New quilt
      </Button>

      {quilts?.length === 0 && (
        <p className="mt-8">
          No quilts yet. Pick a size to start, then fill it with your blocks.
        </p>
      )}

      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {library &&
          quilts?.map((quilt) => <QuiltCard key={quilt.id} quilt={quilt} library={library} />)}
      </ul>

      {isCreating && (
        <NewQuiltDialog
          onCreate={(quilt) => void createAndOpen(quilt)}
          onClose={() => setIsCreating(false)}
        />
      )}
    </Page>
  )
}

function QuiltCard({ quilt, library }: { quilt: Quilt; library: Library }) {
  const name = quilt.name || 'Unnamed quilt'
  const saveCopy = () => {
    const copy = copyQuilt(quilt)
    void saveQuilt(copy).then(() => showToast(`${copy.name} added`))
  }

  return (
    <li className="flex flex-col rounded-xl border border-ink/15 bg-white p-3">
      <Link to={`/quilts/${quilt.id}`} className="block flex-1">
        <QuiltPicture quilt={quilt} library={library} />
        <span className="mt-2 block font-semibold break-words">{name}</span>
        <span className="block text-sm">{describeSize(quilt)}</span>
        <span className="block text-sm">{statusLabels[quilt.status]}</span>
      </Link>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button className="flex-1 px-2" aria-label={`Copy ${name}`} onClick={saveCopy}>
          Copy
        </Button>
        <Button
          className="flex-1 px-2"
          tone="danger"
          aria-label={`Delete ${name}`}
          onClick={() => void deleteQuiltWithUndo(quilt)}
        >
          Delete
        </Button>
      </div>
    </li>
  )
}
