import type { Deadline } from '../../types/deadline'
import { formatDueDate } from '../../utils/dateUtils'


interface DeadlineNoteListProps {
  deadlines: Deadline[]
  onOpenDeadline: (deadline: Deadline) => void
}


/** Ghi chú đã viết trong các deadline; bấm vào thì mở deadline đó. */
export function DeadlineNoteList({ deadlines, onOpenDeadline }: DeadlineNoteListProps) {
  return (
    <ul className="flex flex-col gap-2">
      {deadlines.map((deadline) => (
        <li key={deadline.id}>
          <button
            type="button"
            onClick={() => onOpenDeadline(deadline)}
            className="w-full rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-left transition-colors hover:border-gold/60 hover:bg-gold/5 dark:border-night-700"
          >
            <span className="flex flex-wrap items-baseline gap-x-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="min-w-0 break-words font-semibold text-slate-700 dark:text-slate-200">{deadline.title}</span>
              {deadline.completedAt ? 'Đã xong' : formatDueDate(new Date(deadline.dueAt))}
            </span>

            <span className="mt-1 block whitespace-pre-line break-words leading-relaxed">{deadline.note}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
