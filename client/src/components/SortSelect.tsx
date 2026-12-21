import type { SortMode } from '../types/deadline'
import { sortOptions } from '../utils/deadlineOptions'


interface SortSelectProps {
  value: SortMode
  onChange: (value: SortMode) => void
}


/** Chọn cách sắp xếp danh sách. */
export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <label className="flex shrink-0 items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
      <span className="hidden sm:inline">Sắp xếp</span>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value as SortMode)}
        aria-label="Sắp xếp"
        className="h-9 rounded-full border border-slate-300 bg-white px-3 pr-8 font-medium text-slate-700 outline-none transition-colors hover:border-gold/60 focus:border-gold dark:border-night-700 dark:bg-night-900 dark:text-slate-200"
      >
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}
