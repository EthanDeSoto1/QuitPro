import { useLiveQuery } from 'dexie-react-hooks'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { listFabrics, saveBlock } from '../../data/database'
import { createDocumentEditor } from '../../data/documentEditor'
import { copyBlock, newId } from '../../data/records'
import {
  cellAt,
  changeGrid,
  countEmptyCells,
  eraseUnit,
  fillRow,
  fitTemplate,
  flipPlacedUnit,
  isSlotUsed,
  makeTemplate,
  paintPatch,
  placeUnit,
  repeatQuarter,
  rotatePlacedUnit,
  setMainSlot,
  type Symmetry,
  type UnitTemplate,
  unitAt,
} from '../../domain/editing'
import type { Block, BlockSlot, SlotId } from '../../domain/types'
import { formatInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { CanvasControls, DesignCanvas, useCanvasView } from '../../ui/canvas/DesignCanvas'
import type { ScreenPoint } from '../../ui/canvas/viewport'
import {
  BackIcon,
  EraseIcon,
  FillRowIcon,
  FlipIcon,
  PaintIcon,
  PlaceIcon,
  RedoIcon,
  RotateIcon,
  UndoIcon,
} from '../../ui/icons'
import { showToast } from '../../ui/toasts'
import { useSaveOnLeave } from '../../ui/useSaveOnLeave'
import { deleteBlockWithUndo } from './blockActions'
import { BlockOptionsDialog } from './BlockOptionsDialog'
import { BlockPatches } from './BlockPicture'
import { nextSlot, withFabricColors } from './blockSlots'
import { PlacePanel } from './PlacePanel'
import { SlotDialog } from './SlotDialog'

type Tool = 'place' | 'fillRow' | 'paint' | 'erase' | 'rotate' | 'flip'

const tools: { tool: Tool; label: string; hint: string; icon: ReactNode }[] = [
  { tool: 'place', label: 'Place', hint: 'Tap the grid to add this piece.', icon: <PlaceIcon /> },
  {
    tool: 'fillRow',
    label: 'Fill row',
    hint: 'Tap a row to fill it with this piece.',
    icon: <FillRowIcon />,
  },
  {
    tool: 'paint',
    label: 'Paint',
    hint: 'Pick a fabric, then tap the patches to change.',
    icon: <PaintIcon />,
  },
  { tool: 'erase', label: 'Erase', hint: 'Tap a piece to remove it.', icon: <EraseIcon /> },
  { tool: 'rotate', label: 'Turn', hint: 'Tap a piece to turn it.', icon: <RotateIcon /> },
  { tool: 'flip', label: 'Flip', hint: 'Tap a piece to flip it.', icon: <FlipIcon /> },
]

export function BlockEditor({ original }: { original: Block }) {
  const [editor] = useState(() => createDocumentEditor(original, saveBlock))
  const { document: block, past, future, saveState } = useStore(editor)
  const { change, beginGesture, endGesture, cancelGesture, undo, redo, saveNow } =
    editor.getState()
  const fabrics = useLiveQuery(listFabrics) ?? []
  const navigate = useNavigate()

  const [tool, setTool] = useState<Tool>('place')
  const [chosenSlot, setChosenSlot] = useState<SlotId>(block.slots[0]!.id)
  const [chosenTemplate, setChosenTemplate] = useState<UnitTemplate>(() =>
    makeTemplate('square', block.slots[0]!.id, (block.slots[1] ?? block.slots[0]!).id),
  )
  const [isGray, setIsGray] = useState(false)
  const [editedSlot, setEditedSlot] = useState<BlockSlot | null>(null)
  const [isShowingOptions, setIsShowingOptions] = useState(false)
  const canvasView = useCanvasView()
  const placedIds = useRef(new Set<string>())

  useSaveOnLeave(saveNow)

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

  const slotIds = block.slots.map((slot) => slot.id)
  const keepKnownSlot = (slotId: SlotId) => (slotIds.includes(slotId) ? slotId : slotIds[0]!)
  const activeSlot = keepKnownSlot(chosenSlot)
  const backgroundSlot = slotIds.find((slotId) => slotId !== activeSlot) ?? activeSlot
  const template = fitTemplate(
    { ...chosenTemplate, slots: chosenTemplate.slots.map(keepKnownSlot) },
    block.gridSize,
  )

  const colored = withFabricColors(block, fabrics)
  const size = block.gridSize * block.cell
  const emptyCells = countEmptyCells(block)
  const usesTemplate = tool === 'place' || tool === 'fillRow'

  const applyTool = (point: ScreenPoint, isDrag: boolean) => {
    const cell = cellAt(block, point)
    if (!cell) return
    switch (tool) {
      case 'place':
        if (!isDrag) placedIds.current.clear()
        change((current) => {
          const unitId = unitAt(current, cell)?.id
          if (unitId && placedIds.current.has(unitId)) return current
          return placeUnit(current, template, cell, () => {
            const id = newId()
            placedIds.current.add(id)
            return id
          })
        })
        break
      case 'paint':
        change((current) => paintPatch(current, point, activeSlot))
        break
      case 'erase':
        change((current) => eraseUnit(current, cell))
        break
      case 'fillRow':
        if (!isDrag) change((current) => fillRow(current, template, cell.row, newId))
        break
      case 'rotate':
        if (!isDrag) change((current) => rotatePlacedUnit(current, cell))
        break
      case 'flip':
        if (!isDrag) change((current) => flipPlacedUnit(current, cell))
        break
    }
  }

  const chooseSlot = (slotId: SlotId) => {
    setChosenSlot(slotId)
    if (usesTemplate) setChosenTemplate(setMainSlot(template, slotId))
  }

  const addSlot = () => {
    const slot = nextSlot(block.slots)
    if (!slot) return
    change((current) => ({ ...current, slots: [...current.slots, slot] }))
    setChosenSlot(slot.id)
    setChosenTemplate(setMainSlot(template, slot.id))
  }

  const saveSlot = (changed: BlockSlot) => {
    change((current) => ({
      ...current,
      slots: current.slots.map((slot) => (slot.id === changed.id ? changed : slot)),
    }))
    setEditedSlot(null)
  }

  const removeSlot = (slotId: SlotId) => {
    change((current) => ({
      ...current,
      slots: current.slots.filter((slot) => slot.id !== slotId),
    }))
    setEditedSlot(null)
  }

  const repeat = (symmetry: Symmetry) => {
    const repeated = repeatQuarter(block, symmetry, newId)
    if (!repeated) {
      showToast('A piece crosses the middle unevenly, so the quarter cannot be repeated')
    } else {
      change(() => repeated)
    }
    setIsShowingOptions(false)
  }

  const openCopy = async () => {
    const copy = copyBlock(block)
    try {
      await saveNow()
      await saveBlock(copy)
      await navigate(`/blocks/${copy.id}`)
      showToast(`This is ${copy.name}`)
    } catch {
      showToast('The copy could not be saved on this device')
    }
  }

  const openGuide = async () => {
    await saveNow()
    await navigate(`/blocks/${block.id}/guide`)
  }

  const deleteBlock = async () => {
    await saveNow()
    await deleteBlockWithUndo(block)
    await navigate('/blocks')
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-2 border-b border-ink/15 px-3 py-2">
        <Button className="px-0" aria-label="Back to blocks" onClick={() => navigate('/blocks')}>
          <BackIcon />
        </Button>
        <input
          aria-label="Block name"
          value={block.name}
          maxLength={60}
          placeholder="Unnamed block"
          onChange={(event) => {
            const name = event.target.value
            change((current) => ({ ...current, name }))
          }}
          onFocus={beginGesture}
          onBlur={endGesture}
          className="min-h-11 min-w-32 flex-1 max-sm:order-last max-sm:basis-full rounded-xl border border-transparent bg-transparent px-2 font-heading text-3xl font-bold focus:border-ink/30 focus:bg-white"
        />
        <SaveMessage saveState={saveState} onRetry={saveNow} />
        <Button className="px-0" aria-label="Undo" disabled={past.length === 0} onClick={undo}>
          <UndoIcon />
        </Button>
        <Button className="px-0" aria-label="Redo" disabled={future.length === 0} onClick={redo}>
          <RedoIcon />
        </Button>
        <Button onClick={() => setIsShowingOptions(true)}>Options</Button>
        <Button tone="confirm" className="!text-lg" onClick={() => void openGuide()}>
          Instructions
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
        <div className="min-h-0 min-w-0 flex-1">
          <DesignCanvas
            canvasView={canvasView}
            design={{ width: size, height: size }}
            label={`${block.name || 'Unnamed block'}, ${block.gridSize} by ${block.gridSize} grid`}
            isGray={isGray}
            onPress={(point) => {
              beginGesture()
              applyTool(point, false)
            }}
            onDrag={(point) => applyTool(point, true)}
            onRelease={endGesture}
            onCancel={cancelGesture}
          >
            <GridLines gridSize={block.gridSize} cell={block.cell} />
            <BlockPatches block={colored} />
          </DesignCanvas>
        </div>

        <aside className="flex max-h-[48%] shrink-0 flex-col gap-4 overflow-y-auto border-t border-ink/15 p-3 landscape:max-h-none landscape:w-84 landscape:border-t-0 landscape:border-l">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {formatInches(size)} block, {formatInches(block.cell)} cells
              <span className="block text-sm font-normal">
                {emptyCells === 0
                  ? 'Every cell is filled'
                  : `${emptyCells} empty ${emptyCells === 1 ? 'cell' : 'cells'}`}
              </span>
            </p>
            <div className="flex gap-2">
              <CanvasControls canvasView={canvasView} />
              <Button isSelected={isGray} onClick={() => setIsGray(!isGray)}>
                Gray
              </Button>
            </div>
          </div>

          <div role="group" aria-label="Fabrics" className="flex flex-wrap gap-2">
            {colored.slots.map((slot) => (
              <Button
                key={slot.id}
                isSelected={slot.id === activeSlot}
                className="px-2"
                onClick={() => chooseSlot(slot.id)}
              >
                <span
                  className="size-7 rounded border border-ink/30"
                  style={{ backgroundColor: slot.color }}
                />
                {slot.label || slot.id}
              </Button>
            ))}
            <Button
              onClick={() => setEditedSlot(colored.slots.find((slot) => slot.id === activeSlot)!)}
            >
              Change color
            </Button>
            {nextSlot(block.slots) && <Button onClick={addSlot}>Add fabric</Button>}
          </div>

          <div>
            <div role="group" aria-label="Tools" className="grid grid-cols-6 gap-1.5 landscape:grid-cols-3">
              {tools.map((choice) => (
                <Button
                  key={choice.tool}
                  isSelected={tool === choice.tool}
                  className="flex-col !gap-0 px-1 !text-sm"
                  onClick={() => setTool(choice.tool)}
                >
                  {choice.icon}
                  {choice.label}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-sm">{tools.find((choice) => choice.tool === tool)!.hint}</p>
          </div>

          {usesTemplate && (
            <PlacePanel
              block={colored}
              template={template}
              mainSlot={activeSlot}
              backgroundSlot={backgroundSlot}
              onChange={setChosenTemplate}
            />
          )}
        </aside>
      </div>

      {editedSlot && (
        <SlotDialog
          slot={editedSlot}
          fabrics={fabrics}
          onSave={saveSlot}
          onRemove={
            isSlotUsed(block, editedSlot.id) || block.slots.length === 1
              ? null
              : () => removeSlot(editedSlot.id)
          }
          onClose={() => setEditedSlot(null)}
        />
      )}
      {isShowingOptions && (
        <BlockOptionsDialog
          block={block}
          onSizeChange={(gridSize, cell) =>
            change((current) => ({ ...changeGrid(current, gridSize), cell }))
          }
          onRepeat={repeat}
          onCopy={() => void openCopy()}
          onDelete={() => void deleteBlock()}
          onClose={() => setIsShowingOptions(false)}
        />
      )}
    </div>
  )
}

function SaveMessage(props: { saveState: 'saved' | 'saving' | 'failed'; onRetry: () => void }) {
  if (props.saveState === 'failed') {
    return (
      <Button tone="danger" onClick={props.onRetry}>
        Not saved. Try again
      </Button>
    )
  }
  return (
    <span role="status" className="min-w-14 text-right text-sm max-sm:flex-1">
      {props.saveState === 'saved' ? 'Saved' : 'Saving…'}
    </span>
  )
}

function GridLines({ gridSize, cell }: { gridSize: number; cell: number }) {
  const size = gridSize * cell
  const lines = Array.from({ length: gridSize + 1 }, (_, index) => index * cell)
  return (
    <g stroke="#493A31" strokeOpacity="0.35" strokeDasharray="4 4">
      {lines.map((line) => (
        <path
          key={line}
          d={`M${line} 0V${size}M0 ${line}H${size}`}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </g>
  )
}
