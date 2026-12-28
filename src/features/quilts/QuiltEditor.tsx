import { type ReactNode, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { type Library, readSettings, saveQuilt } from '../../data/database'
import { createDocumentEditor } from '../../data/documentEditor'
import { copyQuilt } from '../../data/records'
import {
  alternateBrushes,
  clearCell,
  countEmptyPlaces,
  fillQuilt,
  fillQuiltRow,
  findCell,
  placeInCell,
  type QuiltBrush,
  quiltUsesBlock,
  recolorCells,
  replaceBlocks,
  rotateCell,
} from '../../domain/quiltEditing'
import { placeAt, type QuiltPlace } from '../../domain/quiltLayout'
import { planQuilt, type StashChange, stashChanges } from '../../domain/quiltYardage'
import type { Block, FabricId, Quilt, QuiltStatus, SlotId } from '../../domain/types'
import { Button } from '../../ui/Button'
import { CanvasControls } from '../../ui/canvas/CanvasControls'
import { useCanvasView } from '../../ui/canvas/useCanvasGestures'
import type { ScreenPoint } from '../../ui/canvas/viewport'
import { Dialog } from '../../ui/Dialog'
import { EditorHeader } from '../../ui/EditorHeader'
import { EraseIcon, FillRowIcon, PaintIcon, PlaceIcon, RotateIcon } from '../../ui/icons'
import { PanelTabs } from '../../ui/PanelTabs'
import { SelectField } from '../../ui/SelectField'
import { showToast } from '../../ui/toasts'
import { placementCorners } from '../applique/PlacementOutline'
import { usePlacements } from '../applique/usePlacements'
import { pickableFabrics } from '../fabric/FabricField'
import { FabricPicker } from '../fabric/FabricPicker'
import { BrushPicker } from './BrushPicker'
import { FabricsPanel } from './FabricsPanel'
import { FillDialog } from './FillDialog'
import { LayoutPanel } from './LayoutPanel'
import { QuiltAppliquePanel } from './QuiltAppliquePanel'
import { deleteQuiltWithUndo } from './quiltActions'
import { QuiltCanvas } from './QuiltCanvas'
import { describeSize, statusOptions } from './quiltLabels'
import type { QuiltLook } from './quiltPainter'
import { RecolorDialog } from './RecolorDialog'
import { blockSizeOf, canResize, findOrMakeResizedBlock } from './resizeBlocks'
import { SizeDialog } from './SizeDialog'
import { StashDialog } from './StashDialog'
import { takeFromStash } from './stash'

type Tool = 'place' | 'fillRow' | 'rotate' | 'recolor' | 'clear'
type Panel = 'blocks' | 'layout' | 'fabrics' | 'applique'
type OpenDialog =
  | { kind: 'options' | 'fill' | 'fixSizes' }
  | { kind: 'stash'; changes: StashChange[] }
  | { kind: 'recolor'; place: QuiltPlace }
  | { kind: 'resizeBrush'; block: Block; use: (brush: QuiltBrush) => void }
  | { kind: 'needFabric'; use: (fabricId: FabricId) => void }

const panels: { panel: Panel; label: string }[] = [
  { panel: 'blocks', label: 'Blocks' },
  { panel: 'layout', label: 'Layout' },
  { panel: 'fabrics', label: 'Fabrics' },
  { panel: 'applique', label: 'Appliqué' },
]

const looks: { look: QuiltLook; label: string }[] = [
  { look: 'color', label: 'Color' },
  { look: 'gray', label: 'Gray' },
  { look: 'outlines', label: 'Outlines' },
]

const tools: { tool: Tool; label: string; hint: string; icon: ReactNode }[] = [
  {
    tool: 'place',
    label: 'Place',
    hint: 'Pick a block, then tap or draw across the quilt. You can also drag a block in.',
    icon: <PlaceIcon />,
  },
  {
    tool: 'fillRow',
    label: 'Fill row',
    hint: 'Pick a block, then tap a row to fill it.',
    icon: <FillRowIcon />,
  },
  { tool: 'rotate', label: 'Turn', hint: 'Tap a block to turn it.', icon: <RotateIcon /> },
  {
    tool: 'recolor',
    label: 'Recolor',
    hint: 'Tap a block to choose its fabrics.',
    icon: <PaintIcon />,
  },
  { tool: 'clear', label: 'Clear', hint: 'Tap a place to empty it.', icon: <EraseIcon /> },
]

export function QuiltEditor({ original, library }: { original: Quilt; library: Library }) {
  const [editor] = useState(() => createDocumentEditor(original, saveQuilt))
  const quilt = useStore(editor, (state) => state.document)
  const { change, beginGesture, endGesture, cancelGesture, saveNow } = editor.getState()
  const navigate = useNavigate()
  const canvasView = useCanvasView()
  const { designs } = library
  const placements = usePlacements({ parent: quilt, designs, change })

  const [panel, setPanel] = useState<Panel>('blocks')
  const [tool, setTool] = useState<Tool>('place')
  const [look, setLook] = useState<QuiltLook>('color')
  const [chosenBrush, setBrush] = useState<QuiltBrush | null>(null)
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const draggedBrush = useRef<QuiltBrush | null>(null)
  const pressedPlace = useRef<QuiltPlace | null>(null)

  const { blocks, fabrics } = useMemo(
    () => ({
      blocks: [...library.blocks.values()]
        .filter((block) => block.deletedAt === null)
        .sort((a, b) => a.name.localeCompare(b.name)),
      fabrics: pickableFabrics(library.fabrics),
    }),
    [library],
  )

  const { blockSize } = quilt
  const wrongSizeBlock = (wanted: QuiltBrush | null) => {
    const block = wanted?.kind === 'block' ? library.blocks.get(wanted.blockId) : undefined
    return block && blockSizeOf(block) !== blockSize ? block : null
  }
  const brush = wrongSizeBlock(chosenBrush) ? null : chosenBrush
  const wrongSizeBlocks = [...library.blocks.values()].filter(
    (block) => blockSizeOf(block) !== blockSize && quiltUsesBlock(quilt, block.id),
  )
  const emptyPlaces = countEmptyPlaces(quilt)
  const usesBrush = tool === 'place' || tool === 'fillRow'

  const withRightSize = (wanted: QuiltBrush, use: (brush: QuiltBrush) => void) => {
    const block = wrongSizeBlock(wanted)
    if (block) setDialog({ kind: 'resizeBrush', block, use })
    else use(wanted)
  }

  const latest = useRef({ withRightSize })
  latest.current = { withRightSize }
  const pickerActions = useMemo(
    () => ({
      choose: (wanted: QuiltBrush) => latest.current.withRightSize(wanted, setBrush),
      startDrag: (wanted: QuiltBrush) => {
        draggedBrush.current = wanted
      },
    }),
    [],
  )

  const applyTool = (point: ScreenPoint, isDrag: boolean) => {
    const place = placeAt(quilt, point)
    if (!isDrag) pressedPlace.current = place
    if (!place) return
    if (panel !== 'blocks') return
    if (usesBrush && !brush) {
      if (!isDrag) showToast('Pick a block or a plain fabric first')
      return
    }
    if (tool === 'place') change((current) => placeInCell(current, place, brush!))
    if (tool === 'clear') change((current) => clearCell(current, place))
    if (isDrag) return
    if (tool === 'fillRow') change((current) => fillQuiltRow(current, place.row, brush!))
    if (tool === 'rotate') change((current) => rotateCell(current, place))
  }

  const finishPress = () => {
    endGesture()
    const place = pressedPlace.current
    if (panel === 'blocks' && tool === 'recolor' && place && findCell(quilt, place)?.blockId) {
      setDialog({ kind: 'recolor', place })
    }
  }

  const dropBlock = (point: ScreenPoint) => {
    const dropped = draggedBrush.current
    const place = placeAt(quilt, point)
    draggedBrush.current = null
    if (!dropped || !place) return
    withRightSize(dropped, (rightSize) => {
      setBrush(rightSize)
      change((current) => placeInCell(current, place, rightSize))
    })
  }

  const resizeThen = async (wrongSize: Block[], use: (newIds: Map<string, string>) => void) => {
    try {
      const newIds = new Map<string, string>()
      for (const block of wrongSize.filter((candidate) => canResize(candidate, blockSize))) {
        const resized = await findOrMakeResizedBlock(block, blockSize, library.blocks.values())
        newIds.set(block.id, resized.id)
      }
      setDialog(null)
      use(newIds)
    } catch {
      showToast('The resized copy could not be saved on this device')
    }
  }

  const nameOfBrush = (named: QuiltBrush) =>
    named.kind === 'block'
      ? library.blocks.get(named.blockId)?.name || 'this block'
      : `plain ${library.fabrics.get(named.fabricId)?.name ?? 'fabric'}`

  const recolor = (
    place: QuiltPlace,
    slotFabrics: Record<SlotId, FabricId>,
    isEveryBlock: boolean,
  ) => {
    const blockId = findCell(quilt, place)?.blockId
    change((current) =>
      recolorCells(current, slotFabrics, (cell) =>
        isEveryBlock
          ? cell.blockId === blockId
          : cell.row === place.row && cell.col === place.col,
      ),
    )
    setDialog(null)
  }

  const openCopy = async () => {
    const copy = copyQuilt(quilt)
    try {
      await saveNow()
      await saveQuilt(copy)
      await navigate(`/quilts/${copy.id}`)
      showToast(`This is ${copy.name}`)
    } catch {
      showToast('The copy could not be saved on this device')
    }
  }

  const openGuide = async () => {
    await saveNow()
    await navigate(`/quilts/${quilt.id}/guide`)
  }

  const changeStatus = async (status: QuiltStatus) => {
    const isStartingToCut = status === 'cutting' && quilt.status === 'planning'
    change((current) => ({ ...current, status }))
    if (!isStartingToCut) return
    const { needs } = planQuilt(quilt, library, await readSettings())
    const changes = stashChanges(needs)
    if (changes.length > 0) setDialog({ kind: 'stash', changes })
  }

  const deleteQuilt = async () => {
    await saveNow()
    await deleteQuiltWithUndo(quilt)
    await navigate('/quilts')
  }

  return (
    <div className="flex h-full flex-col">
      <EditorHeader
        editor={editor}
        backTo="/quilts"
        backLabel="Back to quilts"
        nameLabel="Quilt name"
        namePlaceholder="Unnamed quilt"
      >
        <Button onClick={() => setDialog({ kind: 'options' })}>Options</Button>
        <Button tone="confirm" className="!text-lg" onClick={() => void openGuide()}>
          Instructions
        </Button>
      </EditorHeader>

      <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
        <div className="min-h-0 min-w-0 flex-1">
          <QuiltCanvas
            canvasView={canvasView}
            quilt={quilt}
            library={library}
            look={look}
            label={`${quilt.name || 'Unnamed quilt'}, ${quilt.cols} blocks across and ${quilt.rows} down`}
            onDropBlock={dropBlock}
            outline={
              panel === 'applique' && placements.chosen
                ? placementCorners(placements.chosen, designs)
                : null
            }
            onPress={(point, scale) => {
              beginGesture()
              if (panel === 'applique') placements.press(point, scale)
              else applyTool(point, false)
            }}
            onDrag={(point) =>
              panel === 'applique' ? placements.drag(point) : applyTool(point, true)
            }
            onRelease={finishPress}
            onCancel={cancelGesture}
          />
        </div>

        <aside className="flex h-[46%] shrink-0 flex-col gap-4 overflow-y-auto border-t border-ink/15 p-3 landscape:h-auto landscape:w-84 landscape:border-t-0 landscape:border-l">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {describeSize(quilt)} finished
              <span className="block text-sm font-normal">
                {emptyPlaces === 0
                  ? 'Every place is filled'
                  : `${emptyPlaces} empty ${emptyPlaces === 1 ? 'place' : 'places'}`}
              </span>
            </p>
            <div className="flex gap-2">
              <CanvasControls canvasView={canvasView} />
            </div>
          </div>

          <div role="group" aria-label="View" className="grid grid-cols-3 gap-1.5">
            {looks.map((choice) => (
              <Button
                key={choice.look}
                isSelected={look === choice.look}
                className="px-1"
                onClick={() => setLook(choice.look)}
              >
                {choice.label}
              </Button>
            ))}
          </div>

          {wrongSizeBlocks.length > 0 && (
            <div className="rounded-xl border border-rose bg-white p-3">
              <p>Some blocks in this quilt are a different size than the quilt needs.</p>
              <Button className="mt-2" onClick={() => setDialog({ kind: 'fixSizes' })}>
                Fix sizes
              </Button>
            </div>
          )}

          <PanelTabs chosen={panel} tabs={panels} onChoose={setPanel} />

          {panel === 'blocks' && (
            <>
              <div>
                <div role="group" aria-label="Tools" className="grid grid-cols-5 gap-1.5 landscape:grid-cols-3">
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
                <p className="mt-2 text-sm">
                  {tools.find((choice) => choice.tool === tool)!.hint}
                </p>
              </div>
              {usesBrush && (
                <>
                  <Button disabled={!brush} onClick={() => setDialog({ kind: 'fill' })}>
                    Fill the whole quilt
                  </Button>
                  {blocks.length === 0 && (
                    <p>You have no blocks yet. Design one, or start from a starter block.</p>
                  )}
                  <BrushPicker
                    blocks={blocks}
                    fabrics={fabrics}
                    designs={designs}
                    blockSize={blockSize}
                    chosen={brush}
                    onChoose={pickerActions.choose}
                    onDragStart={pickerActions.startDrag}
                  />
                </>
              )}
            </>
          )}
          {panel === 'layout' && (
            <LayoutPanel
              quilt={quilt}
              library={library}
              onChange={change}
              onNeedFabric={(use) => setDialog({ kind: 'needFabric', use })}
            />
          )}
          {panel === 'fabrics' && (
            <FabricsPanel
              quilt={quilt}
              library={library}
              onChange={change}
              onSeeYardage={() => void openGuide()}
            />
          )}
          {panel === 'applique' && (
            <QuiltAppliquePanel
              quilt={quilt}
              library={library}
              placements={placements}
              change={change}
              onLeave={saveNow}
            />
          )}
        </aside>
      </div>

      {dialog?.kind === 'options' && (
        <Dialog title="Quilt options" onClose={() => setDialog(null)}>
          <SelectField
            label="Where is this quilt now?"
            value={quilt.status}
            options={statusOptions}
            onChange={(status) => void changeStatus(status)}
          />
          <div className="mt-8 flex flex-wrap justify-between gap-3">
            <Button onClick={() => void openCopy()}>Make a copy</Button>
            <Button tone="danger" onClick={() => void deleteQuilt()}>
              Delete quilt
            </Button>
          </div>
        </Dialog>
      )}
      {dialog?.kind === 'stash' && (
        <StashDialog
          changes={dialog.changes}
          fabrics={library.fabrics}
          onTake={() => {
            void takeFromStash(dialog.changes)
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'fill' && brush && (
        <FillDialog
          brushName={nameOfBrush(brush)}
          blocks={blocks}
          fabrics={fabrics}
          designs={designs}
          blockSize={blockSize}
          onFill={() => {
            change((current) => fillQuilt(current, brush))
            setDialog(null)
          }}
          onAlternate={(wanted) => {
            setDialog(null)
            withRightSize(wanted, (second) =>
              change((current) => alternateBrushes(current, brush, second)),
            )
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'fixSizes' && (
        <SizeDialog
          blocks={wrongSizeBlocks}
          blockSize={blockSize}
          onResize={() =>
            void resizeThen(wrongSizeBlocks, (newIds) =>
              change((current) => replaceBlocks(current, newIds)),
            )
          }
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'resizeBrush' && (
        <SizeDialog
          blocks={[dialog.block]}
          blockSize={blockSize}
          onResize={() =>
            void resizeThen([dialog.block], (newIds) =>
              dialog.use({ kind: 'block', blockId: newIds.get(dialog.block.id)! }),
            )
          }
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'recolor' && (
        <RecolorDialogFor
          quilt={quilt}
          library={library}
          place={dialog.place}
          onApply={(slotFabrics, isEveryBlock) => recolor(dialog.place, slotFabrics, isEveryBlock)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'needFabric' && (
        <FabricPicker
          title="Choose a fabric"
          fabrics={fabrics}
          onPick={(fabricId) => {
            dialog.use(fabricId)
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}

type RecolorDialogForProps = {
  quilt: Quilt
  library: Library
  place: QuiltPlace
  onApply: (slotFabrics: Record<SlotId, FabricId>, isEveryBlock: boolean) => void
  onClose: () => void
}

function RecolorDialogFor({ quilt, library, place, ...actions }: RecolorDialogForProps) {
  const cell = findCell(quilt, place)
  const block = library.blocks.get(cell?.blockId ?? '')
  if (!cell || !block) return null
  return <RecolorDialog cell={cell} block={block} library={library} {...actions} />
}
