interface ChipOption<TValue> {
  value: TValue
  label: string
}


interface ChipGroupProps<TValue> {
  options: ChipOption<TValue>[]
  isSelected: (value: TValue) => boolean
  onToggle: (value: TValue) => void
  ariaLabel: string
}


/**
 * Hàng nút dạng "viên thuốc" để chọn. Dùng cho mức ưu tiên (chọn 1),
 * mốc nhắc (chọn nhiều), kiểu lặp lại (chọn 1).
 */
export function ChipGroup<TValue extends string | number>({ options, isSelected, onToggle, ariaLabel }: ChipGroupProps<TValue>) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const selected = isSelected(option.value)

        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onToggle(option.value)}
            aria-pressed={selected}
            className={`h-9 rounded-full border px-3 text-sm font-medium transition-colors ${
              selected
                ? 'border-gold bg-gold/15 text-gold-dark dark:text-gold'
                : 'border-slate-300 text-slate-600 hover:border-gold/60 hover:bg-gold/10 hover:text-gold-dark dark:border-night-700 dark:text-slate-300 dark:hover:text-gold'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
