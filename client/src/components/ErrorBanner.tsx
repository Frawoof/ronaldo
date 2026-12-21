import { CloseIcon } from './icons'


interface ErrorBannerProps {
  message: string
  onDismiss: () => void
}


export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="mb-4 flex items-center gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
    >
      <span className="flex-1">{message}</span>

      <button type="button" onClick={onDismiss} className="grid size-8 place-items-center rounded-full" aria-label="Đóng">
        <CloseIcon width={16} height={16} />
      </button>
    </div>
  )
}
