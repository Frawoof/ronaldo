import type { CSSProperties } from 'react'
import type { Tag } from '../types/tag'
import { CloseIcon } from './icons'


interface TagFilterChipProps {
  tag: Tag
  isSelected: boolean
  onToggle: () => void
  onDelete: () => void
}


/**
 * Một tag trong hàng lọc: bấm để lọc, bấm lần nữa để bỏ lọc.
 *
 * Rê chuột vào thì chấm màu thu lại, nhường đúng chừng đó chỗ cho nút × xóa tag hiện ra bên phải.
 * Nhờ vậy tag không đổi bề rộng và các tag bên cạnh không bị xô lệch.
 * Màn hình cảm ứng không rê chuột được, nên nút × hiện ở tag đang chọn.
 */
export function TagFilterChip({ tag, isSelected, onToggle, onDelete }: TagFilterChipProps) {
  const selectedStyle = { borderColor: tag.color, backgroundColor: `${tag.color}26`, color: tag.color }

  return (
    <div
      className={`group relative h-9 shrink-0 rounded-full border text-sm font-medium transition-colors duration-200 lg:max-w-full ${
        isSelected
          ? ''
          : 'border-slate-300 text-slate-600 hover:border-[var(--tag-color)] hover:bg-[color-mix(in_srgb,var(--tag-color)_12%,transparent)] hover:text-[var(--tag-color)] dark:border-night-700 dark:text-slate-300'
      }`}
      style={{ '--tag-color': tag.color, ...(isSelected ? selectedStyle : {}) } as CSSProperties}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isSelected}
        title={tag.name}
        className={`flex h-full w-full items-center rounded-full pl-3 pr-2.5 text-left transition-[padding] duration-200 group-hover:pr-6 group-has-focus-visible:pr-6 ${
          isSelected ? 'pointer-coarse:pr-6' : ''
        }`}
      >
        {/* 8px chấm + 6px lề = đúng 14px mà lề phải của nút tăng thêm (từ 10px lên 24px) */}
        <span
          className={`mr-1.5 size-2 shrink-0 rounded-full transition-all duration-200 group-hover:mr-0 group-hover:w-0 group-has-focus-visible:mr-0 group-has-focus-visible:w-0 ${
            isSelected ? 'pointer-coarse:mr-0 pointer-coarse:w-0' : ''
          }`}
          style={{ backgroundColor: tag.color }}
        />

        <span className="truncate">{tag.name}</span>
      </button>

      {/* Vùng bấm (after) rộng hơn hình tròn, cho dễ chạm trên điện thoại; bên phải chỉ tới mép tag, không lấn ra ngoài */}
      <button
        type="button"
        onClick={onDelete}
        aria-label={`Xóa tag ${tag.name}`}
        title="Xóa tag"
        className={`pointer-events-none absolute right-0.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-full opacity-0 transition-all duration-200 after:absolute after:-inset-y-1.5 after:-left-1.5 after:-right-0.5 hover:bg-red-500 hover:text-white group-hover:pointer-events-auto group-hover:opacity-100 group-has-focus-visible:opacity-100 ${
          isSelected ? 'pointer-coarse:pointer-events-auto pointer-coarse:opacity-100' : ''
        }`}
      >
        <CloseIcon width={12} height={12} strokeWidth={2.6} />
      </button>
    </div>
  )
}
