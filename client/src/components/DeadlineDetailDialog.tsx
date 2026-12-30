import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useEffect, useRef, type ReactNode } from 'react'
import type { Deadline } from '../types/deadline'
import type { SubjectNote } from '../types/note'
import type { Tag } from '../types/tag'
import { formatCountdown, getUrgency } from '../utils/dateUtils'
import { priorityOptions, recurrenceOptions, reminderOptions } from '../utils/deadlineOptions'
import { linkify } from '../utils/linkify'
import { ChecklistView } from './ChecklistView'
import { CloseIcon, FlagIcon, LinkIcon, RepeatIcon } from './icons'
import { PinnedNotes } from './notes/PinnedNotes'
import { TagBadge } from './TagBadge'


/** Nút thao tác ở chân hộp thoại; tùy loại deadline (của mình / được chia sẻ / trong thùng rác) */
export interface DetailAction {
  label: string
  onClick: () => void
  variant?: 'primary' | 'normal' | 'danger'
}


interface DeadlineDetailDialogProps {
  deadline: Deadline
  tag: Tag | null
  now: Date

  /** Note đã ghim của môn này; rỗng thì ẩn cả phần đó */
  pinnedNotes: SubjectNote[]
  onOpenSubjectNotes: (tag: Tag) => void

  /** Có giá trị = người khác chia sẻ cho mình */
  sharedBy: string | null

  isReadOnly: boolean
  actions: DetailAction[]
  onToggleChecklistItem: (itemId: string) => void
  onClose: () => void
}


const urgencyBadges = {
  done: { label: 'Đã xong', className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  overdue: { label: 'Quá hạn', className: 'bg-red-500/15 text-red-700 dark:text-red-400' },
  urgent: { label: 'Dưới 24 giờ', className: 'bg-orange-500/15 text-orange-700 dark:text-orange-400' },
  soon: { label: 'Sắp tới', className: 'bg-gold/20 text-gold-dark dark:text-gold' },
  normal: { label: 'Còn thời gian', className: 'bg-slate-500/15 text-slate-600 dark:text-slate-300' },
}


/** Bấm vào một thẻ deadline → xem đầy đủ thông tin, chữ to rõ. */
export function DeadlineDetailDialog(props: DeadlineDetailDialogProps) {
  const { deadline, tag, now, sharedBy } = props
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const dueAt = new Date(deadline.dueAt)
  const urgency = getUrgency(deadline, now)
  const badge = urgencyBadges[urgency]

  const priorityLabel = priorityOptions.find((option) => option.value === deadline.priority)?.label
  const recurrenceLabel = recurrenceOptions.find((option) => option.value === deadline.recurrence)?.label

  const reminderLabels = reminderOptions
    .filter((option) => deadline.reminderOffsetsMinutes.includes(option.minutes))
    .map((option) => option.label)


  return (
    <dialog
      ref={dialogRef}
      onClose={props.onClose}
      className="dialog-animated m-auto w-[calc(100%-2rem)] max-w-xl rounded-3xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm dark:bg-night-900 dark:text-slate-100"
    >
      <div className="flex max-h-[90dvh] flex-col">
        {/* Đầu: nhãn + tên + nút đóng */}
        <div className="flex items-start gap-3 px-6 pb-2 pt-5">
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>{badge.label}</span>

              {sharedBy && (
                <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-xs font-medium text-sky-700 dark:text-sky-300">
                  Từ {sharedBy}
                </span>
              )}

              {deadline.kind === 'exam' && (
                <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  📝 Kiểm tra
                </span>
              )}

              {tag && <TagBadge tag={tag} showsFullName />}
            </div>

            <h2 className="break-words text-2xl font-bold leading-tight">{linkify(deadline.title)}</h2>
          </div>

          <button
            type="button"
            onClick={props.onClose}
            className="grid size-11 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800"
            aria-label="Đóng"
          >
            <CloseIcon />
          </button>
        </div>


        <div className="flex flex-col gap-5 overflow-y-auto px-6 pb-6 pt-2">
          {/* Hạn chót */}
          <div className="rounded-2xl bg-slate-100 p-4 dark:bg-night-800">
            <p className="text-sm text-slate-500 dark:text-slate-400">Hạn chót</p>
            <p className="mt-0.5 text-lg font-semibold">
              {capitalizeFirst(format(dueAt, "EEEE, dd/MM/yyyy 'lúc' HH:mm", { locale: vi }))}
            </p>

            {urgency !== 'done' && <p className="mt-1 font-medium">{formatCountdown(dueAt, now)}</p>}

            {deadline.completedAt && (
              <p className="mt-1 text-sm text-emerald-600 dark:text-emerald-400">
                Xong lúc {format(new Date(deadline.completedAt), 'HH:mm dd/MM/yyyy')}
              </p>
            )}
          </div>


          {/* Link: nút lớn, dễ bấm */}
          {deadline.link && (
            <a
              href={deadline.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4 transition-colors hover:bg-sky-500/20"
            >
              <LinkIcon className="shrink-0 text-sky-600 dark:text-sky-400" />

              <span className="min-w-0">
                <span className="block font-semibold text-sky-700 dark:text-sky-300">Mở link</span>
                <span className="block truncate text-sm text-slate-500 dark:text-slate-400">{deadline.link}</span>
              </span>
            </a>
          )}


          {deadline.checklist.length > 0 && (
            <DetailSection title="Các bước">
              <ChecklistView
                items={deadline.checklist}
                isReadOnly={props.isReadOnly}
                onToggleItem={props.onToggleChecklistItem}
                defaultExpanded
              />
            </DetailSection>
          )}


          {deadline.note && (
            <DetailSection title="Ghi chú">
              <p className="whitespace-pre-line break-words leading-relaxed">{linkify(deadline.note)}</p>
            </DetailSection>
          )}


          {tag && props.pinnedNotes.length > 0 && (
            <DetailSection title="Note đã ghim của môn">
              <PinnedNotes notes={props.pinnedNotes} tag={tag} onOpenSubject={() => props.onOpenSubjectNotes(tag)} />
            </DetailSection>
          )}


          {/* Thông tin thêm */}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <FlagIcon width={16} height={16} />
              Ưu tiên {priorityLabel?.toLowerCase()}
            </span>

            {deadline.recurrence !== 'none' && (
              <span className="inline-flex items-center gap-1.5">
                <RepeatIcon width={16} height={16} />
                {recurrenceLabel}
              </span>
            )}

            <span>⏰ Nhắc: {reminderLabels.length > 0 ? reminderLabels.join(', ') : 'không nhắc'}</span>
          </div>
        </div>


        {props.actions.length > 0 && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-6 py-4 dark:border-night-800">
            {props.actions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className={`h-11 rounded-xl px-4 font-semibold transition-transform active:scale-95 ${actionClasses[action.variant ?? 'normal']} ${
                  action.variant === 'primary' ? 'basis-full sm:basis-auto' : ''
                }`}
              >
                {action.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  )
}


const actionClasses = {
  primary: 'bg-gold text-night-950 hover:bg-gold-dark',
  normal: 'text-slate-700 ring-1 ring-slate-300 hover:bg-slate-100 dark:text-slate-200 dark:ring-night-700 dark:hover:bg-night-800',
  danger: 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950',
}


/** "thứ hai, ..." → "Thứ hai, ..." (chỉ viết hoa chữ đầu, giữ nguyên chữ "lúc") */
function capitalizeFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}


function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{title}</h3>
      {children}
    </section>
  )
}
