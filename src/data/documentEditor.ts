import { createStore, type StoreApi } from 'zustand/vanilla'

const HISTORY_LIMIT = 100
const SAVE_DELAY = 400

export type SaveState = 'saved' | 'saving' | 'failed'

export type DocumentEditor<T> = {
  document: T
  past: T[]
  future: T[]
  saveState: SaveState
  change: (edit: (document: T) => T) => void
  beginGesture: () => void
  endGesture: () => void
  cancelGesture: () => void
  undo: () => void
  redo: () => void
  saveNow: () => Promise<void>
}

export function createDocumentEditor<T>(
  original: T,
  save: (document: T) => Promise<void>,
): StoreApi<DocumentEditor<T>> {
  let savedDocument = original
  let gestureStart: T | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let saving = Promise.resolve()

  return createStore<DocumentEditor<T>>((set, get) => {
    const writeDocument = async () => {
      const { document } = get()
      if (document === savedDocument) return
      try {
        await save(document)
        savedDocument = document
        if (get().document === document) set({ saveState: 'saved' })
      } catch {
        set({ saveState: 'failed' })
      }
    }

    const saveNow = () => {
      clearTimeout(timer)
      timer = undefined
      saving = saving.then(writeDocument)
      return saving
    }

    const show = (document: T, rest: Partial<DocumentEditor<T>> = {}) => {
      set({ document, saveState: 'saving', ...rest })
      timer ??= setTimeout(() => void saveNow(), SAVE_DELAY)
    }

    const withHistory = (previous: T) => ({
      past: [...get().past, previous].slice(-HISTORY_LIMIT),
      future: [],
    })

    return {
      document: original,
      past: [],
      future: [],
      saveState: 'saved',
      saveNow,

      change: (edit) => {
        const previous = get().document
        const changed = edit(previous)
        if (changed === previous) return
        show(changed, gestureStart === null ? withHistory(previous) : {})
      },

      beginGesture: () => {
        gestureStart ??= get().document
      },

      endGesture: () => {
        const start = gestureStart
        gestureStart = null
        if (start !== null && start !== get().document) set(withHistory(start))
      },

      cancelGesture: () => {
        const start = gestureStart
        gestureStart = null
        if (start !== null && start !== get().document) show(start)
      },

      undo: () => {
        const { past, future, document } = get()
        const previous = past.at(-1)
        if (previous === undefined || gestureStart !== null) return
        show(previous, { past: past.slice(0, -1), future: [document, ...future] })
      },

      redo: () => {
        const { past, future, document } = get()
        const next = future[0]
        if (next === undefined || gestureStart !== null) return
        show(next, { past: [...past, document], future: future.slice(1) })
      },
    }
  })
}
