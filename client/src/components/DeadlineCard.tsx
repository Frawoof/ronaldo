import type { MouseEvent, ReactNode } from 'react'
import type { Deadline, Urgency } from '../types/deadline'
import type { Tag } from '../types/tag'
import { formatCountdown, formatDueDate, getUrgency } from '../utils/dateUtils'
import { recurrenceOptions } from '../utils/deadlineOptions'
import { ChecklistView } from './ChecklistView'
import { CheckIcon, CloseIcon, FlagIcon, LinkIcon, PencilIcon, RepeatIcon, RestoreIcon, TrashIcon } from './icons'
import { TagBadge } from './TagBadge'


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
  tag: Tag | null
  now: Date
  isInTrash: boolean

  /** Có giá trị = deadline người khác chia sẻ cho mình (chỉ xem), là tên người đó */
  sharedBy: string | null

  onToggleDone: (deadline: Deadline) => void

  /** Bấm vào thẻ → mở hộp thoại chi tiết */
  onOpen: (deadline: Deadline) => void

  onToggleChecklistItem: (deadline: Deadline, itemId: string) => void
  onEdit: (deadline: Deadline) => void
  onMoveToTrash: (deadline: Deadline) => void
  onRestore: (deadline: Deadline) => void
  onDeletePermanently: (deadline: Deadline) => void
  onLeaveShared: (deadline: Deadline) => void
}


export function DeadlineCard(props: DeadlineCardProps) {
  const { deadline, tag, now, isInTrash, sharedBy } = props

  const isShared = sharedBy !== null

  const dueAt = new Date(deadline.dueAt)
  const urgency = getUrgency(deadline, now)
  const styles = urgencyStyles[urgency]
  const isDone = urgency === 'done'

  const countdownText = isDone ? 'Đã xong' : formatCountdown(dueAt, now)

  const isHighPriority = deadline.priority === 'high' && !isDone
  const recurrenceLabel = recurrenceOptions.find((option) => option.value === deadline.recurrence)?.label
  const isExam = deadline.kind === 'exam'
  const hasMeta = tag !== null || isHighPriority || deadline.recurrence !== 'none' || isShared || isExam


  // Bấm chỗ trống trên thẻ → mở chi tiết; bấm vào nút / link bên trong thì để nút đó tự xử lý
  const openUnlessInteractive = (event: MouseEvent<HTMLElement>) => {
    if (!(event.target as HTMLElement).closest('button, a, input')) {
      props.onOpen(deadline)
    }
  }


  return (
    <article
      onClick={openUnlessInteractive}
      className={`card-enter flex cursor-pointer items-start gap-3 rounded-2xl border border-l-4 border-y-slate-200 border-r-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg dark:border-y-night-800 dark:border-r-night-800 dark:bg-night-900 dark:hover:shadow-black/40 ${styles.border}`}
    >
      {/* Deadline được chia sẻ: chỉ xem nên không có vòng tròn đánh dấu xong */}
      {!isInTrash && !isShared && (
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
        {hasMeta && (
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            {isExam && (
              <span className="inline-flex items-center rounded-full bg-rose-500/15 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                📝 Kiểm tra
              </span>
            )}

            {isShared && (
              <span className="inline-flex items-center rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                Từ {sharedBy}
              </span>
            )}

            {isHighPriority && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400">
                <FlagIcon width={14} height={14} />
                Ưu tiên cao
              </span>
            )}

            {tag && <TagBadge tag={tag} />}

            {deadline.recurrence !== 'none' && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <RepeatIcon width={14} height={14} />
                {recurrenceLabel}
              </span>
            )}
          </div>
        )}

        {/* Tên là nút để mở bằng bàn phím (Tab + Enter) */}
        <h3>
          <button
            type="button"
            onClick={() => props.onOpen(deadline)}
            className={`break-words text-left font-semibold ${isDone ? 'text-slate-400 line-through' : ''} ${deadline.priority === 'low' && !isDone ? 'text-slate-500 dark:text-slate-400' : ''}`}
          >
            {deadline.title}
          </button>
        </h3>

        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {formatDueDate(dueAt)}
          <span className="hidden sm:inline"> · </span>
          <span className={`block font-medium sm:inline ${styles.countdown}`}>{countdownText}</span>
        </p>

        <ChecklistView
          items={deadline.checklist}
          isReadOnly={isInTrash || isShared}
          onToggleItem={(itemId) => props.onToggleChecklistItem(deadline, itemId)}
        />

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
        {isShared ? (
          <IconButton label="Bỏ theo dõi" onClick={() => props.onLeaveShared(deadline)}>
            <CloseIcon />
          </IconButton>
        ) : isInTrash ? (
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
