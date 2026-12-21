import type { Theme } from '../hooks/useTheme'
import type { CurrentUser } from '../types/user'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'


interface AppHeaderProps {
  title: string
  user: CurrentUser
  theme: Theme
  onToggleTheme: () => void
  onSignOut: (everywhere: boolean) => void
}


export function AppHeader({ title, user, theme, onToggleTheme, onSignOut }: AppHeaderProps) {
  return (
    <header
      className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50/90 backdrop-blur dark:border-night-800 dark:bg-night-950/90"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex h-16 items-center gap-3 px-4 lg:px-8">
        <img src="/favicon.svg" alt="" className="size-8 lg:hidden" />

        <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <UserMenu user={user} onSignOut={onSignOut} />
      </div>
    </header>
  )
}
