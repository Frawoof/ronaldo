import { useCallback, useState } from 'react'


/** Đo chiều cao của một phần tử, tự cập nhật khi nó đổi cỡ. Đang ẩn thì là 0; bị gỡ khỏi trang thì giữ số đo cuối. */
export function useElementHeight() {
  const [height, setHeight] = useState(0)

  const elementRef = useCallback((element: HTMLElement | null) => {
    if (!element) {
      return
    }

    const observer = new ResizeObserver(() => setHeight(element.offsetHeight))
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return { elementRef, height }
}
