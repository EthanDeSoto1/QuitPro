import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { findBlock } from '../../data/database'
import type { Block } from '../../domain/types'
import { Page } from '../../ui/Page'
import { BlockEditor } from './BlockEditor'

export function BlockEditorPage() {
  const { blockId = '' } = useParams()
  const [loaded, setLoaded] = useState<{ id: string; block: Block | null }>()

  useEffect(() => {
    let isCurrent = true
    findBlock(blockId)
      .catch(() => null)
      .then((block) => {
        if (isCurrent) setLoaded({ id: blockId, block })
      })
    return () => {
      isCurrent = false
    }
  }, [blockId])

  if (loaded?.id !== blockId) return null
  if (loaded.block) return <BlockEditor key={blockId} original={loaded.block} />
  return (
    <Page title="Block not found">
      <p>It may have been deleted.</p>
      <Link to="/blocks" className="mt-4 inline-block font-semibold underline">
        Back to your blocks
      </Link>
    </Page>
  )
}
