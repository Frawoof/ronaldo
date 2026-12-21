import { useState } from 'react'
import type { SaveTagInput, Tag } from '../types/tag'
import { tagColors } from '../utils/deadlineOptions'
import { PlusIcon } from './icons'


interface TagPickerProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
}


/**
 * Chọn tag cho deadline. Chưa có tag phù hợp thì tạo luôn tại đây.
 */
export function TagPicker({ tags, selectedTagId, onSelect, onCreateTag }: TagPickerProps) {
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(tagColors[0])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const handleCreate = async () => {
    if (!newName.trim()) {
      setErrorMessage('Nhập tên tag.')
      return
    }

    try {
      const created = await onCreateTag({ name: newName.trim(), color: newColor })

      onSelect(created.id)
      setIsCreating(false)
      setNewName('')
      setErrorMessage(null)
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }


  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <TagChip label="Không có" color={null} isSelected={selectedTagId === null} onClick={() => onSelect(null)} />

        {tags.map((tag) => (
          <TagChip
            key={tag.id}
            label={tag.name}
            color={tag.color}
            isSelected={tag.id === selectedTagId}
            onClick={() => onSelect(tag.id)}
          />
        ))}

        {!isCreating && (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-slate-400 px-3 text-sm text-slate-500 dark:border-night-700 dark:text-slate-400"
          >
            <PlusIcon width={16} height={16} />
            Tag mới
          </button>
        )}
      </div>


      {isCreating && (
        <div className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 dark:border-night-700">
          <input
            type="text"
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => {
              // Enter trong ô này tạo tag, không gửi cả form deadline
              if (event.key === 'Enter') {
                event.preventDefault()
                void handleCreate()
              }
            }}
            placeholder="Ví dụ: Toán rời rạc"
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
                aria-checked={color === newColor}
                aria-label={color}
                onClick={() => setNewColor(color)}
                className={`size-8 rounded-full ${color === newColor ? 'ring-2 ring-offset-2 ring-slate-500 ring-offset-white dark:ring-offset-night-900' : ''}`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>

          {errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsCreating(false)} className="h-9 rounded-lg px-3 text-sm text-slate-500">
              Hủy
            </button>

            <button type="button" onClick={() => void handleCreate()} className="h-9 rounded-lg bg-gold px-3 text-sm font-semibold text-night-950">
              Tạo tag
            </button>
          </div>
        </div>
      )}
    </div>
  )
}


interface TagChipProps {
  label: string
  color: string | null
  isSelected: boolean
  onClick: () => void
}


function TagChip({ label, color, isSelected, onClick }: TagChipProps) {
  const selectedStyle = isSelected && color ? { borderColor: color, backgroundColor: `${color}26`, color } : undefined

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${
        isSelected && !color
          ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold'
          : isSelected
            ? ''
            : 'border-slate-300 text-slate-600 dark:border-night-700 dark:text-slate-300'
      }`}
      style={selectedStyle}
    >
      {color && <span className="size-2 rounded-full" style={{ backgroundColor: color }} />}
      {label}
    </button>
  )
}
