import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import type { SubjectNote } from '../../types/note'
import type { SaveTagInput, Tag } from '../../types/tag'
import { sortNotes, type Subject } from '../../utils/noteFilters'
import { IconButton } from '../IconButton'
import { PencilIcon, TrashIcon } from '../icons'
import { TagForm } from '../TagForm'
import { NotePreview } from './NotePreview'


interface SubjectCardProps {
  subject: Subject

  /** Thứ tự trong danh sách, để các thẻ hiện ra lần lượt */
  index: number

  onOpen: () => void
  onUpdateTag: (id: string, input: SaveTagInput) => Promise<Tag>
  onDeleteTag: (id: string) => Promise<void>

  /** Trả về null nếu note không đang được sửa */
  renderNoteEditor: (note: SubjectNote) => ReactNode | null
  onEditNote: (note: SubjectNote) => void
  onDeleteNote: (note: SubjectNote) => Promise<boolean>
  onAttachFiles: (note: SubjectNote, files: File[]) => Promise<void>
}


const generalColor = '#64748b'

/** Số note hiện sẵn trên mỗi thẻ môn học */
const previewCount = 3


/** Thẻ của một môn: tên môn, vài note đầu, và nút sửa / xóa cho cả môn lẫn từng note. */
export function SubjectCard(props: SubjectCardProps) {
  const { subject, index, onOpen } = props
  const { tag } = subject

  const [isEditingTag, setIsEditingTag] = useState(false)

  const color = tag?.color ?? generalColor

  const previews = sortNotes(subject.notes, 'recent')
    .slice(0, previewCount)
    .map((note) => ({ note, editor: props.renderNoteEditor(note) }))

  const hiddenNoteCount = subject.notes.length - previews.length

  // Đang sửa thì bấm vào nền thẻ không mở môn, tránh bấm trượt ra ngoài ô đang gõ
  const isEditing = isEditingTag || previews.some((preview) => preview.editor !== null)


  // Bấm chỗ nào trên thẻ cũng mở môn, trừ nút, link và lúc đang bôi đen chữ để copy
  const openUnlessInteractive = (event: MouseEvent<HTMLElement>) => {
    const isSelectingText = Boolean(window.getSelection()?.toString())

    if (!isEditing && !isSelectingText && !(event.target as HTMLElement).closest('button, a')) {
      onOpen()
    }
  }


  const hoverClasses = isEditing
    ? ''
    : 'cursor-pointer hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--subject-color)_6%,white)] hover:shadow-lg dark:hover:bg-[color-mix(in_srgb,var(--subject-color)_10%,var(--color-night-900))]'

  return (
    <article
      onClick={openUnlessInteractive}
      className={`card-enter rounded-2xl border border-l-4 border-slate-200 bg-white px-4 py-4 shadow-sm transition-all duration-200 sm:px-5 dark:border-night-800 dark:bg-night-900 ${hoverClasses}`}
      style={
        { '--subject-color': color, '--stagger': `${Math.min(index * 45, 400)}ms`, borderLeftColor: color } as CSSProperties
      }
    >
      {tag && isEditingTag ? (
        <TagForm
          initialValue={tag}
          submitLabel="Lưu môn"
          onSave={(input) => props.onUpdateTag(tag.id, input)}
          onSaved={() => setIsEditingTag(false)}
          onCancel={() => setIsEditingTag(false)}
        />
      ) : (
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {/* Tên môn là nút để mở bằng bàn phím (Tab + Enter) */}
            <h2>
              <button type="button" onClick={onOpen} className="w-full break-words text-left text-xl font-bold leading-snug">
                {tag?.name ?? 'Chung'}
              </button>
            </h2>

            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{describeSubject(subject)}</p>
          </div>

          {/* Nhóm "Chung" không phải một môn nên không sửa, xóa được */}
          {tag && (
            <div className="-mr-2 -mt-2 flex shrink-0">
              <IconButton label={`Sửa môn ${tag.name}`} onClick={() => setIsEditingTag(true)} tone="edit">
                <PencilIcon />
              </IconButton>

              <IconButton label={`Xóa môn ${tag.name}`} onClick={() => void props.onDeleteTag(tag.id)} tone="danger">
                <TrashIcon />
              </IconButton>
            </div>
          )}
        </div>
      )}


      {previews.length > 0 && (
        <ul className="-mb-3 mt-3 divide-y divide-slate-200 border-t border-slate-200 dark:divide-night-700 dark:border-night-700">
          {previews.map(({ note, editor }) => (
            <NotePreview
              key={note.id}
              note={note}
              editor={editor}
              onEdit={() => props.onEditNote(note)}
              onDelete={() => props.onDeleteNote(note)}
              onAttachFiles={(files) => props.onAttachFiles(note, files)}
            />
          ))}
        </ul>
      )}

      {hiddenNoteCount > 0 && (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Còn {hiddenNoteCount} note nữa</p>
      )}
    </article>
  )
}


/** Dòng nhỏ dưới tên môn: "2 note · 1 ghi chú trong deadline". */
function describeSubject(subject: Subject): string {
  const noteCount = subject.notes.length
  const deadlineNoteCount = subject.deadlinesWithNote.length

  const emptyText = subject.tag ? 'Chưa có note nào' : 'Note không thuộc môn nào'
  const noteText = noteCount > 0 ? `${noteCount} note` : emptyText

  return deadlineNoteCount > 0 ? `${noteText} · ${deadlineNoteCount} ghi chú trong deadline` : noteText
}
