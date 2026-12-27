import type { ReactNode } from 'react'
import type { Theme } from '../hooks/useTheme'
import type { CurrentUser } from '../types/user'
import { SettingsIcon } from './icons'
import { ThemeToggle } from './ThemeToggle'
import { UserMenu } from './UserMenu'


interface AppHeaderProps {
  title: string
  user: CurrentUser
  theme: Theme
  onToggleTheme: () => void
  onOpenSettings: () => void
  onOpenTrash: () => void
  trashedCount: number
  onSignOut: (everywhere: boolean) => void

  /** Logo hiện ở đầu thanh trên máy tính (điện thoại dùng logo nổi ở góc) */
  logo: ReactNode
}


export function AppHeader(props: AppHeaderProps) {
  const { title, user, theme, onToggleTheme, onOpenSettings, logo } = props

  return (
    <header
      className="sticky top-0 z-20 bg-slate-50/80 backdrop-blur-xl dark:bg-night-950/80"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* Máy tính: logo sát mép trái, các nút sát mép phải (thẳng hàng với menu dọc).
          Điện thoại: chừa chỗ bên trái cho logo nổi */}
      <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 pl-16 pr-3 lg:h-20 lg:max-w-none lg:gap-3 lg:px-8">
        <div className="hidden shrink-0 lg:block">{logo}</div>

        <h1
          key={title}
          className="card-enter flex-1 truncate bg-gradient-to-r from-gold via-orange-400 to-rose-400 bg-clip-text text-xl font-black text-transparent lg:text-3xl"
        >
          {title}
        </h1>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        <button
          type="button"
          onClick={onOpenSettings}
          className="grid size-11 place-items-center rounded-full text-slate-500 transition-all duration-150 hover:rotate-12 hover:bg-gold/15 hover:text-gold-dark dark:text-slate-400 dark:hover:text-gold"
          aria-label="Cài đặt"
          title="Cài đặt"
        >
          <SettingsIcon />
        </button>

        <UserMenu
          user={user}
          onOpenSettings={onOpenSettings}
          onOpenTrash={props.onOpenTrash}
          trashedCount={props.trashedCount}
          onSignOut={props.onSignOut}
        />
      </div>
    </header>
  )
}
