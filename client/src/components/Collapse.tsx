import { useEffect, useState, type ReactNode } from 'react'


/** Khớp với .collapse trong index.css */
const closeDurationMs = 260


/** Mở ra / thu lại mượt theo chiều cao. Thu xong thì gỡ hẳn nội dung khỏi trang. */
export function Collapse({ isOpen, children }: { isOpen: boolean; children: ReactNode }) {
  const [isRendered, setIsRendered] = useState(isOpen)

  if (isOpen && !isRendered) setIsRendered(true)

  useEffect(() => {
    if (isOpen) return

    const timer = window.setTimeout(() => setIsRendered(false), closeDurationMs)

    return () => window.clearTimeout(timer)
  }, [isOpen])

  if (!isRendered) return null

  return (
    <div className={`collapse-panel ${isOpen ? '' : 'collapse-panel-closed'}`} inert={!isOpen}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}
