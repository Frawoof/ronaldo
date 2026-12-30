import type { Tag } from '../types/tag'


interface TagBadgeProps {
  tag: Tag

  /** Tên dài thì xuống dòng cho đọc đủ, thay vì rút gọn thành "..." */
  showsFullName?: boolean
}


/** Nhãn tag nhỏ: chấm màu + tên. Tên dài tự co lại, không đẩy các nút bên cạnh ra ngoài. */
export function TagBadge({ tag, showsFullName = false }: TagBadgeProps) {
  return (
    <span
      title={tag.name}
      className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[0.625rem] px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: `${tag.color}26`, color: tag.color }}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
      <span className={showsFullName ? 'min-w-0 break-words' : 'truncate'}>{tag.name}</span>
    </span>
  )
}
