import { type ReactNode, useDeferredValue, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from 'zustand'
import { saveDesign } from '../../data/database'
import { createDocumentEditor } from '../../data/documentEditor'
import { copyAppliqueDesign, newId } from '../../data/records'
import {
  addPieces,
  changePieces,
  findWarnings,
  isSlotInDesign,
  LARGEST_DESIGN,
  piecesBounds,
  replaceRing,
  resizeDesign,
  ringNodes,
  SMALLEST_DESIGN,
} from '../../domain/applique'
import { makeLetters, makeShape, shapeNames } from '../../domain/appliqueShapes'
import { plainLetters } from '../../domain/letterStyles'
import {
  boundsSize,
  isCorner,
  makeCorner,
  makeSmooth,
  pathData,
  removeNode,
} from '../../domain/paths'
import type { AppliqueDesign, AppliquePiece, PathNode, SlotId } from '../../domain/types'
import { formatDecimalInches } from '../../domain/units'
import { Button } from '../../ui/Button'
import { CanvasControls } from '../../ui/canvas/CanvasControls'
import { DesignCanvas } from '../../ui/canvas/DesignCanvas'
import { useCanvasView } from '../../ui/canvas/useCanvasGestures'
import { Dialog } from '../../ui/Dialog'
import { EditorHeader } from '../../ui/EditorHeader'
import { InchesField } from '../../ui/InchesField'
import { DrawIcon, HoleIcon, PointsIcon, SelectIcon } from '../../ui/icons'
import { usePhoto } from '../../ui/photos'
import { showToast } from '../../ui/toasts'
import { SlotDialog } from '../blocks/SlotDialog'
import { FabricSwatch } from '../fabric/FabricSwatch'
import { AppliqueShapes } from './AppliqueShapes'
import { InchGrid, NodeMarks, SelectionBox } from './DesignOverlay'
import { type DesignSlot, nextDesignSlot, slotName } from './designSlots'
import { LayerList } from './LayerList'
import { LettersDialog } from './LettersDialog'
import { PiecePanel } from './PiecePanel'
import { TracePanel } from './TracePanel'
import { type DesignTool, useDesignTools } from './useDesignTools'
import { useDeleteDesign } from './useDeleteDesign'
import { WarningList } from './WarningList'

const tools: { tool: DesignTool; label: string; hint: string; icon: ReactNode }[] = [
  {
    tool: 'draw',
    label: 'Draw',
    hint: 'Draw around a shape in one line. It closes by itself.',
    icon: <DrawIcon />,
  },
  {
    tool: 'select',
    label: 'Select',
    hint: 'Tap a piece, then drag to move it. The square resizes and the circle turns.',
    icon: <SelectIcon />,
  },
  {
    tool: 'points',
    label: 'Points',
    hint: 'Tap a piece, then drag its points. Tap its edge to add a point.',
    icon: <PointsIcon />,
  },
  {
    tool: 'hole',
    label: 'Hole',
    hint: 'Draw a hole inside a piece.',
    icon: <HoleIcon />,
  },
]

type OpenDialog = { kind: 'options' | 'letters' } | { kind: 'slot'; slot: DesignSlot }

export function DesignEditor({ original }: { original: AppliqueDesign }) {
  const [editor] = useState(() => createDocumentEditor(original, saveDesign))
  const design = useStore(editor, (state) => state.document)
  const { change, beginGesture, endGesture, cancelGesture, saveNow } = editor.getState()
  const navigate = useNavigate()
  const canvasView = useCanvasView()
  const photo = usePhoto(design.trace?.photoId)
  const { askToDelete, deleteDialog } = useDeleteDesign(() => void navigate('/applique'))

  const [chosenSlot, setChosenSlot] = useState<SlotId>(design.slots[0]!.id)
  const [letterStyle, setLetterStyle] = useState(plainLetters)
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const activeSlot = design.slots.find((slot) => slot.id === chosenSlot) ?? design.slots[0]!

  const designTools = useDesignTools({
    design,
    activeSlot: activeSlot.id,
    change,
    beginGesture,
    endGesture,
    cancelGesture,
  })
  const { tool, chooseTool, selected, selectedIds, single, select, chosenNode, stroke } =
    designTools

  const settledPieces = useDeferredValue(design.pieces)
  const warnings = useMemo(() => findWarnings(settledPieces), [settledPieces])
  const colors = new Map(design.slots.map((slot) => [slot.id, slot.color]))

  const chooseSlot = (slotId: SlotId) => {
    setChosenSlot(slotId)
    if (selectedIds.length > 0 && tool !== 'draw') {
      change((current) => changePieces(current, selectedIds, { slotId }))
    }
  }

  const addSlot = () => {
    const slot = nextDesignSlot(design.slots)
    if (!slot) return
    change((current) => ({ ...current, slots: [...current.slots, slot] }))
    setChosenSlot(slot.id)
  }

  const saveSlot = (changed: DesignSlot) => {
    change((current) => ({
      ...current,
      slots: current.slots.map((slot) => (slot.id === changed.id ? changed : slot)),
    }))
    setDialog(null)
  }

  const addAndSelect = (pieces: AppliquePiece[]) => {
    change((current) => addPieces(current, pieces))
    chooseTool('select')
    select(pieces.map((piece) => piece.id))
  }

  const center = { x: design.width / 2, y: design.height / 2 }

  const editNodes = (edit: (nodes: PathNode[], index: number) => PathNode[]) => {
    if (!single || !chosenNode) return
    const nodes = edit(ringNodes(single, chosenNode.ring), chosenNode.index)
    change((current) =>
      changePieces(current, [single.id], replaceRing(single, chosenNode.ring, nodes)),
    )
  }

  const openCopy = async () => {
    const copy = copyAppliqueDesign(design)
    try {
      await saveNow()
      await saveDesign(copy)
      await navigate(`/applique/${copy.id}`)
      showToast(`This is ${copy.name}`)
    } catch {
      showToast('The copy could not be saved on this device')
    }
  }

  const deleteDesign = async () => {
    await saveNow()
    setDialog(null)
    await askToDelete(design)
  }

  const openPrint = async () => {
    await saveNow()
    await navigate(`/applique/${design.id}/print`)
  }

  const node = single && chosenNode && ringNodes(single, chosenNode.ring)[chosenNode.index]

  return (
    <div className="flex h-full flex-col">
      <EditorHeader
        editor={editor}
        backTo="/applique"
        backLabel="Back to appliqué"
        nameLabel="Design name"
        namePlaceholder="Unnamed design"
      >
        <Button onClick={() => setDialog({ kind: 'options' })}>Options</Button>
        <Button tone="confirm" className="!text-lg" onClick={() => void openPrint()}>
          Print
        </Button>
      </EditorHeader>

      <div className="flex min-h-0 flex-1 flex-col landscape:flex-row">
        <div className="min-h-0 min-w-0 flex-1">
          <DesignCanvas
            canvasView={canvasView}
            design={{ width: design.width, height: design.height }}
            label={`${design.name || 'Unnamed design'}, ${design.pieces.length} ${design.pieces.length === 1 ? 'piece' : 'pieces'}`}
            {...designTools.gestures}
          >
            {(scale) => (
              <>
                {photo && design.trace && (
                  <image
                    href={photo.url}
                    x={design.trace.x}
                    y={design.trace.y}
                    width={design.trace.width}
                    height={(design.trace.width * photo.height) / photo.width}
                    opacity={design.trace.opacity}
                    preserveAspectRatio="none"
                  />
                )}
                <InchGrid width={design.width} height={design.height} />
                <g opacity={design.trace ? 0.75 : 1}>
                  <AppliqueShapes pieces={design.pieces} colors={colors} />
                </g>
                {warnings.map(
                  (warning, index) =>
                    warning.kind === 'narrow' && (
                      <circle
                        key={index}
                        cx={warning.at.x}
                        cy={warning.at.y}
                        r={14 / scale}
                        fill="none"
                        stroke="#8F3F3B"
                        strokeWidth={2.5 / scale}
                      />
                    ),
                )}
                {tool === 'select' && selected.length > 0 && (
                  <SelectionBox pieces={selected} scale={scale} />
                )}
                {tool === 'points' && single && (
                  <NodeMarks piece={single} chosen={chosenNode} scale={scale} />
                )}
                {tool === 'hole' && single && (
                  <path
                    d={pathData([single.nodes])}
                    fill="none"
                    stroke="#BE7B77"
                    strokeWidth={3 / scale}
                  />
                )}
                {stroke.length > 1 && (
                  <polyline
                    points={stroke.map(({ x, y }) => `${x},${y}`).join(' ')}
                    fill="none"
                    stroke={tool === 'hole' ? '#493A31' : activeSlot.color}
                    strokeWidth={3 / scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
              </>
            )}
          </DesignCanvas>
        </div>

        <aside className="flex h-[46%] shrink-0 flex-col gap-4 overflow-y-auto border-t border-ink/15 p-3 landscape:h-auto landscape:w-84 landscape:border-t-0 landscape:border-l">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {formatDecimalInches(design.width)} × {formatDecimalInches(design.height)}
              <span className="block text-sm font-normal">Each square is 1"</span>
            </p>
            <div className="flex gap-2">
              <CanvasControls canvasView={canvasView} />
            </div>
          </div>

          <div>
            <div role="group" aria-label="Tools" className="grid grid-cols-4 gap-1.5">
              {tools.map((choice) => (
                <Button
                  key={choice.tool}
                  isSelected={tool === choice.tool}
                  className="flex-col !gap-0 px-1 !text-sm"
                  onClick={() => chooseTool(choice.tool)}
                >
                  {choice.icon}
                  {choice.label}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-sm">
              {tool === 'photo'
                ? 'Drag to move the photo.'
                : tools.find((choice) => choice.tool === tool)!.hint}
            </p>
          </div>

          <div role="group" aria-label="Fabrics" className="flex flex-wrap gap-2">
            {design.slots.map((slot) => (
              <Button
                key={slot.id}
                isSelected={slot.id === activeSlot.id}
                className="px-2"
                onClick={() => chooseSlot(slot.id)}
              >
                <FabricSwatch color={slot.color} />
                {slotName(slot)}
              </Button>
            ))}
            <Button onClick={() => setDialog({ kind: 'slot', slot: activeSlot })}>
              Change color
            </Button>
            {nextDesignSlot(design.slots) && <Button onClick={addSlot}>Add fabric</Button>}
          </div>

          {tool === 'draw' && (
            <section>
              <h2 className="text-2xl">Or add a shape</h2>
              <div role="group" aria-label="Shapes" className="mt-2 grid grid-cols-4 gap-1.5">
                {shapeNames.map((name) => (
                  <Button
                    key={name}
                    className="flex-col !gap-0 px-1 !text-sm capitalize"
                    onClick={() =>
                      addAndSelect([makeShape(name, center, activeSlot.id, newId)])
                    }
                  >
                    <ShapePicture name={name} color={activeSlot.color} />
                    {name}
                  </Button>
                ))}
                <Button
                  className="flex-col !gap-0 px-1 !text-sm"
                  onClick={() => setDialog({ kind: 'letters' })}
                >
                  <span className="font-heading text-2xl leading-8 font-bold">Aa</span>
                  Letters
                </Button>
              </div>
            </section>
          )}

          {tool === 'select' && (
            <>
              <Button
                isSelected={designTools.isChoosingMore}
                onClick={() => designTools.setIsChoosingMore(!designTools.isChoosingMore)}
              >
                Select more than one
              </Button>
              {selected.length > 0 && (
                <PiecePanel design={design} pieces={selected} change={change} onSelect={select} />
              )}
            </>
          )}

          {tool === 'points' && node && (
            <div role="group" aria-label="Point" className="grid grid-cols-3 gap-1.5">
              <Button
                className="px-1"
                isSelected={isCorner(node)}
                onClick={() => editNodes(makeCorner)}
              >
                Corner
              </Button>
              <Button
                className="px-1"
                isSelected={!isCorner(node)}
                onClick={() => editNodes(makeSmooth)}
              >
                Smooth
              </Button>
              <Button
                className="px-1"
                tone="danger"
                disabled={ringNodes(single, chosenNode.ring).length <= 2}
                onClick={() => {
                  editNodes(removeNode)
                  designTools.setChosenNode(null)
                }}
              >
                Remove
              </Button>
            </div>
          )}

          <WarningList warnings={warnings} pieces={design.pieces} onSelect={select} />
          {design.pieces.length > 0 && (
            <LayerList
              design={design}
              selectedIds={selectedIds}
              change={change}
              onSelect={(ids) => {
                if (tool === 'draw') chooseTool('select')
                select(tool === 'points' ? ids.slice(-1) : ids)
              }}
            />
          )}
          <TracePanel
            design={design}
            isMoving={tool === 'photo'}
            onMovingChange={(isMoving) => chooseTool(isMoving ? 'photo' : 'draw')}
            change={change}
          />
        </aside>
      </div>

      {dialog?.kind === 'options' && (
        <Dialog title="Design options" onClose={() => setDialog(null)}>
          <div className="grid grid-cols-2 gap-4">
            <InchesField
              label="Design width"
              value={design.width}
              min={SMALLEST_DESIGN}
              max={LARGEST_DESIGN}
              onChange={(width) =>
                change((current) => resizeDesign(current, width, current.height))
              }
            />
            <InchesField
              label="Design height"
              value={design.height}
              min={SMALLEST_DESIGN}
              max={LARGEST_DESIGN}
              onChange={(height) =>
                change((current) => resizeDesign(current, current.width, height))
              }
            />
          </div>
          <p className="mt-2">This changes the space to draw in. The pieces keep their size.</p>
          <div className="mt-8 flex flex-wrap justify-between gap-3">
            <Button onClick={() => void openCopy()}>Make a copy</Button>
            <Button tone="danger" onClick={() => void deleteDesign()}>
              Delete design
            </Button>
          </div>
        </Dialog>
      )}
      {dialog?.kind === 'letters' && (
        <LettersDialog
          startStyle={letterStyle}
          onAdd={(text, style, height) => {
            setLetterStyle(style)
            addAndSelect(makeLetters(text, style, height, center, activeSlot.id, newId))
            setDialog(null)
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'slot' && (
        <SlotDialog
          slot={{ ...dialog.slot, defaultFabricId: null }}
          fabrics={[]}
          onSave={({ id, label, color }) => saveSlot({ id, label, color })}
          onRemove={
            isSlotInDesign(design, dialog.slot.id) || design.slots.length === 1
              ? null
              : () => {
                  const removedId = dialog.slot.id
                  change((current) => ({
                    ...current,
                    slots: current.slots.filter((slot) => slot.id !== removedId),
                  }))
                  setDialog(null)
                }
          }
          onClose={() => setDialog(null)}
        />
      )}
      {deleteDialog}
    </div>
  )
}

function ShapePicture({ name, color }: { name: (typeof shapeNames)[number]; color: string }) {
  const [piece] = useState(() => makeShape(name, { x: 0, y: 0 }, 'A', () => name))
  const { width, height } = boundsSize(piecesBounds([piece]))
  const size = Math.max(width, height) * 1.1
  return (
    <svg
      viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
      className="size-8"
      aria-hidden="true"
    >
      <AppliqueShapes pieces={[piece]} colors={new Map([['A', color]])} />
    </svg>
  )
}
