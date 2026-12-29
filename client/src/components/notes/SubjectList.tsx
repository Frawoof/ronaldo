import { useState, type CSSProperties, type MouseEvent } from 'react'
import type { SubjectNote } from '../../types/note'
import type { SaveTagInput, Tag } from '../../types/tag'
import { linkify } from '../../utils/linkify'
import { sortNotes, type Subject } from '../../utils/noteFilters'
import { PinIcon, PlusIcon } from '../icons'
import { TagCreateForm } from '../TagCreateForm'


interface SubjectListProps {
  subjects: Subject[]
  onOpenSubject: (subjectId: string) => void
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
}


const generalColor = '#64748b'

/** Số note hiện sẵn trên mỗi thẻ môn học */
const previewCount = 3


/** Màn hình đầu của mục Ghi chú: mỗi môn một thẻ trải hết chiều ngang, đọc được luôn vài note đầu. */
export function SubjectList({ subjects, onOpenSubject, onCreateTag }: SubjectListProps) {
  const [isCreating, setIsCreating] = useState(false)

  return (
    <div className="flex flex-col gap-3">
      {subjects.map((subject, index) => (
        <SubjectCard key={subject.id} subject={subject} index={index} onOpen={() => onOpenSubject(subject.id)} />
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
          className="flex h-14 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400 font-medium text-slate-500 transition-colors hover:border-gold hover:bg-gold/5 hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
        >
          <PlusIcon />
          Thêm môn
        </button>
      )}
    </div>
  )
}


function SubjectCard({ subject, index, onOpen }: { subject: Subject; index: number; onOpen: () => void }) {
  const color = subject.tag?.color ?? generalColor

  const previewNotes = sortNotes(subject.notes, 'recent').slice(0, previewCount)
  const hiddenNoteCount = subject.notes.length - previewNotes.length
  const deadlineNoteCount = subject.deadlinesWithNote.length

  const footerParts = [
    hiddenNoteCount > 0 ? `Còn ${hiddenNoteCount} note nữa` : null,
    deadlineNoteCount > 0 ? `${deadlineNoteCount} ghi chú trong deadline` : null,
  ].filter(Boolean)


  // Bấm chỗ nào trên thẻ cũng mở môn, trừ link trong note và lúc đang bôi đen chữ để copy
  const openUnlessInteractive = (event: MouseEvent<HTMLElement>) => {
    const isSelectingText = Boolean(window.getSelection()?.toString())

    if (!isSelectingText && !(event.target as HTMLElement).closest('button, a')) {
      onOpen()
    }
  }


  return (
    <article
      onClick={openUnlessInteractive}
      className="card-enter cursor-pointer rounded-2xl border border-l-4 border-slate-200 bg-white px-4 py-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--subject-color)_6%,white)] hover:shadow-lg sm:px-5 dark:border-night-800 dark:bg-night-900 dark:hover:bg-[color-mix(in_srgb,var(--subject-color)_10%,var(--color-night-900))]"
      style={
        { '--subject-color': color, '--stagger': `${Math.min(index * 45, 400)}ms`, borderLeftColor: color } as CSSProperties
      }
    >
      {/* Tên môn là nút để mở bằng bàn phím (Tab + Enter) */}
      <h2>
        <button type="button" onClick={onOpen} className="flex w-full items-baseline gap-4 text-left">
          <span className="min-w-0 flex-1 break-words text-xl font-bold leading-snug">{subject.tag?.name ?? 'Chung'}</span>

          <span className="shrink-0 text-sm text-slate-500 dark:text-slate-400">{subject.notes.length} note</span>
        </button>
      </h2>

      {previewNotes.length > 0 ? (
        <ul className="mt-3 divide-y divide-slate-200 dark:divide-night-700">
          {previewNotes.map((note) => (
            <NotePreview key={note.id} note={note} />
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          {subject.tag ? 'Chưa có note nào' : 'Note không thuộc môn nào'}
        </p>
      )}

      {footerParts.length > 0 && (
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{footerParts.join(' · ')}</p>
      )}
    </article>
  )
}


/** Link dài chỉ chiếm một dòng cho đỡ rối; bấm hoặc copy vẫn ra link đầy đủ */
const oneLineLinkClasses = '[&_a]:inline-block [&_a]:max-w-full [&_a]:truncate [&_a]:align-bottom'


/** Một note trên thẻ môn: chữ to như khi mở ra, dài quá 3 dòng thì cắt bớt. */
function NotePreview({ note }: { note: SubjectNote }) {
  return (
    <li className="flex gap-2 py-3 text-[1.0625rem] leading-relaxed first:pt-0 last:pb-0">
      {note.isPinned && <PinIcon width={16} height={16} fill="currentColor" className="mt-1.5 shrink-0 text-gold" />}

      <div className="min-w-0 flex-1">
        {note.title && <p className="break-words font-semibold">{note.title}</p>}

        {note.content && (
          <p className={`line-clamp-3 whitespace-pre-line break-words text-slate-700 dark:text-slate-200 ${oneLineLinkClasses}`}>
            {linkify(note.content)}
          </p>
        )}
      </div>
    </li>
  )
}
