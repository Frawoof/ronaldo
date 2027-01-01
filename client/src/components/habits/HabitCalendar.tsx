import type { Habit } from '../../types/habit'
import { editableDays, isPausedOn, isScheduledOn, toDateText, toDayNumber, weekdayOf, weekdayOptions } from '../../utils/habits'


interface HabitCalendarProps {
  habit: Habit
  today: string
  onToggleDay: (date: string) => void
}


const weekCount = 5


/** Lịch 5 tuần gần nhất: ô tô màu là đã làm, viền đỏ là bỏ lỡ. Bấm được vào 7 ngày gần đây để tick bù. */
export function HabitCalendar({ habit, today, onToggleDay }: HabitCalendarProps) {
  const todayNumber = toDayNumber(today)
  const checkedDates = new Set(habit.checkedDates)

  // Ô đầu tiên là thứ Hai của 4 tuần trước
  const thisMonday = todayNumber - ((weekdayOf(todayNumber) + 6) % 7)
  const firstDay = thisMonday - (weekCount - 1) * 7
  const days = Array.from({ length: weekCount * 7 }, (_, index) => firstDay + index)

  return (
    <div className="max-w-xs">
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400" aria-hidden="true">
        {weekdayOptions.map((option) => (
          <span key={option.value}>{option.label}</span>
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1.5">
        {days.map((day) => {
          const date = toDateText(day)
          const isDone = checkedDates.has(date)
          const isFuture = day > todayNumber
          const isMissed = !isDone && day < todayNumber && habit.schedule === 'weekdays' && isScheduledOn(habit, day)
          const label = `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`
          const state = isDone ? 'đã làm' : isMissed ? 'bỏ lỡ' : isPausedOn(habit, day) ? 'tạm dừng' : 'chưa làm'

          return (
            <button
              key={date}
              type="button"
              disabled={isFuture || day < todayNumber - editableDays}
              onClick={() => onToggleDay(date)}
              aria-pressed={isDone}
              aria-label={`Ngày ${label}, ${state}`}
              title={`${label}: ${state}`}
              className={`grid aspect-square place-items-center rounded-lg text-xs tabular-nums transition-transform enabled:hover:scale-110 ${
                isDone
                  ? 'font-bold text-white'
                  : isMissed
                    ? 'border border-red-400/70 text-red-500 dark:text-red-400'
                    : 'bg-slate-100 text-slate-500 dark:bg-night-800 dark:text-slate-400'
              } ${isFuture ? 'opacity-35' : ''} ${day === todayNumber ? 'ring-2 ring-gold' : ''}`}
              style={isDone ? { backgroundColor: habit.color } : undefined}
            >
              {Number(date.slice(8))}
            </button>
          )
        })}
      </div>
    </div>
  )
}
