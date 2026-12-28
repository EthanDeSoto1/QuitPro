import { type ReactNode, useEffect, useId, useRef } from 'react'
import { Button } from './Button'

type DialogProps = { title: string; onClose: () => void; children: ReactNode }

export function Dialog({ title, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const isBackdropPressed = useRef(false)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current!
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onPointerDown={(event) => {
        isBackdropPressed.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (isBackdropPressed.current && event.target === event.currentTarget) onClose()
      }}
      className="m-auto max-h-[90dvh] w-[min(44rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl bg-linen p-0 text-ink shadow-xl backdrop:bg-ink/50"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-ink/15 px-5 py-3">
          <h2 id={titleId} className="text-3xl">
            {title}
          </h2>
          <Button onClick={onClose}>Close</Button>
        </header>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </dialog>
  )
}
