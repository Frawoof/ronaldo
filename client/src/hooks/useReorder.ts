import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { moveItem } from '../utils/noteFilters'


interface DragState {
  id: string
  fromIndex: number
  toIndex: number

  /** Thẻ đang kéo lệch bao nhiêu px so với chỗ cũ */
  offsetY: number

  /** Chỗ trống mà các thẻ khác phải nhường (chiều cao thẻ đang kéo + khoảng cách) */
  slotHeight: number
}


/** Đo một lần lúc bắt đầu kéo; trong lúc kéo các thẻ chỉ dịch bằng transform nên số đo không đổi */
interface DragMeasure {
  startPageY: number
  clientY: number
  tops: number[]
  heights: number[]
}


/** Kéo sát mép trên / dưới màn hình chừng này px thì trang tự cuộn (chừa thanh trên và menu dưới) */
const autoScrollTopEdge = 100
const autoScrollBottomEdge = 120
const autoScrollSpeed = 9


/**
 * Kéo thả để đổi thứ tự một danh sách dọc, dùng được cả chuột lẫn ngón tay.
 * Thẻ đang kéo đi theo con trỏ, các thẻ khác trượt ra nhường chỗ; thả tay mới đổi thứ tự thật.
 *
 * Cách dùng: gắn `itemProps(id)` vào từng phần tử và `handleProps(id)` vào tay cầm của nó.
 */
