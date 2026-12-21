import type { ReactNode } from 'react'
import type { Deadline, Urgency } from '../types/deadline'
import { formatCountdown, formatDueDate, getUrgency } from '../utils/dateUtils'
import { CheckIcon, LinkIcon, PencilIcon, RestoreIcon, TrashIcon } from './icons'


// Màu viền trái và màu chữ đếm ngược theo mức độ gấp
const urgencyStyles: Record<Urgency, { border: string; countdown: string }> = {
  overdue: { border: 'border-l-red-500', countdown: 'text-red-600 dark:text-red-400' },
  urgent: { border: 'border-l-orange-500', countdown: 'text-orange-600 dark:text-orange-400' },
  soon: { border: 'border-l-gold', countdown: 'text-gold-dark dark:text-gold' },
  normal: { border: 'border-l-slate-300 dark:border-l-night-700', countdown: 'text-slate-500 dark:text-slate-400' },
  done: { border: 'border-l-emerald-500', countdown: 'text-emerald-600 dark:text-emerald-400' },
}


interface DeadlineCardProps {
  deadline: Deadline
  now: Date
  isInTrash: boolean
  onToggleDone: (deadline: Deadline) => void
  onEdit: (deadline: Deadline) => void
  onMoveToTrash: (deadline: Deadline) => void
  onRestore: (deadline: Deadline) => void
  onDeletePermanently: (deadline: Deadline) => void
}


export function DeadlineCard(props: DeadlineCardProps) {
  const { deadline, now, isInTrash } = props

  const dueAt = new Date(deadline.dueAt)
  const urgency = getUrgency(deadline, now)
  const styles = urgencyStyles[urgency]
  const isDone = urgency === 'done'

  const countdownText = isDone ? 'Đã xong' : formatCountdown(dueAt, now)


  return (
    <article
      className={`flex items-start gap-3 rounded-xl border border-l-4 border-y-slate-200 border-r-slate-200 bg-white p-4 shadow-sm dark:border-y-night-800 dark:border-r-night-800 dark:bg-night-900 ${styles.border}`}
    >
      {!isInTrash && (
        <button
          type="button"
          onClick={() => props.onToggleDone(deadline)}
          className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border-2 ${isDone ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 text-transparent hover:border-emerald-500 hover:text-emerald-500 dark:border-night-700'}`}
          aria-label={isDone ? 'Đánh dấu chưa xong' : 'Đánh dấu đã xong'}
        >
          <CheckIcon width={16} height={16} strokeWidth={3} />
        </button>
      )}


      <div className="min-w-0 flex-1">
        <h3 className={`break-words font-semibold ${isDone ? 'text-slate-400 line-through' : ''}`}>
          {deadline.title}
        </h3>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {formatDueDate(dueAt)}
          <span className="hidden sm:inline"> · </span>
          <span className={`block font-medium sm:inline ${styles.countdown}`}>{countdownText}</span>
        </p>

        {deadline.note && (
          <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-600 dark:text-slate-300">
            {deadline.note}
          </p>
        )}

        {deadline.link && (
          <a
            href={deadline.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex max-w-full items-center gap-1 text-sm text-sky-600 hover:underline dark:text-sky-400"
          >
            <LinkIcon width={16} height={16} />
            <span className="truncate">{new URL(deadline.link).hostname}</span>
          </a>
        )}
      </div>


      <div className="flex shrink-0 gap-1">
        {isInTrash ? (
          <>
            <IconButton label="Khôi phục" onClick={() => props.onRestore(deadline)}>
              <RestoreIcon />
            </IconButton>

            <IconButton label="Xóa vĩnh viễn" onClick={() => props.onDeletePermanently(deadline)} isDanger>
              <TrashIcon />
            </IconButton>
          </>
        ) : (
          <>
            <IconButton label="Sửa" onClick={() => props.onEdit(deadline)}>
              <PencilIcon />
            </IconButton>

            <IconButton label="Chuyển vào thùng rác" onClick={() => props.onMoveToTrash(deadline)}>
              <TrashIcon />
            </IconButton>
          </>
        )}
      </div>
    </article>
  )
}


interface IconButtonProps {
  label: string
  onClick: () => void
  isDanger?: boolean
  children: ReactNode
}


function IconButton({ label, onClick, isDanger = false, children }: IconButtonProps) {
  const colorClass = isDanger
    ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950'
    : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-night-800 dark:hover:text-slate-200'

  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid size-11 place-items-center rounded-lg ${colorClass}`}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
