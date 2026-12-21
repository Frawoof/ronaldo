import { useState } from 'react'
import { CloseIcon, PlusIcon } from './icons'


export interface ChecklistDraftItem {
  /** null = bước mới chưa lưu */
  id: string | null

  /** Khóa tạm cho React, vì bước mới chưa có id */
  key: string

  title: string
  isDone: boolean
}


interface ChecklistEditorProps {
  items: ChecklistDraftItem[]
  onChange: (items: ChecklistDraftItem[]) => void
}


const maxItems = 30


/** Soạn danh sách bước nhỏ trong form deadline. */
export function ChecklistEditor({ items, onChange }: ChecklistEditorProps) {
  const [newTitle, setNewTitle] = useState('')


  const addItem = () => {
    const title = newTitle.trim()

    if (!title || items.length >= maxItems) {
      return
    }

    onChange([...items, { id: null, key: crypto.randomUUID(), title, isDone: false }])
    setNewTitle('')
  }


  const removeItem = (key: string) => onChange(items.filter((item) => item.key !== key))

  const renameItem = (key: string, title: string) =>
    onChange(items.map((item) => (item.key === key ? { ...item, title } : item)))


  return (
    <div className="flex flex-col gap-2">
      {items.map((item, index) => (
        <div key={item.key} className="flex items-center gap-2">
          <span className="w-5 shrink-0 text-right text-sm text-slate-400">{index + 1}.</span>

          <input
            type="text"
            value={item.title}
            onChange={(event) => renameItem(item.key, event.target.value)}
            maxLength={200}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
          />

          <button
            type="button"
            onClick={() => removeItem(item.key)}
            className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800"
            aria-label={`Xóa bước ${index + 1}`}
          >
            <CloseIcon width={16} height={16} />
          </button>
        </div>
      ))}


      {items.length < maxItems && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
            onKeyDown={(event) => {
              // Enter thêm bước, không gửi cả form
              if (event.key === 'Enter') {
                event.preventDefault()
                addItem()
              }
            }}
            placeholder="Thêm bước, ví dụ: Viết phần mở đầu"
            maxLength={200}
            className="min-w-0 flex-1 rounded-lg border border-dashed border-slate-300 bg-transparent px-3 py-2 text-base outline-none focus:border-gold dark:border-night-700"
          />

          <button
            type="button"
            onClick={addItem}
            className="grid size-10 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-night-800 dark:text-slate-300"
            aria-label="Thêm bước"
          >
            <PlusIcon width={18} height={18} />
          </button>
        </div>
      )}
    </div>
  )
}
