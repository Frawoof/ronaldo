import { useState, type ReactNode } from 'react'
import type { HabitStore } from '../../hooks/useHabits'
import type { Habit, SaveHabitInput } from '../../types/habit'
import { celebrateNewItem } from '../../utils/confetti'
import { tagColors } from '../../utils/deadlineOptions'
import { allDoneStreaks, habitStatus, isDayHabit, type HabitStatus } from '../../utils/habits'
import { FlipList } from '../FlipList'
import { PlusIcon } from '../icons'
import { AllDoneStreak } from './AllDoneStreak'
import { HabitCard } from './HabitCard'
import { HabitFormDialog } from './HabitFormDialog'
import { MeterSection } from './MeterSection'


interface HabitsViewProps {
  store: HabitStore

  /** Hôm nay, "yyyy-MM-dd" */
  today: string

  /** Vừa tick xong việc cuối cùng của hôm nay */
  onAllDone: () => void
}


type FormState = { habit: Habit | null; initialValue: SaveHabitInput } | null

const everyDay = [0, 1, 2, 3, 4, 5, 6]

/** Gợi ý khi chưa có việc nào */
const suggestions: Partial<SaveHabitInput>[] = [
  { name: 'Uống creatine', icon: '💪', color: '#22c55e' },
  { name: 'Uống thuốc', icon: '💊', color: '#ef4444' },
  { name: 'Thay vỏ gối', icon: '🛏️', color: '#3b82f6', schedule: 'interval', weekdays: [], intervalDays: 2 },
  { name: 'Thay dầu xe', icon: '🛢️', color: '#f97316', schedule: 'meter', weekdays: [], everyAmount: 2000, reminderMinutes: 9 * 60 },
]


/** Mục Phong độ: các việc lặp mãi, tick để giữ chuỗi. */
export function HabitsView({ store, today, onAllDone }: HabitsViewProps) {
  const [form, setForm] = useState<FormState>(null)

  const items = store.habits.filter(isDayHabit).map((habit) => ({ habit, status: habitStatus(habit, today) }))
  const todayItems = items.filter((item) => item.status.isForToday)
  const pausedItems = items.filter((item) => item.status.isPaused && !item.status.isForToday)
  const laterItems = items
    .filter((item) => !item.status.isForToday && !item.status.isPaused)
    .sort((first, second) => (first.status.daysLeft ?? 0) - (second.status.daysLeft ?? 0))

  const doneCount = todayItems.filter((item) => item.status.isDoneToday).length


  const openNewForm = (suggestion: Partial<SaveHabitInput> = {}) => {
    setForm({
      habit: null,
      initialValue: {
        name: '',
        icon: '💪',
        color: tagColors[store.habits.length % tagColors.length],
        schedule: 'weekdays',
        weekdays: everyDay,
        intervalDays: 0,
        startDate: today,
        reminderMinutes: 8 * 60,
        meterId: null,
        everyAmount: 0,
        everyMonths: null,
        startValue: 0,
        ...suggestion,
      },
    })
  }


  const toggleDay = (habit: Habit, status: HabitStatus, date: string) => {
    // Ăn mừng ngay lúc bấm: trình duyệt chỉ cho phát tiếng khi người dùng đang thao tác
    if (date === today && !status.isDoneToday) {
      const isLastOne = todayItems.every((item) => item.status.isDoneToday || item.habit.id === habit.id)

      if (isLastOne) onAllDone()
      else celebrateNewItem()
    }

    void store.toggleCheck(habit, date)
  }


  const confirmDelete = (habit: Habit) => {
    if (window.confirm(`Xóa "${habit.name}"? Chuỗi và lịch sử sẽ mất hẳn.${isDayHabit(habit) ? ' Nếu chỉ nghỉ một thời gian thì nên bấm "Tạm dừng".' : ''}`)) {
      void store.deleteHabit(habit.id)
    }
  }


  const renderCards = (list: typeof items) => (
    <ul className="flex flex-col gap-3">
      {list.map(({ habit, status }) => (
        <li key={habit.id} data-flip-id={habit.id}>
          <HabitCard
            habit={habit}
            status={status}
            today={today}
            onToggleDay={(date) => toggleDay(habit, status, date)}
            onEdit={() => setForm({ habit, initialValue: habit })}
            onSetPaused={(isPaused) => void store.setPaused(habit.id, isPaused)}
            onDelete={() => confirmDelete(habit)}
          />
        </li>
      ))}
    </ul>
  )


  return (
    <FlipList className="flex flex-col gap-6">
      <button
        type="button"
        onClick={() => openNewForm()}
        className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gold font-semibold text-night-950 transition-all hover:bg-gold-dark hover:shadow-lg hover:shadow-gold/30"
      >
        <PlusIcon />
        Thêm việc
      </button>

      {store.isLoading && <p className="py-12 text-center text-slate-500">Đang tải...</p>}

      {!store.isLoading && store.habits.length === 0 && store.meters.length === 0 && (
        <div className="py-8 text-center">
          <p className="text-lg font-semibold">Giữ phong độ mỗi ngày</p>
          <p className="mt-1 text-slate-500 dark:text-slate-400">Thêm việc cần lặp lại, tick mỗi lần làm để nối dài chuỗi. Thử một việc:</p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.name}
                type="button"
                onClick={() => openNewForm(suggestion)}
                className="h-11 rounded-full border border-slate-300 px-4 font-medium hover:border-gold hover:bg-gold/10 dark:border-night-700"
              >
                {suggestion.icon} {suggestion.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length > 0 && (
        <AllDoneStreak {...allDoneStreaks(store.habits, today)} totalCount={todayItems.length} doneCount={doneCount} />
      )}

      {todayItems.length > 0 && (
        <HabitSection title="Hôm nay" note={`${doneCount}/${todayItems.length}`} progress={doneCount / todayItems.length}>
          {renderCards(todayItems)}
        </HabitSection>
      )}

      {laterItems.length > 0 && <HabitSection title="Chưa tới hạn">{renderCards(laterItems)}</HabitSection>}

      {pausedItems.length > 0 && <HabitSection title="Đang tạm dừng">{renderCards(pausedItems)}</HabitSection>}

      {store.meters.map((meter) => (
        <MeterSection
          key={meter.id}
          meter={meter}
          store={store}
          today={today}
          onEdit={(habit) => setForm({ habit, initialValue: habit })}
          onDelete={confirmDelete}
          onDone={celebrateNewItem}
        />
      ))}

      {form && (
        <HabitFormDialog
          initialValue={form.initialValue}
          isEditing={form.habit !== null}
          meters={store.meters}
          today={today}
          onCreateMeter={store.createMeter}
          onSave={(input) => store.saveHabit(form.habit?.id ?? null, input)}
          onClose={() => setForm(null)}
        />
      )}
    </FlipList>
  )
}


interface HabitSectionProps {
  title: string
  note?: string

  /** 0–1, có giá trị thì hiện thanh tiến độ */
  progress?: number
  children: ReactNode
}


function HabitSection({ title, note, progress, children }: HabitSectionProps) {
  return (
    <section className="flex flex-col gap-3">
      <div data-flip-id={`title-${title}`} className="flex flex-col gap-3">
        <h2 className="flex items-baseline gap-2 text-lg font-bold">
          {title}
          {note && <span key={note} className="badge-bump text-base font-semibold text-gold-dark dark:text-gold">{note}</span>}
        </h2>

        {progress !== undefined && (
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-night-800" aria-hidden="true">
            <div className="bar-grow h-full rounded-full bg-gold transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>

      {children}
    </section>
  )
}
