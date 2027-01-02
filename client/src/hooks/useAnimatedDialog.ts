import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion } from '../utils/motion'


const closeDurationMs = 170


/**
 * Mở hộp thoại ngay khi component hiện ra, và cho nó mờ dần khi component bị gỡ.
 * React gỡ là mất ngay, nên lúc đó chép lại một bản chỉ để nhìn, cho bản này thu nhỏ rồi xóa đi.
 * Nhờ vậy nơi dùng vẫn đóng hộp thoại như thường: chỉ cần thôi không render nó nữa.
 */
export function useAnimatedDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) return

    if (!dialog.open) dialog.showModal()

    return () => {
      const ghost = prefersReducedMotion() ? null : copyForClosing(dialog)

      // Chế độ dev chạy thử cleanup mà không gỡ hộp thoại: còn trên trang thì bỏ qua
      queueMicrotask(() => {
        if (ghost && !dialog.isConnected) playClosing(ghost)
      })
    }
  }, [])

  return dialogRef
}


function copyForClosing(dialog: HTMLDialogElement): HTMLElement {
  const ghost = dialog.cloneNode(true) as HTMLDialogElement

  // Bản chép không mang theo chữ đang gõ và vị trí cuộn
  const originals = dialog.querySelectorAll<HTMLInputElement>('input, textarea')
  ghost.querySelectorAll<HTMLInputElement>('input, textarea').forEach((input, index) => {
    input.value = originals[index].value
    input.removeAttribute('autofocus')
  })

  const scrolled = dialog.querySelectorAll('.overflow-y-auto')
  const scrollTops = [...scrolled].map((element) => element.scrollTop)

  ghost.open = true
  ghost.inert = true
  ghost.ariaHidden = 'true'
  ghost.dataset.scrollTops = JSON.stringify(scrollTops)
  ghost.classList.add('dialog-closing')

  return ghost
}


function playClosing(ghost: HTMLElement) {
  const backdrop = document.createElement('div')
  backdrop.className = 'dialog-closing-backdrop'
  backdrop.append(ghost)
  document.body.append(backdrop)

  const scrollTops = JSON.parse(ghost.dataset.scrollTops ?? '[]') as number[]
  ghost.querySelectorAll('.overflow-y-auto').forEach((element, index) => {
    element.scrollTop = scrollTops[index] ?? 0
  })

  window.setTimeout(() => backdrop.remove(), closeDurationMs)
}
