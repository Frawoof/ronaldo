import { useState } from 'react'
import type { SaveTagInput, Tag } from '../types/tag'
import { confirmDeleteTag } from '../utils/confirmDeleteTag'
import { maxTagNameLength } from '../utils/deadlineOptions'
import { TrashIcon } from './icons'


interface TagManagerProps {
  tags: Tag[]
  onUpdateTag: (id: string, input: SaveTagInput) => Promise<Tag>
  onDeleteTag: (id: string) => Promise<void>
}


/** Đổi tên / xóa tag. Tạo tag mới thì làm ngay trong form deadline. */
export function TagManager({ tags, onUpdateTag, onDeleteTag }: TagManagerProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const rename = async (tag: Tag, newName: string) => {
    const trimmed = newName.trim()

    if (!trimmed || trimmed === tag.name) {
      return
    }

    try {
      setErrorMessage(null)
      await onUpdateTag(tag.id, { name: trimmed, color: tag.color })
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }


  const remove = async (tag: Tag) => {
    if (!confirmDeleteTag(tag)) {
      return
    }

    try {
      setErrorMessage(null)
      await onDeleteTag(tag.id)
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }


  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">Tag / môn học</h3>

      {tags.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Chưa có tag nào. Tạo tag ngay trong form thêm deadline.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tags.map((tag) => (
            <li key={tag.id} className="flex items-center gap-2">
              <span className="size-4 shrink-0 rounded-full" style={{ backgroundColor: tag.color }} />

              {/* key đổi theo tên để ô nhập cập nhật khi thiết bị khác đổi tên */}
              <input
                key={tag.name}
                type="text"
                defaultValue={tag.name}
                onBlur={(event) => void rename(tag, event.target.value)}
                maxLength={maxTagNameLength}
                aria-label={`Tên tag ${tag.name}`}
                className="min-w-0 flex-1 text-ellipsis rounded-lg border border-transparent bg-transparent px-2 py-2 hover:border-slate-300 focus:border-gold focus:outline-none dark:hover:border-night-700"
              />

              <button
                type="button"
                onClick={() => void remove(tag)}
                className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950"
                aria-label={`Xóa tag ${tag.name}`}
              >
                <TrashIcon width={18} height={18} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}
    </section>
  )
}
