import { useEffect, useRef } from 'react'
import type { NoteFile } from '../../types/note'
import { CloseIcon } from '../icons'


interface ImageViewerProps {
  file: NoteFile
  url: string
  onClose: () => void
}


/** Xem ảnh đính kèm cỡ lớn. Bấm ra ngoài ảnh, nút × hoặc phím Esc để đóng. */
export function ImageViewer({ file, url, onClose }: ImageViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-label={file.name}
      onClose={(event) => {
        event.stopPropagation()
        onClose()
      }}
      onClick={(event) => {
        // Hộp thoại nằm trong thẻ note: đừng để cú bấm lan ra thành "sửa note"
        event.stopPropagation()

        if (!(event.target as HTMLElement).closest('img, a')) {
          dialogRef.current?.close()
        }
      }}
      className="dialog-animated m-0 h-dvh max-h-none w-screen max-w-none cursor-default bg-transparent p-0 text-white backdrop:bg-black/95"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 p-3">
          <p className="min-w-0 flex-1 truncate text-sm">{file.name}</p>

          <a href={url} download={file.name} className="rounded-lg bg-white/15 px-4 py-2 text-sm font-semibold hover:bg-white/25">
            Tải về
          </a>

          <button type="button" aria-label="Đóng ảnh" className="grid size-10 place-items-center rounded-full hover:bg-white/15">
            <CloseIcon />
          </button>
        </div>

        <div className="relative m-3 mt-0 min-h-0 flex-1">
          <img src={url} alt={file.name} className="absolute inset-0 m-auto max-h-full max-w-full rounded-lg" />
        </div>
      </div>
    </dialog>
  )
}
