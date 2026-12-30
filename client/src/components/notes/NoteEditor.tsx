import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react'
import { useFileDrop } from '../../hooks/useFileDrop'
import type { NoteDraft, NoteFile } from '../../types/note'
import type { SaveTagInput, Tag } from '../../types/tag'
import { TagBadge } from '../TagBadge'
import { TagPicker } from '../TagPicker'
import { NoteFilePicker } from './NoteFilePicker'


interface NoteEditorProps {
  draft: NoteDraft
  onChangeDraft: (draft: NoteDraft) => void

  /** File note đang có trên server */
  savedFiles: NoteFile[]

  /** Lọc file không hợp lệ và thu nhỏ ảnh */
  onPrepareFiles: (files: File[], currentCount: number) => Promise<File[]>

  /** Trả về true nếu lưu được */
  onSave: () => Promise<boolean>
  onCancel: () => void

  tags: Tag[]
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
}


/** Ô soạn note, dùng cho cả thêm mới lẫn sửa ngay tại chỗ của thẻ. */
export function NoteEditor(props: NoteEditorProps) {
  const { draft, onChangeDraft, savedFiles, onPrepareFiles, onSave, onCancel, tags, onCreateTag } = props

  const [isSaving, setIsSaving] = useState(false)
  const [isPickingSubject, setIsPickingSubject] = useState(false)

  // Note chỉ có nội dung thì đặt con trỏ vào nội dung, còn lại vào tiêu đề
  const [focusesContent] = useState(() => !draft.title && draft.content !== '')

  const keptFiles = savedFiles.filter((file) => !draft.removedFileIds.includes(file.id))
  const fileCount = keptFiles.length + draft.newFiles.length

  const isEmpty = !draft.title.trim() && !draft.content.trim() && fileCount === 0
  const currentTag = tags.find((tag) => tag.id === draft.tagId) ?? null


  // Thu nhỏ ảnh mất một lúc, trong lúc đó vẫn gõ được: luôn thêm file vào bản nháp mới nhất
  const latestDraft = useRef<NoteDraft | null>(draft)

  useEffect(() => {
    latestDraft.current = draft

    // Ô soạn đã đóng thì thôi, không mở lại bản nháp
    return () => {
      latestDraft.current = null
    }
  }, [draft])


  const addFiles = async (files: File[]) => {
    if (files.length === 0) return

    const accepted = await onPrepareFiles(files, fileCount)
    const current = latestDraft.current

    if (current) {
      onChangeDraft({ ...current, newFiles: [...current.newFiles, ...accepted] })
    }
  }


  const { isDropTarget, dropProps } = useFileDrop(addFiles)


  // Dán ảnh chụp màn hình (Ctrl + V). Copy từ Word có cả chữ lẫn ảnh thì chỉ dán chữ như thường.
  const pasteFiles = (event: ClipboardEvent) => {
    const files = [...event.clipboardData.files]

    if (files.length > 0 && !event.clipboardData.getData('text/plain')) {
      event.preventDefault()
      void addFiles(files)
    }
  }


  const save = async () => {
    if (isEmpty || isSaving) return

    setIsSaving(true)

    // Lưu được thì ô này đóng lại; lỗi thì ở nguyên để không mất chữ đang gõ
    if (!(await onSave())) {
      setIsSaving(false)
    }
  }


  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void save()
  }


  const saveOnShortcut = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault()
      void save()
    }
  }


  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={saveOnShortcut}
      onPaste={pasteFiles}
      {...dropProps}
      className={`card-enter flex flex-col gap-3 rounded-2xl border border-gold/60 bg-white p-4 shadow-lg shadow-gold/10 dark:bg-night-900 ${
        isDropTarget ? 'ring-2 ring-gold' : ''
      }`}
    >
      <input
        type="text"
        value={draft.title}
        onChange={(event) => onChangeDraft({ ...draft, title: event.target.value })}
        placeholder="Tiêu đề, ví dụ: Cách tính điểm"
        aria-label="Tiêu đề note"
        maxLength={120}
        autoFocus={!focusesContent}
        className="w-full bg-transparent text-lg font-semibold outline-none placeholder:font-normal placeholder:text-slate-400"
      />

      {/* field-sizing: ô tự cao lên theo chữ */}
      <textarea
        value={draft.content}
        onChange={(event) => onChangeDraft({ ...draft, content: event.target.value })}
        placeholder="Nội dung, ví dụ: B × 0.4 + C × 0.6"
        aria-label="Nội dung note"
        rows={4}
        maxLength={8000}
        autoFocus={focusesContent}
        className="field-sizing-content max-h-[60dvh] min-h-28 w-full resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-base leading-relaxed outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
      />


      <NoteFilePicker
        savedFiles={keptFiles}
        newFiles={draft.newFiles}
        onAddFiles={(files) => void addFiles(files)}
        onRemoveSaved={(fileId) => onChangeDraft({ ...draft, removedFileIds: [...draft.removedFileIds, fileId] })}
        onRemoveNew={(index) => onChangeDraft({ ...draft, newFiles: draft.newFiles.filter((_, i) => i !== index) })}
      />


      {isPickingSubject && (
        <TagPicker
          tags={tags}
          selectedTagId={currentTag?.id ?? null}
          onSelect={(tagId) => onChangeDraft({ ...draft, tagId })}
          onCreateTag={onCreateTag}
          emptyLabel="Chung"
        />
      )}


      <div className="flex flex-wrap items-center gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          {currentTag ? <TagBadge tag={currentTag} /> : 'Chung'}

          <button
            type="button"
            onClick={() => setIsPickingSubject((current) => !current)}
            aria-expanded={isPickingSubject}
            className="h-9 shrink-0 rounded-lg px-2 font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            {isPickingSubject ? 'Xong' : 'Đổi môn'}
          </button>
        </span>

        <span className="ml-auto flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl px-4 font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-night-800"
          >
            Hủy
          </button>

          <button
            type="submit"
            disabled={isEmpty || isSaving}
            title="Ctrl + Enter"
            className="h-10 rounded-xl bg-gold px-5 font-semibold text-night-950 transition-all hover:bg-gold-dark hover:shadow-lg hover:shadow-gold/30 disabled:opacity-50"
          >
            {isSaving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </span>
      </div>
    </form>
  )
}
