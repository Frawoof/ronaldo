import { useEffect } from 'react'


interface UndoToastProps {
  message: string
  onUndo: () => void
  onDismiss: () => void
  durationMs?: number
}


/**
 * Thông báo nhỏ ở đáy màn hình kèm nút "Hoàn tác", tự ẩn sau vài giây.
 */
export function UndoToast({ message, onUndo, onDismiss, durationMs = 6000 }: UndoToastProps) {
  useEffect(() => {
    const timerId = window.setTimeout(onDismiss, durationMs)

    return () => window.clearTimeout(timerId)
  }, [onDismiss, durationMs, message])


  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-xl bg-night-800 px-4 py-3 text-slate-100 shadow-lg lg:bottom-6"
    >
      <span className="flex-1">{message}</span>

      <button type="button" onClick={onUndo} className="h-9 rounded-lg px-3 font-semibold text-gold hover:bg-night-700">
        Hoàn tác
      </button>
    </div>
  )
}
