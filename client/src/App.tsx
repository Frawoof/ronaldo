import { useCurrentUser } from './hooks/useCurrentUser'
import { useTheme } from './hooks/useTheme'
import { DeadlinesPage } from './pages/DeadlinesPage'
import { LoginPage } from './pages/LoginPage'


export default function App() {
  const { theme, toggleTheme } = useTheme()
  const { authState, reloadUser, signOut, markSignedOut } = useCurrentUser()


  switch (authState.status) {
    case 'loading':
      return <FullScreenMessage text="Đang tải..." />

    case 'signedOut':
      return <LoginPage />

    case 'error':
      return <FullScreenMessage text={authState.message} actionLabel="Thử lại" onAction={reloadUser} />

    case 'signedIn':
      return (
        <DeadlinesPage
          user={authState.user}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSignOut={(everywhere) => void signOut(everywhere)}
          onUnauthorized={markSignedOut}
        />
      )
  }
}


interface FullScreenMessageProps {
  text: string
  actionLabel?: string
  onAction?: () => void
}


function FullScreenMessage({ text, actionLabel, onAction }: FullScreenMessageProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
      <img src="/favicon.svg" alt="" className="size-16" />
      <p className="text-slate-500 dark:text-slate-400">{text}</p>

      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="h-11 rounded-lg bg-gold px-5 font-semibold text-night-950">
          {actionLabel}
        </button>
      )}
    </main>
  )
}
