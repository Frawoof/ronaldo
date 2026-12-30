import { useEffect, useState, type DragEvent } from 'react'


const hasFiles = (event: { dataTransfer: DataTransfer | null }) => Boolean(event.dataTransfer?.types.includes('Files'))


/**
 * Cho kéo file từ máy tính thả vào một phần tử: gắn `dropProps`, dùng `isDropTarget` để làm nổi bật,
 * `isHandlingDrop` để báo là file đang được xử lý / tải lên.
 */
export function useFileDrop(onDropFiles: (files: File[]) => Promise<void>) {
  const [isDropTarget, setIsDropTarget] = useState(false)
  const [isHandlingDrop, setIsHandlingDrop] = useState(false)

  const dropProps = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (!hasFiles(event)) return

      event.preventDefault()
      setIsDropTarget(true)
    },

    onDragLeave: (event: DragEvent<HTMLElement>) => {
      // Đi sang phần tử con thì vẫn đang ở trong
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        setIsDropTarget(false)
      }
    },

    onDrop: (event: DragEvent<HTMLElement>) => {
      if (!hasFiles(event)) return

      event.preventDefault()
      setIsDropTarget(false)
      setIsHandlingDrop(true)
      void onDropFiles([...event.dataTransfer.files]).finally(() => setIsHandlingDrop(false))
    },
  }

  return { isDropTarget, isHandlingDrop, dropProps }
}


/** Thả file trượt ra ngoài note thì không làm gì, thay vì trình duyệt mở file đó và rời khỏi app. */
export function useIgnoreStrayFileDrops() {
  useEffect(() => {
    const ignore = (event: globalThis.DragEvent) => {
      if (hasFiles(event) && !event.defaultPrevented) {
        event.preventDefault()
        event.dataTransfer!.dropEffect = 'none'
      }
    }

    window.addEventListener('dragover', ignore)
    window.addEventListener('drop', ignore)

    return () => {
      window.removeEventListener('dragover', ignore)
      window.removeEventListener('drop', ignore)
    }
  }, [])
}
