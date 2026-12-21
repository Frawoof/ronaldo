import { useDraggable } from '../hooks/useDraggable'
import { PlusIcon } from './icons'


const buttonSize = 64


/**
 * Nút "+" nổi: bấm để thêm deadline, giữ và kéo để đặt ở chỗ nào tiện tay.
 * Vị trí được nhớ cho lần sau.
 */
export function DraggableAddButton({ onClick }: { onClick: () => void }) {
  const draggable = useDraggable('ronaldo.addButtonPosition', { width: buttonSize, height: buttonSize }, {
    xRatio: 1,
    yRatio: 0.86,
  })


  return (
    <button
      type="button"
      {...draggable.dragHandlers}
      onClick={() => !draggable.wasDragged() && onClick()}
      style={{ ...draggable.style, width: buttonSize, height: buttonSize }}
      className={`fixed z-30 grid place-items-center rounded-full bg-gold text-night-950 shadow-2xl shadow-gold/40 transition-[transform,box-shadow] duration-200 hover:scale-110 hover:shadow-gold/60 active:scale-95 ${
        draggable.isDragging ? 'scale-110 cursor-grabbing' : 'cursor-pointer'
      }`}
      aria-label="Thêm deadline"
      title="Thêm deadline (phím N) · giữ và kéo để di chuyển"
    >
      <PlusIcon width={30} height={30} strokeWidth={2.5} className={`transition-transform duration-300 ${draggable.isDragging ? 'rotate-90' : ''}`} />
    </button>
  )
}
