import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { findDesign } from '../../data/database'
import type { AppliqueDesign } from '../../domain/types'
import { Page } from '../../ui/Page'
import { DesignEditor } from './DesignEditor'

export function DesignEditorPage() {
  const { designId = '' } = useParams()
  const [loaded, setLoaded] = useState<{ id: string; design: AppliqueDesign | null }>()

  useEffect(() => {
    let isCurrent = true
    findDesign(designId)
      .catch(() => null)
      .then((design) => {
        if (isCurrent) setLoaded({ id: designId, design })
      })
    return () => {
      isCurrent = false
    }
  }, [designId])

  if (loaded?.id !== designId) return null
  if (loaded.design) return <DesignEditor key={designId} original={loaded.design} />
  return <DesignNotFound />
}

export function DesignNotFound() {
  return (
    <Page title="Design not found">
      <p>It may have been deleted.</p>
      <Link to="/applique" className="mt-4 inline-block font-semibold underline">
        Back to your appliqué
      </Link>
    </Page>
  )
}
