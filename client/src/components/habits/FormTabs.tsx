import { useState, type CSSProperties, type ReactNode } from 'react'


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

  const activeIndex = tabs.findIndex((item) => item.value === tab)

  const openTab = (value: FormTab) => {
    setTab(value)
    localStorage.setItem(storageKey, value)
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Phong độ" className="relative grid grid-cols-2 rounded-2xl bg-slate-200/70 p-1 dark:bg-night-800">
        {/* Ô sáng trượt theo tab đang mở */}
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white shadow transition-transform duration-300 ease-[cubic-bezier(0.3,1.2,0.5,1)] motion-reduce:transition-none dark:bg-night-900"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />

        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={item.value === tab}
            onClick={() => openTab(item.value)}
            className={`relative h-10 rounded-xl font-semibold transition-colors ${
              item.value === tab ? '' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            {item.label}
            {item.value === 'workouts' && hasPendingWorkout && (
              <span className="ml-2 inline-block size-2 rounded-full bg-gold align-middle" title="Hôm nay có buổi tập" />
            )}
          </button>
        ))}
      </div>

      <div key={tab} className="tab-in" style={{ '--tab-from': tab === 'habits' ? '-24px' : '24px' } as CSSProperties}>
        {tab === 'habits' ? habits : workouts}
      </div>
    </div>
  )
}
