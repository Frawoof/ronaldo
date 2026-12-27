import { useState } from 'react'
import type { SaveTagInput, Tag } from '../types/tag'
import { tagColors } from '../utils/deadlineOptions'


interface TagCreateFormProps {
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
  onCreated: (tag: Tag) => void
  onCancel: () => void
  submitLabel?: string
}


/** Ô nhỏ để tạo tag / môn học mới: tên + màu. */
export function TagCreateForm({ onCreateTag, onCreated, onCancel, submitLabel = 'Tạo tag' }: TagCreateFormProps) {
  const [name, setName] = useState('')
  const [selectedColor, setSelectedColor] = useState(tagColors[0])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const handleCreate = async () => {
    if (!name.trim()) {
      setErrorMessage('Nhập tên trước đã.')
      return
    }

    try {
      onCreated(await onCreateTag({ name: name.trim(), color: selectedColor }))
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }


  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 dark:border-night-700">
      <input
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          // Enter trong ô này tạo tag, không gửi cả form bên ngoài
          if (event.key === 'Enter') {
            event.preventDefault()
            void handleCreate()
          }
        }}
        placeholder="Ví dụ: Toán rời rạc"
        aria-label="Tên tag / môn học"
        maxLength={50}
        autoFocus
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
      />

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Màu tag">
        {tagColors.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={color === selectedColor}
            aria-label={color}
            onClick={() => setSelectedColor(color)}
            className={`size-8 rounded-full ${color === selectedColor ? 'ring-2 ring-offset-2 ring-slate-500 ring-offset-white dark:ring-offset-night-900' : ''}`}
            style={{ backgroundColor: color }}
          />
        ))}
      </div>

      {errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-9 rounded-lg px-3 text-sm text-slate-500">
          Hủy
        </button>

        <button type="button" onClick={() => void handleCreate()} className="h-9 rounded-lg bg-gold px-3 text-sm font-semibold text-night-950">
          {submitLabel}
        </button>
      </div>
    </div>
  )
}
