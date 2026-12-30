import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'


interface Position {
  /** Tỉ lệ 0–1 theo chiều ngang / dọc của phần màn hình còn trống, để xoay màn hình vẫn đúng chỗ */
  xRatio: number
  yRatio: number
}

/** Kéo quá số px này mới tính là kéo; ít hơn thì coi là bấm */
const dragThreshold = 6

const edgeMargin = 12


/**
 * Cho một phần tử kéo thả tự do trên màn hình, nhớ vị trí trong localStorage.
 *
 * Cách dùng: gắn `style` và `dragHandlers` vào phần tử, gọi `wasDragged()` trong onClick
 * để bỏ qua cú bấm ngay sau khi vừa kéo xong.
 */
export function useDraggable(storageKey: string, size: { width: number; height: number }, defaultPosition: Position) {
  // null = chưa kéo bao giờ: đi theo vị trí mặc định, kể cả khi vị trí đó thay đổi
  const [draggedPosition, setDraggedPosition] = useState<Position | null>(() => readSavedPosition(storageKey))
  const [isDragging, setIsDragging] = useState(false)
  const [viewport, setViewport] = useState(readViewport)

  const dragStart = useRef<{ pointerX: number; pointerY: number; left: number; top: number } | null>(null)
  const movedRef = useRef(false)


  // Xoay màn hình / đổi cỡ cửa sổ: tính lại vị trí
  useEffect(() => {
    const updateViewport = () => setViewport(readViewport())

    window.addEventListener('resize', updateViewport)

    return () => window.removeEventListener('resize', updateViewport)
  }, [])


  const position = draggedPosition ?? defaultPosition

  const freeWidth = Math.max(viewport.width - size.width - edgeMargin * 2, 0)
  const freeHeight = Math.max(viewport.height - size.height - edgeMargin * 2, 0)

  const left = edgeMargin + position.xRatio * freeWidth
  const top = edgeMargin + position.yRatio * freeHeight


  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      // Bắt đầu từ nút nhỏ bên trong (tắt tiếng, đóng...) thì không kéo
      if ((event.target as HTMLElement).closest('[data-no-drag]')) {
        return
      }

      dragStart.current = { pointerX: event.clientX, pointerY: event.clientY, left, top }
      movedRef.current = false
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    [left, top],
  )


  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const start = dragStart.current

      if (!start) return

      const deltaX = event.clientX - start.pointerX
      const deltaY = event.clientY - start.pointerY

      if (!movedRef.current && Math.hypot(deltaX, deltaY) < dragThreshold) {
        return
      }

      movedRef.current = true
      setIsDragging(true)

      setDraggedPosition({
        xRatio: clamp01(freeWidth === 0 ? 0 : (start.left + deltaX - edgeMargin) / freeWidth),
        yRatio: clamp01(freeHeight === 0 ? 0 : (start.top + deltaY - edgeMargin) / freeHeight),
      })
    },
    [freeWidth, freeHeight],
  )


  const onPointerUp = useCallback(() => {
    if (dragStart.current && movedRef.current) {
      setDraggedPosition((current) => {
        localStorage.setItem(storageKey, JSON.stringify(current))
        return current
      })
    }

    dragStart.current = null
    setIsDragging(false)
  }, [storageKey])


  return {
    isDragging,
    style: { left, top, touchAction: 'none' as const },
    dragHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp },

    /** true nếu cú thả vừa rồi là kéo, không phải bấm */
    wasDragged: () => movedRef.current,
  }
}


function readViewport() {
  return { width: window.innerWidth, height: window.innerHeight }
}


function readSavedPosition(storageKey: string): Position | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Position | null

    return saved && Number.isFinite(saved.xRatio) && Number.isFinite(saved.yRatio)
      ? { xRatio: clamp01(saved.xRatio), yRatio: clamp01(saved.yRatio) }
      : null
  } catch {
    return null
  }
}


function clamp01(value: number): number {
  return Math.min(Math.max(value, 0), 1)
}
