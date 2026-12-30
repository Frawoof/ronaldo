import { useState, type ReactNode } from 'react'
import type { SubjectNote } from '../../types/note'
import type { SaveTagInput, Tag } from '../../types/tag'
import type { Subject } from '../../utils/noteFilters'
import { PlusIcon } from '../icons'
import { TagForm } from '../TagForm'
import { SubjectCard } from './SubjectCard'


interface SubjectListProps {
  subjects: Subject[]
  onOpenSubject: (subjectId: string) => void

  onCreateTag: (input: SaveTagInput) => Promise<Tag>
  onUpdateTag: (id: string, input: SaveTagInput) => Promise<Tag>
  onDeleteTag: (id: string) => Promise<void>

  /** Trả về null nếu note không đang được sửa */
  renderNoteEditor: (note: SubjectNote) => ReactNode | null
  onEditNote: (note: SubjectNote) => void
  onDeleteNote: (note: SubjectNote) => Promise<boolean>
  onAttachFiles: (note: SubjectNote, files: File[]) => Promise<void>
}


/** Màn hình đầu của mục Ghi chú: mỗi môn một thẻ trải hết chiều ngang, đọc được luôn vài note đầu. */
export function SubjectList({ subjects, onOpenSubject, onCreateTag, ...cardProps }: SubjectListProps) {
  const [isCreating, setIsCreating] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      {subjects.map((subject, index) => (
        <SubjectCard
          key={subject.id}
          subject={subject}
          index={index}
          onOpen={() => onOpenSubject(subject.id)}
          {...cardProps}
        />
      ))}

      {isCreating ? (
        <TagForm
          submitLabel="Tạo môn"
          onSave={onCreateTag}
          onSaved={(tag) => onOpenSubject(tag.id)}
          onCancel={() => setIsCreating(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400 font-medium text-slate-500 transition-colors hover:border-gold hover:bg-gold/5 hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
        >
          <PlusIcon />
          Thêm môn
        </button>
      )}
    </div>
  )
}
