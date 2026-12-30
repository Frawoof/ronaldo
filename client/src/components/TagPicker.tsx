import { useState } from 'react'
import type { SaveTagInput, Tag } from '../types/tag'
import { PlusIcon } from './icons'
import { TagForm } from './TagForm'


interface TagPickerProps {
  tags: Tag[]
  selectedTagId: string | null
  onSelect: (tagId: string | null) => void
  onCreateTag: (input: SaveTagInput) => Promise<Tag>

  /** Tên của lựa chọn "không gắn tag" */
  emptyLabel?: string
}


/**
 * Chọn tag cho deadline / note. Chưa có tag phù hợp thì tạo luôn tại đây.
 */
export function TagPicker({ tags, selectedTagId, onSelect, onCreateTag, emptyLabel = 'Không có' }: TagPickerProps) {
  const [isCreating, setIsCreating] = useState(false)


  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <TagChip label={emptyLabel} color={null} isSelected={selectedTagId === null} onClick={() => onSelect(null)} />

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
        <TagForm
          onSave={onCreateTag}
          onSaved={(created) => {
            onSelect(created.id)
            setIsCreating(false)
          }}
          onCancel={() => setIsCreating(false)}
        />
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


/** Tên dài thì xuống dòng trong nút chứ không cắt bớt, để phân biệt được các môn có tên gần giống nhau. */
function TagChip({ label, color, isSelected, onClick }: TagChipProps) {
  const selectedStyle = isSelected && color ? { borderColor: color, backgroundColor: `${color}26`, color } : undefined

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSelected}
      className={`inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-[1.125rem] border px-3 py-1.5 text-left text-sm font-medium ${
        isSelected && !color
          ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold'
          : isSelected
            ? ''
            : 'border-slate-300 text-slate-600 dark:border-night-700 dark:text-slate-300'
      }`}
      style={selectedStyle}
    >
      {color && <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="min-w-0 break-words">{label}</span>
    </button>
  )
}
