import type { ReactNode } from 'react'


interface IconButtonProps {
  label: string
  onClick: () => void
  tone: keyof typeof iconButtonTones
  children: ReactNode
}


// Màu khi rê chuột của từng loại nút: sửa = xanh dương, xóa = đỏ, khôi phục = xanh lá
const iconButtonTones = {
  edit: 'text-slate-400 hover:bg-sky-500/15 hover:text-sky-500',
  danger: 'text-slate-400 hover:bg-red-500/15 hover:text-red-500',
  restore: 'text-slate-400 hover:bg-emerald-500/15 hover:text-emerald-500',
}


/** Nút chỉ có biểu tượng, dùng trên các thẻ. `label` hiện khi rê chuột và cho trình đọc màn hình. */
export function IconButton({ label, onClick, tone, children }: IconButtonProps) {
  const colorClass = iconButtonTones[tone]

  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid size-11 place-items-center rounded-xl transition-all duration-150 hover:scale-110 active:scale-95 ${colorClass}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
