import { useState } from 'react'
import type { ChecklistItem } from '../types/deadline'
import { CheckIcon, ChevronDownIcon } from './icons'


interface ChecklistViewProps {
  items: ChecklistItem[]
  isReadOnly: boolean
  onToggleItem: (itemId: string) => void

  /** Mở sẵn danh sách (dùng trong hộp thoại chi tiết) */
  defaultExpanded?: boolean
}


/** Thanh tiến độ "2/5 bước" trên thẻ deadline; bấm vào để mở danh sách và tích từng bước. */
export function ChecklistView({ items, isReadOnly, onToggleItem, defaultExpanded = false }: ChecklistViewProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)

  if (items.length === 0) {
    return null
  }

  const doneCount = items.filter((item) => item.isDone).length
  const progressPercent = Math.round((doneCount / items.length) * 100)


  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setIsExpanded((current) => !current)}
        className="flex w-full items-center gap-2 text-sm text-slate-500 dark:text-slate-400"
        aria-expanded={isExpanded}
      >
        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-night-700">
          <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${progressPercent}%` }} />
        </span>

        <span className="shrink-0">
          {doneCount}/{items.length} bước
        </span>

        <ChevronDownIcon width={16} height={16} className={`shrink-0 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>


      {isExpanded && (
        <ul className="mt-2 flex flex-col gap-1">
          {items.map((item) => (
            <li key={item.id}>
              {isReadOnly ? (
                // Chỉ xem (deadline được chia sẻ, thùng rác): không có ô tích, tránh tưởng bấm được
                <span className="flex min-h-9 items-center gap-2 px-1 text-sm">
                  <span
                    className={`w-5 shrink-0 text-center ${item.isDone ? 'text-emerald-500' : 'text-slate-400'}`}
                    aria-label={item.isDone ? 'Đã xong' : 'Chưa xong'}
                  >
                    {item.isDone ? '✓' : '•'}
                  </span>

                  <span className={item.isDone ? 'text-slate-400 line-through' : ''}>{item.title}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onToggleItem(item.id)}
                  className="flex min-h-9 w-full items-center gap-2 rounded-lg px-1 text-left text-sm hover:bg-slate-100 dark:hover:bg-night-800"
                >
                  <span
                    className={`grid size-5 shrink-0 place-items-center rounded border ${
                      item.isDone ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 dark:border-night-700'
                    }`}
                  >
                    {item.isDone && <CheckIcon width={12} height={12} strokeWidth={3} />}
                  </span>

                  <span className={item.isDone ? 'text-slate-400 line-through' : ''}>{item.title}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
