import { useState, type CSSProperties } from 'react'
import type { Habit } from '../../types/habit'
import { describeDue, describeSchedule, minutesToTime, streakUnit, type HabitStatus } from '../../utils/habits'
import { Collapse } from '../Collapse'
import { CheckIcon, ChevronDownIcon } from '../icons'
import { HabitCalendar } from './HabitCalendar'


interface HabitCardProps {
  habit: Habit
  status: HabitStatus
  today: string
  onToggleDay: (date: string) => void
  onEdit: () => void
  onSetPaused: (isPaused: boolean) => void
  onDelete: () => void
}


/** Một việc: nút tick, tên, chuỗi. Bấm vào để mở lịch, sửa, tạm dừng, xóa. */
export function HabitCard({ habit, status, today, onToggleDay, onEdit, onSetPaused, onDelete }: HabitCardProps) {
  const [isOpen, setIsOpen] = useState(false)

  // Chỉ có hiệu ứng khi vừa bấm tick, không chạy lại mỗi lần mở trang
  const [wasJustTicked, setWasJustTicked] = useState(false)

  const isLate = !status.isDoneToday && (status.daysLeft ?? 0) < 0
  const actionClass = 'h-10 rounded-xl border border-slate-300 px-4 text-sm font-medium hover:border-gold hover:bg-gold/10 dark:border-night-700'

  return (
    <article
      className="rounded-2xl border border-l-4 border-slate-200 bg-white shadow-sm dark:border-night-800 dark:bg-night-900"
      style={{ borderLeftColor: habit.color }}
    >
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <button
          type="button"
          onClick={() => {
            setWasJustTicked(!status.isDoneToday)
            onToggleDay(today)
          }}
          aria-pressed={status.isDoneToday}
          aria-label={status.isDoneToday ? `Bỏ tick "${habit.name}"` : `Tick "${habit.name}" hôm nay`}
          className={`grid size-12 shrink-0 place-items-center rounded-full border-2 transition-all duration-200 hover:scale-105 active:scale-90 ${
            status.isDoneToday ? 'text-white' : 'text-transparent hover:text-slate-400'
          } ${wasJustTicked && status.isDoneToday ? 'tick-burst' : ''}`}
          style={{ borderColor: habit.color, backgroundColor: status.isDoneToday ? habit.color : 'transparent', '--burst-color': habit.color } as CSSProperties}
        >
          <CheckIcon width={24} height={24} strokeWidth={3} className={wasJustTicked && status.isDoneToday ? 'check-pop' : ''} />
        </button>

        <button
          type="button"
          onClick={() => setIsOpen((current) => !current)}
          aria-expanded={isOpen}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block break-words text-lg font-semibold leading-snug">
              {habit.icon} {habit.name}
            </span>

            <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
              {describeSchedule(habit)} ·{' '}
              <span className={isLate ? 'font-medium text-red-600 dark:text-red-400' : ''}>{describeDue(status)}</span>
            </span>
          </span>

          <span
            className={`shrink-0 text-center leading-tight ${status.streak > 0 ? '' : 'opacity-40 grayscale'}`}
            title={`Chuỗi ${status.streak} ${streakUnit(habit)}`}
          >
            <span className="block text-xl font-black tabular-nums">
              🔥{' '}
              <span key={status.streak} className="badge-bump inline-block">
                {status.streak}
              </span>
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">{streakUnit(habit)}</span>
          </span>

          <ChevronDownIcon className={`shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>


      <Collapse isOpen={isOpen}>
        <div className="flex flex-col gap-4 border-t border-slate-200 p-4 dark:border-night-800">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Chuỗi dài nhất: <b>{status.bestStreak} {streakUnit(habit)}</b> · Đã làm <b>{habit.checkedDates.length}</b> lần ·{' '}
            {habit.reminderMinutes === null ? 'Không nhắc' : `Nhắc lúc ${minutesToTime(habit.reminderMinutes)}`}
          </p>

          <HabitCalendar habit={habit} today={today} onToggleDay={onToggleDay} />

          <p className="text-xs text-slate-500 dark:text-slate-400">Quên tick? Bấm vào ngày đó, được tick bù trong 7 ngày.</p>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onEdit} className={actionClass}>
              Sửa
            </button>

            <button type="button" onClick={() => onSetPaused(!status.isPaused)} className={actionClass}>
              {status.isPaused ? 'Làm tiếp' : 'Tạm dừng'}
            </button>

            <button
              type="button"
              onClick={onDelete}
              className="h-10 rounded-xl px-4 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              Xóa
            </button>
          </div>
        </div>
      </Collapse>
    </article>
  )
}
