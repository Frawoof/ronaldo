import { useState, type CSSProperties } from 'react'
import type { SaveTagInput, Tag } from '../../types/tag'
import { noteHeading, sortNotes, type Subject } from '../../utils/noteFilters'
import { PinIcon, PlusIcon } from '../icons'
import { TagCreateForm } from '../TagCreateForm'


interface SubjectGridProps {
  subjects: Subject[]
  onOpenSubject: (subjectId: string) => void
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
}


const generalColor = '#64748b'

/** Số note xem trước trên mỗi ô môn học */
const previewCount = 3


/** Màn hình đầu của mục Ghi chú: mỗi môn một ô, kèm vài note đầu. */
export function SubjectGrid({ subjects, onOpenSubject, onCreateTag }: SubjectGridProps) {
  const [isCreating, setIsCreating] = useState(false)

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {subjects.map((subject, index) => (
        <SubjectTile key={subject.id} subject={subject} index={index} onOpen={() => onOpenSubject(subject.id)} />
      ))}

      {isCreating ? (
        <TagCreateForm
          submitLabel="Tạo môn"
          onCreateTag={onCreateTag}
          onCreated={(tag) => onOpenSubject(tag.id)}
          onCancel={() => setIsCreating(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsCreating(true)}
          className="flex min-h-20 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400 font-medium text-slate-500 transition-colors hover:border-gold hover:bg-gold/5 hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
        >
          <PlusIcon />
          Thêm môn
        </button>
      )}
    </div>
  )
}


function SubjectTile({ subject, index, onOpen }: { subject: Subject; index: number; onOpen: () => void }) {
  const color = subject.tag?.color ?? generalColor
  const previewNotes = sortNotes(subject.notes, 'recent').slice(0, previewCount)
  const deadlineNoteCount = subject.deadlinesWithNote.length

  return (
    <button
      type="button"
      onClick={onOpen}
      className="card-enter flex flex-col gap-2 rounded-2xl border border-l-4 border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--subject-color)_8%,transparent)] hover:shadow-lg dark:border-night-800 dark:bg-night-900 dark:hover:bg-[color-mix(in_srgb,var(--subject-color)_14%,transparent)]"
      style={
        { '--subject-color': color, '--stagger': `${Math.min(index * 45, 400)}ms`, borderLeftColor: color } as CSSProperties
      }
    >
      <span className="flex w-full items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate text-lg font-bold">{subject.tag?.name ?? 'Chung'}</span>

        <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{subject.notes.length} note</span>
      </span>

      {previewNotes.length > 0 ? (
        <span className="flex w-full flex-col gap-1 text-sm text-slate-600 dark:text-slate-300">
          {previewNotes.map((note) => (
            <span key={note.id} className="flex items-center gap-1.5">
              {note.isPinned && <PinIcon width={13} height={13} fill="currentColor" className="shrink-0 text-gold" />}
              <span className="truncate">{noteHeading(note)}</span>
            </span>
          ))}
        </span>
      ) : (
        <span className="text-sm text-slate-500 dark:text-slate-400">
          {subject.tag ? 'Chưa có note nào' : 'Note không thuộc môn nào'}
        </span>
      )}

      {deadlineNoteCount > 0 && (
        <span className="text-xs text-slate-500 dark:text-slate-400">+ {deadlineNoteCount} ghi chú trong deadline</span>
      )}
    </button>
  )
}
