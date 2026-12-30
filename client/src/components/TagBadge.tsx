import type { Tag } from '../types/tag'


/** Nhãn tag nhỏ: chấm màu + tên. Tên dài tự co lại, không đẩy các nút bên cạnh ra ngoài. */
export function TagBadge({ tag }: { tag: Tag }) {
  return (
    <span
      className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium"
      style={{ backgroundColor: `${tag.color}26`, color: tag.color }}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />
      <span className="truncate">{tag.name}</span>
    </span>
  )
}
