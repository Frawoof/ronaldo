import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import type { NoteFile } from '../../types/note'
import { viewerKind } from '../../utils/noteFiles'
import { CloseIcon, MinusIcon, PlusIcon } from '../icons'
import { ViewerMessage } from './ViewerMessage'


// Phần đọc PDF / Word / Excel khá nặng: chỉ tải khi mở file đầu tiên
const ExcelSheets = lazy(() => import('./ExcelSheets'))
const PdfPages = lazy(() => import('./PdfPages'))
const WordPages = lazy(() => import('./WordPages'))


interface FileViewerProps {
  file: NoteFile
  url: string
  onClose: () => void
}


const zoomLevels = [0.5, 0.75, 1, 1.25, 1.5, 2, 3]


/** Xem ảnh, PDF, Word, Excel ngay trong app. Bấm ra ngoài, nút × hoặc phím Esc để đóng. */
export function FileViewer({ file, url, onClose }: FileViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(1)

  const kind = viewerKind(file.name)
  const zoomIndex = zoomLevels.indexOf(zoom)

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

        // Vùng tối quanh nội dung được đánh dấu data-backdrop
        if ((event.target as HTMLElement).hasAttribute('data-backdrop')) {
          dialogRef.current?.close()
        }
      }}
      className="dialog-animated m-0 h-dvh max-h-none w-screen max-w-none cursor-default bg-transparent p-0 text-white backdrop:bg-black/95"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-1 p-2 sm:gap-2 sm:p-3">
          <p className="min-w-0 flex-1 truncate pl-1 text-sm">{file.name}</p>

          <BarButton label="Thu nhỏ" disabled={zoomIndex === 0} onClick={() => setZoom(zoomLevels[zoomIndex - 1])}>
            <MinusIcon />
          </BarButton>

          <span className="hidden w-12 text-center text-sm tabular-nums sm:inline">{Math.round(zoom * 100)}%</span>

          <BarButton
            label="Phóng to"
            disabled={zoomIndex === zoomLevels.length - 1}
            onClick={() => setZoom(zoomLevels[zoomIndex + 1])}
          >
            <PlusIcon />
          </BarButton>

          <a href={url} download={file.name} className="rounded-lg bg-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/25 sm:px-4">
            Tải về
          </a>

          <BarButton label="Đóng" onClick={() => dialogRef.current?.close()}>
            <CloseIcon />
          </BarButton>
        </div>

        <div data-backdrop className="relative min-h-0 flex-1 overflow-auto overscroll-contain">
          <Suspense fallback={<ViewerMessage>Đang mở file...</ViewerMessage>}>
            {kind === 'image' && <ZoomableImage url={url} name={file.name} zoom={zoom} />}
            {kind === 'pdf' && <PdfPages url={url} zoom={zoom} />}
            {kind === 'excel' && <ExcelSheets url={url} name={file.name} zoom={zoom} />}
            {kind === 'word' && <WordPages url={url} zoom={zoom} />}
          </Suspense>
        </div>
      </div>
    </dialog>
  )
}


/** Mức 100% = vừa khít màn hình; phóng to thì cuộn để xem từng phần. */
function ZoomableImage({ url, name, zoom }: { url: string; name: string; zoom: number }) {
  return (
    <div data-backdrop className="relative" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%`, margin: zoom < 1 ? 'auto' : undefined }}>
      <img src={url} alt={name} className="pointer-events-none absolute inset-0 size-full object-contain px-3 pb-3" />
    </div>
  )
}


interface BarButtonProps {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}


function BarButton({ label, onClick, disabled = false, children }: BarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/15 disabled:opacity-35"
    >
      {children}
    </button>
  )
}
