import { useState } from 'react'
import type { Habit } from '../../types/habit'
import type { Meter } from '../../types/meter'
import { minutesToTime } from '../../utils/habits'
import { describeMeterSchedule, formatDate, formatValue, meterTaskStatus } from '../../utils/meters'
import { Collapse } from '../Collapse'
import { ChevronDownIcon, CloseIcon } from '../icons'


interface MeterTaskCardProps {
  habit: Habit
  meter: Meter
  today: string

  /** Mở ô nhập số để ghi một lần làm xong */
  onDone: () => void
  onDeleteCheck: (date: string) => void
  onEdit: () => void
  onDelete: () => void
}


/** Một việc theo số: thanh tiến độ tới mốc, nút ghi lần làm, lịch sử các lần trước. */
export function MeterTaskCard({ habit, meter, today, onDone, onDeleteCheck, onEdit, onDelete }: MeterTaskCardProps) {
  const [isOpen, setIsOpen] = useState(false)
  const status = meterTaskStatus(habit, meter, today)

  const history = [{ date: habit.startDate, value: habit.startValue, isStart: true }, ...habit.meterChecks.map((check) => ({ ...check, isStart: false }))]
  const textColor = { ok: '', maybe: 'font-medium text-orange-600 dark:text-orange-400', due: 'font-medium text-red-600 dark:text-red-400' }[status.state]
  const actionClass = 'h-10 rounded-xl border border-slate-300 px-4 text-sm font-medium hover:border-gold hover:bg-gold/10 dark:border-night-700'

  return (
    <article
      className="rounded-2xl border border-l-4 border-slate-200 bg-white shadow-sm dark:border-night-800 dark:bg-night-900"
      style={{ borderLeftColor: habit.color }}
    >
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <button type="button" onClick={() => setIsOpen((current) => !current)} aria-expanded={isOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block break-words text-lg font-semibold leading-snug">
              {habit.icon} {habit.name}
            </span>
            <span className={`mt-0.5 block text-sm ${textColor || 'text-slate-500 dark:text-slate-400'}`}>{status.text}</span>

            <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-night-800" aria-hidden="true">
              <span
                className={`bar-grow block h-full rounded-full transition-[width] duration-500 ${status.state === 'due' ? 'bg-red-500' : ''}`}
                style={{ width: `${status.progress * 100}%`, backgroundColor: status.state === 'due' ? undefined : habit.color }}
              />
            </span>
          </span>

          <ChevronDownIcon className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onDone}
          aria-label={`Ghi lần làm "${habit.name}"`}
          className={`h-11 shrink-0 rounded-xl px-4 text-sm font-semibold transition-colors ${
            status.state === 'ok'
              ? 'border border-slate-300 hover:border-gold hover:bg-gold/10 dark:border-night-700'
              : 'bg-gold text-night-950 hover:bg-gold-dark'
          }`}
        >
          Đã làm
        </button>
      </div>


      <Collapse isOpen={isOpen}>
        <div className="flex flex-col gap-4 border-t border-slate-200 p-4 dark:border-night-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {describeMeterSchedule(habit, meter.unit)} · 🔥 Đúng hạn <b>{status.streak}</b> lần liên tiếp ·{' '}
            {habit.reminderMinutes === null ? 'Không nhắc' : `Nhắc lúc ${minutesToTime(habit.reminderMinutes)}`}
          </p>

          <ul className="divide-y divide-slate-200 text-sm dark:divide-night-700">
            {history
              .map((item, index) => ({ ...item, distance: index > 0 ? item.value - history[index - 1].value : null }))
              .reverse()
              .map((item) => (
                <li key={`${item.date}-${item.isStart}`} className="flex min-h-10 items-center gap-3">
                  <span className="text-slate-500 dark:text-slate-400">{formatDate(item.date)}</span>
                  <span className="font-semibold tabular-nums">
                    {formatValue(item.value)} {meter.unit}
                  </span>
                  <span className="flex-1 text-xs text-slate-500 dark:text-slate-400">
                    {item.distance === null ? 'mốc ban đầu' : `+${formatValue(item.distance)}`}
                  </span>

                  {!item.isStart && (
                    <button
                      type="button"
                      onClick={() => onDeleteCheck(item.date)}
                      aria-label={`Xóa lần làm ngày ${formatDate(item.date)}`}
                      className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500"
                    >
                      <CloseIcon width={14} height={14} />
                    </button>
                  )}
                </li>
              ))}
          </ul>

          <div className="flex gap-2">
            <button type="button" onClick={onEdit} className={actionClass}>
              Sửa
            </button>
            <button type="button" onClick={onDelete} className="h-10 rounded-xl px-4 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400">
              Xóa
            </button>
          </div>
        </div>
      </Collapse>
    </article>
  )
}
