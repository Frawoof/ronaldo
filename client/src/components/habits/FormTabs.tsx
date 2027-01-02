import { useState, type ReactNode } from 'react'


type FormTab = 'habits' | 'workouts'

interface FormTabsProps {
  habits: ReactNode
  workouts: ReactNode

  /** Hôm nay còn buổi tập chưa ghi */
  hasPendingWorkout: boolean
}


const storageKey = 'ronaldo.formTab'

const tabs: { value: FormTab; label: string }[] = [
  { value: 'habits', label: 'Việc' },
  { value: 'workouts', label: 'Thể dục' },
]


/** Hai tab của mục Phong độ; nhớ tab mở lần trước. */
export function FormTabs({ habits, workouts, hasPendingWorkout }: FormTabsProps) {
  const [tab, setTab] = useState<FormTab>(() => (localStorage.getItem(storageKey) === 'workouts' ? 'workouts' : 'habits'))

  const openTab = (value: FormTab) => {
    setTab(value)
    localStorage.setItem(storageKey, value)
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Phong độ" className="grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1 dark:bg-night-800">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={item.value === tab}
            onClick={() => openTab(item.value)}
            className={`h-10 rounded-xl font-semibold transition-colors ${
              item.value === tab ? 'bg-white shadow dark:bg-night-900' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
            {item.value === 'workouts' && hasPendingWorkout && (
              <span className="ml-2 inline-block size-2 rounded-full bg-gold align-middle" title="Hôm nay có buổi tập" />
            )}
          </button>
        ))}
      </div>

      {tab === 'habits' ? habits : workouts}
    </div>
  )
}
