import { type ReactNode, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import type { StoreApi } from 'zustand/vanilla'
import type { DocumentEditor, SaveState } from '../data/documentEditor'
import { Button } from './Button'
import { BackIcon, RedoIcon, UndoIcon } from './icons'
import { useSaveOnLeave } from './useSaveOnLeave'

type EditorHeaderProps<T> = {
  editor: StoreApi<DocumentEditor<T>>
  backTo: string
  backLabel: string
  nameLabel: string
  namePlaceholder: string
  children: ReactNode
}

function useUndoKeys(undo: () => void, redo: () => void) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const isTyping = event.target instanceof HTMLInputElement
      if (isTyping || !(event.metaKey || event.ctrlKey)) return
      const key = event.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      event.preventDefault()
      if (key === 'y' || event.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [undo, redo])
}

export function EditorHeader<T extends { name: string }>(props: EditorHeaderProps<T>) {
  const { editor, backTo, backLabel, nameLabel, namePlaceholder, children } = props
  const { document, past, future, saveState } = useStore(editor)
  const { change, beginGesture, endGesture, undo, redo, saveNow } = editor.getState()
  const navigate = useNavigate()

  useSaveOnLeave(saveNow)
  useUndoKeys(undo, redo)

  return (
    <header className="flex flex-wrap items-center gap-2 border-b border-ink/15 px-3 py-2 max-sm:gap-1 max-sm:px-2 max-sm:[&_button]:px-2.5">
      <Button className="px-0 max-sm:mr-auto" aria-label={backLabel} onClick={() => navigate(backTo)}>
        <BackIcon />
      </Button>
      <input
        aria-label={nameLabel}
        value={document.name}
        maxLength={60}
        placeholder={namePlaceholder}
        onChange={(event) => {
          const name = event.target.value
          change((current) => ({ ...current, name }))
        }}
        onFocus={beginGesture}
        onBlur={endGesture}
        className="min-h-11 min-w-32 flex-1 max-sm:order-1 max-sm:basis-2/3 rounded-xl border border-transparent bg-transparent px-2 font-heading text-3xl font-bold focus:border-ink/30 focus:bg-white"
      />
      <SaveMessage saveState={saveState} onRetry={saveNow} />
      <Button className="px-0" aria-label="Undo" disabled={past.length === 0} onClick={undo}>
        <UndoIcon />
      </Button>
      <Button className="px-0" aria-label="Redo" disabled={future.length === 0} onClick={redo}>
        <RedoIcon />
      </Button>
      {children}
    </header>
  )
}

function SaveMessage(props: { saveState: SaveState; onRetry: () => void }) {
  if (props.saveState === 'failed') {
    return (
      <Button tone="danger" onClick={props.onRetry}>
        Not saved. Try again
      </Button>
    )
  }
  return (
    <span role="status" className="min-w-14 text-right text-sm max-sm:order-2">
      {props.saveState === 'saved' ? 'Saved' : 'Saving…'}
    </span>
  )
}
