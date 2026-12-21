interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}


/** Công tắc bật/tắt màu vàng, thay cho ô checkbox mặc định của trình duyệt. */
export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200 ${
        checked ? 'bg-gradient-to-r from-gold to-orange-400 shadow-md shadow-gold/30' : 'bg-slate-300 dark:bg-night-700'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 size-6 rounded-full bg-white shadow transition-transform duration-200 ease-[cubic-bezier(0.3,1.4,0.5,1)] ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}
