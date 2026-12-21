import type { Theme } from '../hooks/useTheme'
import { MoonIcon, SunIcon } from './icons'


interface ThemeToggleProps {
  theme: Theme
  onToggle: () => void
}


export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      onClick={onToggle}
      className="grid size-11 place-items-center rounded-full text-slate-500 hover:bg-slate-200 dark:text-slate-400 dark:hover:bg-night-800"
      aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      title={isDark ? 'Giao diện sáng' : 'Giao diện tối'}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
