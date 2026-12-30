import { useEffect, useRef, useState } from 'react'

// Bản legacy chạy được cả trên điện thoại chưa cập nhật trình duyệt mới nhất
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { cannotOpenMessage, ViewerMessage } from './ViewerMessage'


GlobalWorkerOptions.workerSrc = workerUrl

/** Bộ giải mã ảnh bên trong PDF (file scan). Bản build chép sang /pdfjs, xem vite.config.ts */
const wasmUrl = import.meta.env.DEV ? '/node_modules/pdfjs-dist/wasm/' : '/pdfjs/'

const maxPageWidth = 900

/** Giới hạn số điểm ảnh mỗi trang, để điện thoại yếu không hết bộ nhớ khi phóng to */
const maxCanvasPixels = 16_000_000


/** Các trang PDF xếp dọc. Trang nào sắp cuộn tới mới vẽ, nên file dài vẫn mở nhanh. */
export default function PdfPages({ url, zoom }: { url: string; zoom: number }) {
  const [pages, setPages] = useState<PDFPageProxy[] | null>(null)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    let isCancelled = false
    const loadingTask = getDocument({ url, wasmUrl })

    const load = async () => {
      const pdf: PDFDocumentProxy = await loadingTask.promise
      const loaded = await Promise.all(Array.from({ length: pdf.numPages }, (_, index) => pdf.getPage(index + 1)))

      if (!isCancelled) setPages(loaded)
    }

    load().catch(() => !isCancelled && setHasFailed(true))

    return () => {
      isCancelled = true
      void loadingTask.destroy()
    }
  }, [url])


  if (hasFailed) return <ViewerMessage>{cannotOpenMessage}</ViewerMessage>

  if (!pages) return <ViewerMessage>Đang mở file...</ViewerMessage>

  return (
    <div data-backdrop className="mx-auto flex flex-col gap-3 px-2 pb-6" style={{ width: `${zoom * 100}%`, maxWidth: maxPageWidth * zoom }}>
      {pages.map((page) => (
        <PdfPage key={page.pageNumber} page={page} pageCount={pages.length} />
      ))}
    </div>
  )
}


function PdfPage({ page, pageCount }: { page: PDFPageProxy; pageCount: number }) {
  const frameRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isNear, setIsNear] = useState(false)
  const [width, setWidth] = useState(0)

  const size = page.getViewport({ scale: 1 })


  // Còn cách màn hình một đoạn đã vẽ sẵn; cuộn xa thì bỏ hình đi cho nhẹ máy
  useEffect(() => {
    const frame = frameRef.current!

    const visibility = new IntersectionObserver(([entry]) => setIsNear(entry.isIntersecting), {
      root: frame.closest('.overflow-auto'),
      rootMargin: '100% 0px',
    })
    const resize = new ResizeObserver(() => setWidth(frame.clientWidth))

    visibility.observe(frame)
    resize.observe(frame)

    return () => {
      visibility.disconnect()
      resize.disconnect()
    }
  }, [])


  useEffect(() => {
    const canvas = canvasRef.current

    if (!canvas || width === 0) return

    const fitScale = (width / size.width) * window.devicePixelRatio
    const maxScale = Math.sqrt(maxCanvasPixels / (size.width * size.height))
    const viewport = page.getViewport({ scale: Math.min(fitScale, maxScale) })

    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)

    const renderTask = page.render({ canvas, viewport })

    // Đổi cỡ giữa chừng thì lượt vẽ cũ bị hủy, không phải lỗi
    renderTask.promise.catch(() => undefined)

    return () => renderTask.cancel()
  }, [page, width, isNear, size.width, size.height])


  return (
    <div
      ref={frameRef}
      role="img"
      aria-label={`Trang ${page.pageNumber} / ${pageCount}`}
      className="relative w-full shrink-0 bg-white"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
    >
      {isNear && <canvas ref={canvasRef} className="absolute inset-0 size-full" />}
    </div>
  )
}
