import { useState } from 'react'
import type { HabitStore } from '../../hooks/useHabits'
import type { Habit } from '../../types/habit'
import type { Meter } from '../../types/meter'
import { toDayNumber } from '../../utils/habits'
import { formatValue } from '../../utils/meters'
import { TrashIcon } from '../icons'
import { MeterTaskCard } from './MeterTaskCard'
import { MeterValueDialog } from './MeterValueDialog'


interface MeterSectionProps {
  meter: Meter
  store: HabitStore
  today: string
  onEdit: (habit: Habit) => void
  onDelete: (habit: Habit) => void

  /** Vừa ghi xong một lần làm */
  onDone: () => void
}


/** Một đồng hồ (xe) và các việc tính theo số của nó. */
export function MeterSection({ meter, store, today, onEdit, onDelete, onDone }: MeterSectionProps) {
  // "update" = chỉ cập nhật số; còn lại là việc vừa làm xong
  const [dialog, setDialog] = useState<'update' | Habit | null>(null)

  const habits = store.habits.filter((habit) => habit.meterId === meter.id)
  const latest = meter.readings[meter.readings.length - 1]
  const daysAgo = toDayNumber(today) - toDayNumber(latest.date)
  const updatedText = daysAgo <= 0 ? 'hôm nay' : daysAgo === 1 ? 'hôm qua' : `${daysAgo} ngày trước`


  const confirmDeleteMeter = () => {
    const taskWarning = habits.length > 0 ? ` ${habits.length} việc của nó và lịch sử sẽ mất hẳn.` : ''

    if (window.confirm(`Xóa "${meter.name}"?${taskWarning}`)) {
      void store.deleteMeter(meter.id)
    }
  }


  return (
    <section className="flex flex-col gap-3" aria-label={meter.name}>
      <div data-flip-id={`meter-${meter.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-bold">{meter.name}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            <b className="text-base tabular-nums text-slate-900 dark:text-slate-100">
              <span key={latest.value} className="badge-bump inline-block">
                {formatValue(latest.value)}
              </span>{' '}
              {meter.unit}
            </b>{' '}
            · ghi {updatedText}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDialog('update')}
          className="h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:border-gold hover:bg-gold/10 dark:border-night-700"
        >
          Cập nhật số
        </button>

        <button
          type="button"
          onClick={confirmDeleteMeter}
          aria-label={`Xóa ${meter.name}`}
          title={`Xóa ${meter.name}`}
          className="grid size-10 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-500"
        >
          <TrashIcon />
        </button>
      </div>

      <ul className="flex flex-col gap-3">
        {habits.map((habit) => (
          <li key={habit.id} data-flip-id={habit.id}>
            <MeterTaskCard
              habit={habit}
              meter={meter}
              today={today}
              onDone={() => setDialog(habit)}
              onDeleteCheck={(date) => void store.deleteMeterCheck(habit.id, date)}
              onEdit={() => onEdit(habit)}
              onDelete={() => onDelete(habit)}
            />
          </li>
        ))}
      </ul>

      {dialog === 'update' && (
        <MeterValueDialog
          title={`${meter.name}: cập nhật số`}
          meter={meter}
          today={today}
          submitLabel="Lưu số"
          onSave={(date, value) => store.saveReading(meter.id, date, value)}
          onDeleteReading={(date) => void store.deleteReading(meter.id, date)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog !== null && dialog !== 'update' && (
        <MeterValueDialog
          title={`${dialog.icon} ${dialog.name}: làm lúc nào?`}
          meter={meter}
          today={today}
          submitLabel="Ghi lại"
          onSave={async (date, value) => {
            const problem = await store.checkAtValue(dialog.id, date, value)

            if (!problem) onDone()

            return problem
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </section>
  )
}
