import { useEffect, useRef, type ComponentProps } from 'react'
import { CloseIcon } from './icons'
import { NotificationSettings } from './NotificationSettings'
import { SoundSettings } from './SoundSettings'
import { TagManager } from './TagManager'


interface SettingsDialogProps {
  notificationProps: ComponentProps<typeof NotificationSettings>
  tagManagerProps: ComponentProps<typeof TagManager>
  onClose: () => void
}


export function SettingsDialog({ notificationProps, tagManagerProps, onClose }: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-night-800">
          <h2 className="text-lg font-bold">Cài đặt</h2>

          <button
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800"
            aria-label="Đóng"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex flex-col gap-8 overflow-y-auto px-5 py-5">
          <NotificationSettings {...notificationProps} />
          <SoundSettings />
          <TagManager {...tagManagerProps} />
        </div>
      </div>
    </dialog>
  )
}
