import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Tag } from '../types/tag'
import { chooseTagLayout, type TagLayout } from '../utils/tagLayout'
import { TagFilterChip } from './TagFilterChip'


interface TagFilterBarProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void

  /** Xóa tag (trang tự hỏi xác nhận) */
  onDelete: (tagId: string) => void

  /** Nằm ở góc phải của hàng đầu (ô sắp xếp) */
  children?: ReactNode
}


/** Khung bao các tag. Trên điện thoại là `contents`: coi như không có khung, các tag nằm thẳng trong hàng vuốt ngang. */
const tagGroupClasses: Record<TagLayout, string> = {
  inline: 'contents',
  wrapped: 'contents lg:flex lg:w-full lg:flex-wrap lg:gap-2',
  columns: 'contents lg:grid lg:w-full lg:grid-cols-2 lg:gap-2',
}


/**
 * Phần lọc theo tag ở đầu danh sách, đi cùng ô sắp xếp.
 * Điện thoại: một hàng vuốt ngang. Máy tính: xem các cách xếp ở `tagLayout.ts`.
 * Màn hình rộng (từ 1280px): các tag nằm ở khung bên phải (TagPanel), ở đây chỉ còn tên môn đang xem và ô sắp xếp.
 */
export function TagFilterBar({ tags, selectedTagId, onSelect, onDelete, children }: TagFilterBarProps) {
  const { scrollRef, hasMoreOnRight } = useHiddenOnRight(tags.length)

  if (tags.length === 0) {
    return children ? <div className="mb-4 flex justify-end">{children}</div> : null
  }

  const layout = chooseTagLayout(tags)

  // Không vừa một hàng: "Tất cả" và ô sắp xếp ở hàng đầu, các tag xuống dưới và dùng hết chiều ngang
  const isInline = layout === 'inline'

  const allButtonColor =
    selectedTagId === null
      ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold'
      : 'border-slate-300 text-slate-600 hover:border-gold/60 hover:bg-gold/10 hover:text-gold-dark dark:border-night-700 dark:text-slate-300 dark:hover:text-gold'

  return (
    <div className="relative mb-4 flex items-start gap-2 sm:gap-3 xl:items-center">
      <p className="hidden min-w-0 truncate font-semibold text-slate-600 xl:block dark:text-slate-300">
        {tags.find((tag) => tag.id === selectedTagId)?.name ?? 'Tất cả môn'}
      </p>

      {/* Còn tag bị khuất bên phải thì làm mờ mép phải, để biết là vuốt ngang được */}
      <div
        ref={scrollRef}
        className={`flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1 xl:hidden ${
          isInline ? 'lg:flex-wrap' : 'lg:flex-col lg:items-start lg:overflow-visible'
        } ${hasMoreOnRight ? 'max-lg:fade-right' : ''}`}
      >
        <button
          type="button"
          onClick={() => onSelect(null)}
          className={`h-9 shrink-0 rounded-full border px-3 text-sm font-medium transition-colors duration-200 ${allButtonColor}`}
        >
          Tất cả
        </button>

        <div className={tagGroupClasses[layout]}>
          {tags.map((tag) => (
            <TagFilterChip
              key={tag.id}
              tag={tag}
              isSelected={tag.id === selectedTagId}
              onToggle={() => onSelect(tag.id === selectedTagId ? null : tag.id)}
              onDelete={() => onDelete(tag.id)}
            />
          ))}
        </div>
      </div>

      {children && <div className={`ml-auto ${isInline ? '' : 'lg:absolute lg:right-0 lg:top-0 xl:static'}`}>{children}</div>}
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
