import type { CSSProperties, Ref } from 'react'
import type { Tag } from '../types/tag'
import { CloseIcon } from './icons'


interface TagPanelProps {
  ref: Ref<HTMLElement>
  tags: Tag[]
  selectedTagId: string | null

  /** Số việc của từng tag trong mục đang xem; khóa null = tất cả */
  counts: Map<string | null, number>

  onSelect: (tagId: string | null) => void

  /** Xóa tag (trang tự hỏi xác nhận) */
  onDelete: (tagId: string) => void
}


const goldColor = '#e8b931'


/**
 * Khung "Môn học" bên phải danh sách, chỉ có trên màn hình rộng (từ 1280px).
 * Màn hình hẹp hơn thì dùng hàng tag phía trên danh sách (TagFilterBar).
 * Vị trí khớp với `utils/layout.ts`.
 */
export function TagPanel({ ref, tags, selectedTagId, counts, onSelect, onDelete }: TagPanelProps) {
  return (
    <aside
      ref={ref}
      aria-labelledby="tag-panel-title"
      className="card-enter fixed left-[calc(50%+24rem)] right-6 top-22 z-10 hidden max-h-[calc(70dvh-8.25rem)] max-w-88 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-sm xl:block dark:border-night-800 dark:bg-night-900"
    >
      <h2 id="tag-panel-title" className="px-3 pb-1.5 pt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
        Môn học
      </h2>

      <ul className="flex flex-col gap-0.5">
        <TagRow
          name="Tất cả"
          color={goldColor}
          count={counts.get(null) ?? 0}
          isSelected={selectedTagId === null}
          onSelect={() => onSelect(null)}
        />

        {tags.map((tag) => (
          <TagRow
            key={tag.id}
            name={tag.name}
            color={tag.color}
            count={counts.get(tag.id) ?? 0}
            isSelected={tag.id === selectedTagId}
            onSelect={() => onSelect(tag.id === selectedTagId ? null : tag.id)}
            onDelete={() => onDelete(tag.id)}
          />
        ))}
      </ul>
    </aside>
  )
}


interface TagRowProps {
  name: string
  color: string
  count: number
  isSelected: boolean
  onSelect: () => void

  /** Bỏ trống = không xóa được (dòng "Tất cả") */
  onDelete?: () => void
}


/** Một dòng trong khung: tên dài thì xuống dòng cho đọc đủ. Rê chuột thì số đếm nhường chỗ cho nút × xóa. */
function TagRow({ name, color, count, isSelected, onSelect, onDelete }: TagRowProps) {
  const hidesOnHover = onDelete ? 'group-hover:opacity-0 group-has-focus-visible:opacity-0' : ''

  return (
    <li className="group relative" style={{ '--tag-color': color } as CSSProperties}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={isSelected}
        title={`${count} việc`}
        className={`flex min-h-10 w-full items-center gap-2.5 rounded-xl py-2 pl-3 pr-2 text-left text-sm font-medium transition-colors duration-200 ${
          isSelected
            ? 'bg-[color-mix(in_srgb,var(--tag-color)_16%,transparent)]'
            : 'text-slate-600 hover:bg-[color-mix(in_srgb,var(--tag-color)_9%,transparent)] dark:text-slate-300'
        }`}
      >
        <span className="size-2.5 shrink-0 rounded-full bg-[var(--tag-color)]" />
        <span className="min-w-0 flex-1 break-words">{name}</span>

        <span
          aria-hidden="true"
          className={`min-w-6 shrink-0 text-center text-xs tabular-nums text-slate-500 transition-opacity duration-200 dark:text-slate-400 ${hidesOnHover}`}
        >
          {count > 0 && count}
        </span>
      </button>

      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Xóa tag ${name}`}
          title="Xóa tag"
          className="pointer-events-none absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-slate-500 opacity-0 transition-all duration-200 hover:bg-red-500 hover:text-white group-hover:pointer-events-auto group-hover:opacity-100 group-has-focus-visible:opacity-100 dark:text-slate-400"
        >
          <CloseIcon width={13} height={13} strokeWidth={2.6} />
        </button>
      )}
    </li>
  )
}
