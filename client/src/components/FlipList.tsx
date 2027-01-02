import { Component, createRef, type ReactNode } from 'react'
import { prefersReducedMotion } from '../utils/motion'


interface FlipListProps {
  children: ReactNode
  className?: string
}

/** Vị trí các phần tử ngay trước khi React đổi trang */
type Snapshot = Map<string, { element: HTMLElement; rect: DOMRect }>


const moveEasing = 'cubic-bezier(0.2, 0.85, 0.25, 1)'


/**
 * Làm mượt khi danh sách thay đổi: phần tử đổi chỗ thì trượt tới chỗ mới, thêm thì hiện dần, bớt thì mờ đi.
 * Gắn `data-flip-id` (không trùng nhau) cho phần tử cần theo dõi, nằm sâu bao nhiêu cũng được;
 * chuyển từ nhóm này sang nhóm khác vẫn trượt được. Không gắn cho phần tử lồng trong nhau.
 *
 * Phải là class vì chỉ class mới đọc được vị trí ngay trước lúc thay đổi (getSnapshotBeforeUpdate).
 */
export class FlipList extends Component<FlipListProps> {
  private readonly containerRef = createRef<HTMLDivElement>()


  componentDidMount() {
    if (prefersReducedMotion()) return

    // Lúc mới mở: hiện lần lượt từng phần tử
    Array.from(this.findElements().values()).forEach((element, index) => animateIn(element, Math.min(index * 45, 360)))
  }


  getSnapshotBeforeUpdate(): Snapshot {
    return new Map([...this.findElements()].map(([id, element]) => [id, { element, rect: element.getBoundingClientRect() }]))
  }


  componentDidUpdate(_props: FlipListProps, _state: unknown, before: Snapshot) {
    if (prefersReducedMotion()) return

    const after = this.findElements()

    for (const [id, element] of after) {
      const previous = before.get(id)

      if (!previous) {
        animateIn(element, 0)
        continue
      }

      const rect = element.getBoundingClientRect()
      const deltaX = previous.rect.left - rect.left
      const deltaY = previous.rect.top - rect.top

      if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
        element.animate([{ transform: `translate(${deltaX}px, ${deltaY}px)` }, { transform: 'none' }], {
          duration: 380,
          easing: moveEasing,
        })
      }
    }

    for (const [id, { element, rect }] of before) {
      if (!after.has(id) && rect.height > 0) this.animateOut(element, rect)
    }
  }


  private findElements(): Map<string, HTMLElement> {
    const elements = this.containerRef.current?.querySelectorAll<HTMLElement>('[data-flip-id]') ?? []

    return new Map(Array.from(elements, (element) => [element.dataset.flipId!, element]))
  }


  /** Phần tử đã bị gỡ: đặt bản chép đúng chỗ cũ cho mờ đi, không chiếm chỗ trong danh sách. */
  private animateOut(element: HTMLElement, rect: DOMRect) {
    const container = this.containerRef.current!
    const containerRect = container.getBoundingClientRect()
    const ghost = document.createElement('div')

    ghost.append(element.cloneNode(true))
    ghost.querySelectorAll('[data-flip-id]').forEach((item) => item.removeAttribute('data-flip-id'))
    ghost.inert = true
    ghost.ariaHidden = 'true'

    Object.assign(ghost.style, {
      position: 'absolute',
      top: `${rect.top - containerRect.top}px`,
      left: `${rect.left - containerRect.left}px`,
      width: `${rect.width}px`,
      listStyle: 'none',
      pointerEvents: 'none',
    })

    container.append(ghost)
    ghost
      .animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(0.95)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })
      .finished.finally(() => ghost.remove())
  }


  render() {
    return (
      <div ref={this.containerRef} className={`relative ${this.props.className ?? ''}`}>
        {this.props.children}
      </div>
    )
  }
}


function animateIn(element: HTMLElement, delay: number) {
  element.animate([{ opacity: 0, transform: 'translateY(12px) scale(0.98)' }, { opacity: 1, transform: 'none' }], {
    duration: 360,
    delay,
    easing: moveEasing,
    fill: 'backwards',
  })
}
