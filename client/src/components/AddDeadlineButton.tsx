import { PlusIcon } from './icons'


/**
 * Nút "+" nổi ở góc phải dưới, vừa tầm ngón cái trên điện thoại.
 */
export function AddDeadlineButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-20 right-4 z-30 grid size-14 place-items-center rounded-full bg-gold text-night-950 shadow-lg hover:bg-gold-dark lg:bottom-8 lg:right-8"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Thêm deadline"
      title="Thêm deadline (phím N)"
    >
      <PlusIcon width={28} height={28} strokeWidth={2.5} />
    </button>
  )
}