export function useReorder(ids: string[], onReorder: (ids: string[]) => void) {
  const [drag, setDrag] = useState<DragState | null>(null)
  const measureRef = useRef<DragMeasure | null>(null)
  const itemElements = useRef(new Map<string, HTMLElement>())
  const handleElements = useRef(new Map<string, HTMLElement>())
  const refocusIdRef = useRef<string | null>(null)


  // Đổi chỗ bằng bàn phím làm phần tử bị dời trong trang và mất focus → trả focus về tay cầm
  useEffect(() => {
    if (refocusIdRef.current) {
      handleElements.current.get(refocusIdRef.current)?.focus()
      refocusIdRef.current = null
    }
  }, [ids])


  // ---------- Kéo bằng chuột / ngón tay ----------

  const updateDrag = (clientY: number) => {
    const measure = measureRef.current

    if (!measure) return

    measure.clientY = clientY

    setDrag((current) => {
      if (!current) return null

      const offsetY = clientY + window.scrollY - measure.startPageY

      return { ...current, offsetY, toIndex: findTargetIndex(measure, current.fromIndex, offsetY) }
    })
  }


  const isDragging = drag !== null

  useEffect(() => {
    if (!isDragging) return

    let frameId = 0

    const scrollNearEdges = () => {
      const clientY = measureRef.current?.clientY ?? 0

      if (clientY < autoScrollTopEdge) {
        window.scrollBy(0, -autoScrollSpeed)
        updateDrag(clientY)
      } else if (clientY > window.innerHeight - autoScrollBottomEdge) {
        window.scrollBy(0, autoScrollSpeed)
        updateDrag(clientY)
      }

      frameId = requestAnimationFrame(scrollNearEdges)
    }

    frameId = requestAnimationFrame(scrollNearEdges)

    return () => cancelAnimationFrame(frameId)
  }, [isDragging])


  const startDrag = (id: string, event: PointerEvent<HTMLElement>) => {
    const rects = ids.map((itemId) => itemElements.current.get(itemId)?.getBoundingClientRect())

    // Chỉ nhận chuột trái / ngón tay đầu tiên
    if (event.button !== 0 || !event.isPrimary || rects.some((rect) => !rect)) return

    event.currentTarget.setPointerCapture(event.pointerId)

    const tops = rects.map((rect) => rect!.top)
    const heights = rects.map((rect) => rect!.height)
    const fromIndex = ids.indexOf(id)
    const gap = ids.length > 1 ? tops[1] - tops[0] - heights[0] : 0

    measureRef.current = { startPageY: event.clientY + window.scrollY, clientY: event.clientY, tops, heights }
    setDrag({ id, fromIndex, toIndex: fromIndex, offsetY: 0, slotHeight: heights[fromIndex] + gap })
  }


  const finishDrag = (clientY: number) => {
    const measure = measureRef.current

    measureRef.current = null
    setDrag(null)

    // Danh sách vừa đổi trong lúc kéo (thiết bị khác thêm / xóa note) thì bỏ lần kéo này
    if (!drag || !measure || ids.length !== measure.tops.length || ids[drag.fromIndex] !== drag.id) return

    const toIndex = findTargetIndex(measure, drag.fromIndex, clientY + window.scrollY - measure.startPageY)

    if (toIndex !== drag.fromIndex) {
      onReorder(moveItem(ids, drag.fromIndex, toIndex))
    }
  }


  const cancelDrag = () => {
    measureRef.current = null
    setDrag(null)
  }


  // ---------- Đổi chỗ bằng phím mũi tên ----------

  const handleKeyDown = (id: string, event: KeyboardEvent) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key]

    if (!step) return

    event.preventDefault()

    // Giữ phím thì chỉ tính một lần, để không gửi dồn dập lên server
    if (event.repeat) return

    const fromIndex = ids.indexOf(id)
    const toIndex = fromIndex + step

    if (toIndex >= 0 && toIndex < ids.length) {
      refocusIdRef.current = id
      onReorder(moveItem(ids, fromIndex, toIndex))
    }
  }


  // ---------- Gắn vào giao diện ----------

  const itemStyle = (id: string): CSSProperties | undefined => {
    if (!drag) return undefined

    if (id === drag.id) {
      return { transform: `translateY(${drag.offsetY}px) scale(1.02)`, position: 'relative', zIndex: 10 }
    }

    const index = ids.indexOf(id)
    const { fromIndex, toIndex, slotHeight } = drag

    const shift =
      index > fromIndex && index <= toIndex ? -slotHeight : index < fromIndex && index >= toIndex ? slotHeight : 0

    return { transform: `translateY(${shift}px)`, transition: 'transform 0.2s cubic-bezier(0.2, 0.8, 0.2, 1)' }
  }


  return {
    draggingId: drag?.id ?? null,

    itemProps: (id: string) => ({
      ref: registerElement(itemElements.current, id),
      style: itemStyle(id),
    }),

    handleProps: (id: string) => ({
      ref: registerElement(handleElements.current, id),
      onPointerDown: (event: PointerEvent<HTMLElement>) => startDrag(id, event),
      onPointerMove: (event: PointerEvent<HTMLElement>) => updateDrag(event.clientY),
      onPointerUp: (event: PointerEvent<HTMLElement>) => finishDrag(event.clientY),
      onPointerCancel: cancelDrag,
      onKeyDown: (event: KeyboardEvent) => handleKeyDown(id, event),
    }),
  }
}


export type ReorderHandleProps = ReturnType<ReturnType<typeof useReorder>['handleProps']>


/** Thẻ đang kéo vượt quá nửa thẻ khác thì chiếm chỗ của thẻ đó. */
function findTargetIndex({ tops, heights }: DragMeasure, fromIndex: number, offsetY: number): number {
  const draggedTop = tops[fromIndex] + offsetY
  const draggedBottom = draggedTop + heights[fromIndex]
  const centerOf = (index: number) => tops[index] + heights[index] / 2

  let toIndex = fromIndex

  while (toIndex < tops.length - 1 && draggedBottom > centerOf(toIndex + 1)) toIndex++
  while (toIndex > 0 && toIndex <= fromIndex && draggedTop < centerOf(toIndex - 1)) toIndex--

  return toIndex
}


function registerElement(elements: Map<string, HTMLElement>, id: string) {
  return (element: HTMLElement | null) => {
    if (element) {
      elements.set(id, element)
    } else {
      elements.delete(id)
    }
  }
}
