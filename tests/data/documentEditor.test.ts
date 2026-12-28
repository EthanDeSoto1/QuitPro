import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createDocumentEditor } from '../../src/data/documentEditor'

type Counter = { count: number }

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function openEditor(save = vi.fn(async (_document: Counter) => {})) {
  const editor = createDocumentEditor<Counter>({ count: 0 }, save)
  const add = () => editor.getState().change(({ count }) => ({ count: count + 1 }))
  const count = () => editor.getState().document.count
  return { editor, save, add, count }
}

describe('undo and redo', () => {
  test('at least 50 steps can be undone and redone', () => {
    const { editor, add, count } = openEditor()
    for (let step = 0; step < 60; step++) add()
    for (let step = 0; step < 60; step++) editor.getState().undo()
    expect(count()).toBe(0)
    for (let step = 0; step < 60; step++) editor.getState().redo()
    expect(count()).toBe(60)
  })

  test('a new change clears redo, and a change that does nothing is not a step', () => {
    const { editor, add } = openEditor()
    add()
    editor.getState().undo()
    add()
    expect(editor.getState().future).toEqual([])
    editor.getState().change((document) => document)
    expect(editor.getState().past).toHaveLength(1)
  })

  test('a whole drag is one step, and a cancelled drag leaves nothing', () => {
    const { editor, add, count } = openEditor()
    editor.getState().beginGesture()
    add()
    add()
    editor.getState().endGesture()
    expect(editor.getState().past).toHaveLength(1)

    editor.getState().beginGesture()
    add()
    editor.getState().cancelGesture()
    expect(count()).toBe(2)
    expect(editor.getState().past).toHaveLength(1)
  })

  test('a cancelled drag keeps redo', () => {
    const { editor, add } = openEditor()
    add()
    editor.getState().undo()
    editor.getState().beginGesture()
    add()
    editor.getState().cancelGesture()
    expect(editor.getState().future).toHaveLength(1)
  })
})

describe('autosave', () => {
  test('saves within one second even while changes keep coming', async () => {
    const { save, add } = openEditor()
    for (let step = 0; step < 9; step++) {
      add()
      await vi.advanceTimersByTimeAsync(100)
    }
    expect(save).toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(500)
    expect(save).toHaveBeenLastCalledWith({ count: 9 })
  })

  test('leaving the screen saves at once and never saves twice', async () => {
    const { editor, save, add } = openEditor()
    await editor.getState().saveNow()
    expect(save).not.toHaveBeenCalled()
    add()
    await editor.getState().saveNow()
    await vi.advanceTimersByTimeAsync(2000)
    expect(save).toHaveBeenCalledTimes(1)
    expect(editor.getState().saveState).toBe('saved')
  })

  test('a failed save is shown and tried again', async () => {
    const save = vi.fn(async (_document: Counter) => {})
    save.mockRejectedValueOnce(new Error('full'))
    const { editor, add } = openEditor(save)
    add()
    await vi.advanceTimersByTimeAsync(500)
    expect(editor.getState().saveState).toBe('failed')
    await editor.getState().saveNow()
    expect(editor.getState().saveState).toBe('saved')
  })
})
