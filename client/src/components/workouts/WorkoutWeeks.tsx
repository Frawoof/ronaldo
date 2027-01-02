import type { CSSProperties } from 'react'
import type { PlanDay } from '../../utils/workouts'
import { weekdayOptions } from '../../utils/habits'


interface WorkoutWeeksProps {
  /** 14 ngày, bắt đầu từ thứ Hai */
  days: PlanDay[]
  today: string

  /** Bấm vào ngày đã qua hoặc hôm nay để ghi / sửa buổi tập */
  onOpenDay: (date: string) => void
}


const styles: Record<PlanDay['kind'], string> = {
  done: 'bg-emerald-500 text-white',
  train: 'border border-gold/70 bg-gold/10',
  rest: 'bg-slate-100 text-slate-500 dark:bg-night-800 dark:text-slate-400',
  missed: 'border border-red-400/70 text-red-600 dark:text-red-400',
  skipped: 'bg-slate-100 text-slate-500 dark:bg-night-800 dark:text-slate-400',
  none: 'text-slate-400',
}

const fallbackText: Record<PlanDay['kind'], string> = {
  done: 'Đã tập', train: 'Tập', rest: 'Nghỉ', missed: 'Bỏ', skipped: 'Xin nghỉ', none: '',
}


/** Tuần này và tuần sau: ngày nào tập buổi gì, ngày nào nghỉ. */
export function WorkoutWeeks({ days, today, onOpenDay }: WorkoutWeeksProps) {
  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-500 sm:gap-1.5 dark:text-slate-400" aria-hidden="true">
        {weekdayOptions.map((option) => (
          <span key={option.value}>{option.label}</span>
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1 sm:gap-1.5">
        {days.map((day, index) => {
          const text = day.kind === 'missed' ? 'Bỏ' : (day.workoutName ?? fallbackText[day.kind])
          const label = `${Number(day.date.slice(8))}/${Number(day.date.slice(5, 7))}`

          return (
            <button
              // Đổi trạng thái (vừa tập xong, xin nghỉ...) thì ô đó hiện lại từ đầu
              key={`${day.date}-${day.kind}`}
              type="button"
              disabled={day.date > today}
              onClick={() => onOpenDay(day.date)}
              aria-label={`Ngày ${label}: ${text}`}
              title={`${label}: ${text}`}
              style={{ '--stagger': `${index * 18}ms` } as CSSProperties}
              className={`card-enter flex h-14 min-w-0 flex-col items-center justify-center rounded-lg px-0.5 ${styles[day.kind]} ${
                day.date === today ? 'ring-2 ring-gold' : ''
              } enabled:hover:opacity-80`}
            >
              <span className="text-sm font-bold tabular-nums">{Number(day.date.slice(8))}</span>
              <span className="w-full truncate text-center text-[10px] leading-tight sm:text-xs">{text}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
