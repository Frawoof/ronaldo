import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Tag } from '../types/tag'
import { CloseIcon } from './icons'


interface TagFilterBarProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void

  /** Xóa tag (trang tự hỏi xác nhận) */
  onDelete: (tagId: string) => void
}


/**
 * Hàng lọc theo tag ở đầu danh sách, vuốt ngang được trên điện thoại.
 * Máy tính thì xuống dòng, tên dài hơn cả hàng mới bị rút gọn (rê chuột để xem đủ).
 * Nút × xóa tag hiện khi rê chuột vào tag, hoặc khi tag đang được chọn (điện thoại không có rê chuột).
 */
export function TagFilterBar({ tags, selectedTagId, onSelect, onDelete }: TagFilterBarProps) {
  const { scrollRef, hasMoreOnRight } = useHiddenOnRight(tags.length)

  if (tags.length === 0) {
    return null
  }

  const baseClass = 'h-9 shrink-0 rounded-full border text-sm font-medium'
  const idleClass = 'border-slate-300 text-slate-600 dark:border-night-700 dark:text-slate-300'

  return (
    // Còn tag bị khuất bên phải thì làm mờ mép phải, để biết là vuốt ngang được
    <div
      ref={scrollRef}
      className={`flex gap-2 overflow-x-auto pb-1 lg:flex-wrap ${hasMoreOnRight ? 'fade-right' : ''}`}
    >
      <button
        type="button"
        onClick={() => onSelect(null)}
        className={`${baseClass} px-3 transition-colors duration-200 ${selectedTagId === null ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold' : `${idleClass} hover:border-gold/60 hover:bg-gold/10 hover:text-gold-dark dark:hover:text-gold`}`}
      >
        Tất cả
      </button>

      {tags.map((tag) => {
        const isSelected = tag.id === selectedTagId

        return (
          <div
            key={tag.id}
            className={`group ${baseClass} inline-flex items-center transition-all duration-200 lg:max-w-full ${
              isSelected
                ? ''
                : `${idleClass} hover:border-[var(--tag-color)] hover:bg-[color-mix(in_srgb,var(--tag-color)_12%,transparent)] hover:text-[var(--tag-color)]`
            }`}
            style={
              (isSelected
                ? { '--tag-color': tag.color, borderColor: tag.color, backgroundColor: `${tag.color}26`, color: tag.color }
                : { '--tag-color': tag.color }) as unknown as CSSProperties
            }
          >
            <button
              type="button"
              onClick={() => onSelect(isSelected ? null : tag.id)}
              aria-pressed={isSelected}
              title={tag.name}
              className="inline-flex h-full min-w-0 items-center gap-1.5 rounded-full pl-3 pr-1"
            >
              <span className="size-2 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-125" style={{ backgroundColor: tag.color }} />
              <span className="truncate">{tag.name}</span>
            </button>

            {/* Nút xóa: thu gọn khi ẩn để chip không bị thừa khoảng trống */}
            <button
              type="button"
              onClick={() => onDelete(tag.id)}
              aria-label={`Xóa tag ${tag.name}`}
              title="Xóa tag"
              className={`mr-1 grid h-6 shrink-0 place-items-center overflow-hidden rounded-full transition-all duration-200 hover:bg-red-500 hover:text-white focus-visible:w-6 focus-visible:opacity-100 ${
                isSelected ? 'w-6 opacity-100' : 'w-0 opacity-0 group-hover:w-6 group-hover:opacity-100'
              }`}
            >
              <CloseIcon width={13} height={13} strokeWidth={2.6} />
            </button>

            {!isSelected && <span className="w-2 shrink-0 transition-all duration-200 group-hover:w-0" />}
          </div>
        )
      })}
    </div>
  )
}


/** Theo dõi hàng tag còn phần bị khuất bên phải hay không (khi cuộn, đổi cỡ, thêm/bớt tag). */
function useHiddenOnRight(itemCount: number) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [hasMoreOnRight, setHasMoreOnRight] = useState(false)

  useEffect(() => {
    const element = scrollRef.current

    if (!element) {
      return
    }

    const update = () => {
      setHasMoreOnRight(element.scrollLeft + element.clientWidth < element.scrollWidth - 1)
    }

    update()
    element.addEventListener('scroll', update, { passive: true })

    const resizeObserver = new ResizeObserver(update)
    resizeObserver.observe(element)

    return () => {
      element.removeEventListener('scroll', update)
      resizeObserver.disconnect()
    }
  }, [itemCount])

  return { scrollRef, hasMoreOnRight }
}
