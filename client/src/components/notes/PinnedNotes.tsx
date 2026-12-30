import type { SubjectNote } from '../../types/note'
import type { Tag } from '../../types/tag'
import { linkify } from '../../utils/linkify'
import { NoteFiles } from './NoteFiles'


interface PinnedNotesProps {
  notes: SubjectNote[]
  tag: Tag

  /** Mở trang của môn trong mục Ghi chú */
  onOpenSubject: () => void
}


/** Note đã ghim của môn, chỉ để xem, hiện trong chi tiết deadline. Muốn sửa thì mở mục Ghi chú. */
export function PinnedNotes({ notes, tag, onOpenSubject }: PinnedNotesProps) {
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {notes.map((note) => (
          <li
            key={note.id}
            className="rounded-2xl border-l-4 bg-slate-100 px-4 py-3 dark:bg-night-800"
            style={{ borderLeftColor: tag.color }}
          >
            {note.title && <h4 className="break-words font-semibold leading-snug">{linkify(note.title)}</h4>}

            {/* Note dài thì cắt bớt để không đẩy phần còn lại của deadline xuống quá xa */}
            {note.content && (
              <p className="line-clamp-8 whitespace-pre-line break-words leading-relaxed">{linkify(note.content)}</p>
            )}

            <NoteFiles note={note} />
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={onOpenSubject}
        className="-ml-2 min-h-11 max-w-full self-start truncate rounded-lg px-2 font-medium text-sky-600 hover:underline dark:text-sky-400"
      >
        Xem mọi note của {tag.name}
      </button>
    </div>
  )
}
