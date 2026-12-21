import type { CSSProperties } from 'react'
import type { Tag } from '../types/tag'


interface TagFilterBarProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void
}


/** Hàng lọc theo tag ở đầu danh sách, vuốt ngang được trên điện thoại. */
export function TagFilterBar({ tags, selectedTagId, onSelect }: TagFilterBarProps) {
  if (tags.length === 0) {
    return null
  }

  const baseClass = 'h-9 shrink-0 rounded-full border px-3 text-sm font-medium'
  const idleClass = 'border-slate-300 text-slate-600 dark:border-night-700 dark:text-slate-300'

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-wrap">
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`${baseClass} transition-colors duration-150 ${selectedTagId === null ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold' : `${idleClass} hover:border-gold/60 hover:bg-gold/10 hover:text-gold-dark dark:hover:text-gold`}`}
      >
        Tất cả
      </button>

      {tags.map((tag) => {
        const isSelected = tag.id === selectedTagId

        return (
          <button
            key={tag.id}
            type="button"
            onClick={() => onSelect(isSelected ? null : tag.id)}
            className={`${baseClass} inline-flex items-center gap-1.5 transition-colors duration-150 ${
              isSelected
                ? ''
                : `${idleClass} hover:border-[var(--tag-color)] hover:bg-[color-mix(in_srgb,var(--tag-color)_12%,transparent)] hover:text-[var(--tag-color)]`
            }`}
            style={
              (isSelected
                ? { borderColor: tag.color, backgroundColor: `${tag.color}26`, color: tag.color }
                : { '--tag-color': tag.color }) as CSSProperties
            }
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: tag.color }} />
            {tag.name}
          </button>
        )
      })}
    </div>
  )
}
