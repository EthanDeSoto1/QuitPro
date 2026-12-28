import { create } from 'zustand'
import { Button } from './Button'

const VISIBLE_TIME = 7000

type ToastAction = { label: string; run: () => void }
type Toast = { id: number; message: string; action?: ToastAction }
type ToastStore = { toast: Toast | null; show: (toast: Toast | null) => void }

const useToastStore = create<ToastStore>((set) => ({
  toast: null,
  show: (toast) => set({ toast }),
}))

let lastId = 0

function hideToast(id: number) {
  const { toast, show } = useToastStore.getState()
  if (toast?.id === id) show(null)
}

export function showToast(message: string, action?: ToastAction) {
  const id = ++lastId
  useToastStore.getState().show({ id, message, action })
  setTimeout(() => hideToast(id), VISIBLE_TIME)
}

export function ToastArea() {
  const toast = useToastStore((state) => state.toast)
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-3 bottom-24 z-10 flex justify-center lg:bottom-6"
    >
      {toast && (
        <div className="pointer-events-auto flex items-center gap-4 rounded-xl bg-ink py-2 pr-2 pl-5 text-lg text-white shadow-lg">
          <span className="py-1.5">{toast.message}</span>
          {toast.action && (
            <Button
              onClick={() => {
                toast.action?.run()
                hideToast(toast.id)
              }}
            >
              {toast.action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
