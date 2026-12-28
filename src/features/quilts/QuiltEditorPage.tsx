import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { findQuilt, readLibrary } from '../../data/database'
import type { Quilt } from '../../domain/types'
import { Page } from '../../ui/Page'
import { QuiltEditor } from './QuiltEditor'

export function QuiltEditorPage() {
  const { quiltId = '' } = useParams()
  const library = useLiveQuery(readLibrary)
  const [loaded, setLoaded] = useState<{ id: string; quilt: Quilt | null }>()

  useEffect(() => {
    let isCurrent = true
    findQuilt(quiltId)
      .catch(() => null)
      .then((quilt) => {
        if (isCurrent) setLoaded({ id: quiltId, quilt })
      })
    return () => {
      isCurrent = false
    }
  }, [quiltId])

  if (loaded?.id !== quiltId || !library) return null
  if (loaded.quilt) {
    return <QuiltEditor key={quiltId} original={loaded.quilt} library={library} />
  }
  return (
    <Page title="Quilt not found">
      <p>It may have been deleted.</p>
      <Link to="/quilts" className="mt-4 inline-block font-semibold underline">
        Back to your quilts
      </Link>
    </Page>
  )
}
