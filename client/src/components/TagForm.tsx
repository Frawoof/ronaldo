import { useState } from 'react'
import type { SaveTagInput, Tag } from '../types/tag'
import { maxTagNameLength, tagColors } from '../utils/deadlineOptions'


interface TagFormProps {
  /** Tag đang sửa; bỏ trống = tạo tag mới */
  initialValue?: SaveTagInput

  onSave: (input: SaveTagInput) => Promise<Tag>
  onSaved: (tag: Tag) => void
  onCancel: () => void
  submitLabel?: string
}


/** Ô nhỏ để tạo hoặc sửa tag / môn học: tên + màu. */
export function TagForm({ initialValue, onSave, onSaved, onCancel, submitLabel = 'Tạo tag' }: TagFormProps) {
  const [name, setName] = useState(initialValue?.name ?? '')
  const [selectedColor, setSelectedColor] = useState(initialValue?.color ?? tagColors[0])
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const handleSave = async () => {
    if (isSaving) return

    if (!name.trim()) {
      setErrorMessage('Nhập tên trước đã.')
      return
    }

    setIsSaving(true)

    try {
      onSaved(await onSave({ name: name.trim(), color: selectedColor }))
    } catch (error) {
      setErrorMessage((error as Error).message)
      setIsSaving(false)
    }
  }


  return (
    <div className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 dark:border-night-700">
      <input
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          // Enter trong ô này lưu tag, không gửi cả form bên ngoài
          if (event.key === 'Enter') {
            event.preventDefault()
            void handleSave()
          }
        }}
        placeholder="Ví dụ: Toán rời rạc"
        aria-label="Tên tag / môn học"
        maxLength={maxTagNameLength}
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

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="h-9 rounded-lg bg-gold px-3 text-sm font-semibold text-night-950 disabled:opacity-50"
        >
          {isSaving ? 'Đang lưu...' : submitLabel}
        </button>
      </div>
    </div>
  )
}
