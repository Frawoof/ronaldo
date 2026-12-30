import { useState } from 'react'
import type { SubjectNote } from '../../types/note'
import type { Tag } from '../../types/tag'
import { daysLeftInTrash } from '../../utils/dateUtils'
import { linkify } from '../../utils/linkify'
import { noteHeading } from '../../utils/noteFilters'
import { IconButton } from '../IconButton'
import { RestoreIcon, TrashIcon } from '../icons'
import { TagBadge } from '../TagBadge'
import { NoteFiles } from './NoteFiles'


interface TrashedNoteListProps {
  notes: SubjectNote[]
  now: Date
  findTag: (tagId: string | null) => Tag | null

  onRestore: (note: SubjectNote) => Promise<void>

  /** Trả về false nếu người dùng đổi ý hoặc xóa lỗi */
  onDeletePermanently: (note: SubjectNote) => Promise<boolean>
}


/** Các note đã xóa, hiện trong Thùng rác cùng với deadline đã xóa. */
export function TrashedNoteList({ notes, now, findTag, onRestore, onDeletePermanently }: TrashedNoteListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {notes.map((note) => (
        <li key={note.id}>
          <TrashedNoteCard
            note={note}
            tag={findTag(note.tagId)}
            now={now}
            onRestore={() => onRestore(note)}
            onDeletePermanently={() => onDeletePermanently(note)}
          />
        </li>
      ))}
    </ul>
  )
}


interface TrashedNoteCardProps {
  note: SubjectNote
  tag: Tag | null
  now: Date
  onRestore: () => Promise<void>
  onDeletePermanently: () => Promise<boolean>
}


function TrashedNoteCard({ note, tag, now, onRestore, onDeletePermanently }: TrashedNoteCardProps) {
  // Đang gửi lên server thì khóa nút, tránh bấm hai lần
  const [isBusy, setIsBusy] = useState(false)

  const heading = noteHeading(note)


  const runOnce = async (action: () => Promise<unknown>) => {
    if (isBusy) return

    setIsBusy(true)
    await action()
    setIsBusy(false)
  }


  return (
    <article
      className={`card-enter flex items-start gap-2 rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm dark:border-night-800 dark:bg-night-900 ${
        isBusy ? 'opacity-60' : ''
      }`}
      style={{ borderLeftColor: tag?.color ?? '#64748b' }}
    >
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          {tag ? <TagBadge tag={tag} /> : 'Chung'}
        </p>

        {note.title && <h3 className="break-words text-lg font-semibold leading-snug">{linkify(note.title)}</h3>}

        {note.content && (
          <p className="whitespace-pre-line break-words leading-relaxed text-slate-600 dark:text-slate-300">
            {linkify(note.content)}
          </p>
        )}

        <NoteFiles note={note} />

        {note.deletedAt && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Còn giữ {daysLeftInTrash(new Date(note.deletedAt), now)} ngày
          </p>
        )}
      </div>


      <div className="-mr-2 -mt-1 flex shrink-0 gap-1 sm:m-0">
        <IconButton label={`Khôi phục note "${heading}"`} onClick={() => void runOnce(onRestore)} tone="restore">
          <RestoreIcon />
        </IconButton>

        <IconButton
          label={`Xóa vĩnh viễn note "${heading}"`}
          onClick={() => void runOnce(onDeletePermanently)}
          tone="danger"
        >
          <TrashIcon />
        </IconButton>
      </div>
    </article>
  )
}
