import type { DeadlineView } from '../types/deadline'
import { viewLabels } from '../utils/viewLabels'

const viewOrder: DeadlineView[] = ['today', 'week', 'all', 'stats', 'trash']


interface ViewTabsProps {
  currentView: DeadlineView
  onChangeView: (view: DeadlineView) => void
  todayCount: number

  /** "bottom": thanh dưới đáy trên điện thoại. "side": cột bên trái trên máy tính. */
  layout: 'bottom' | 'side'
}


export function ViewTabs({ currentView, onChangeView, todayCount, layout }: ViewTabsProps) {
  const isBottom = layout === 'bottom'

  const containerClass = isBottom
    ? 'fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-slate-50/95 backdrop-blur lg:hidden dark:border-night-800 dark:bg-night-950/95'
    : 'hidden lg:flex lg:flex-col lg:gap-1'


  return (
    <nav
      className={containerClass}
      style={isBottom ? { paddingBottom: 'env(safe-area-inset-bottom)' } : undefined}
      aria-label="Chọn danh sách"
    >
      {viewOrder.map((view) => {
        const isActive = view === currentView
        const showBadge = view === 'today' && todayCount > 0

        const buttonClass = isBottom
          ? `relative flex h-16 items-center justify-center text-sm ${isActive ? 'text-gold' : 'text-slate-500 dark:text-slate-400'}`
          : `flex h-11 items-center justify-between rounded-lg px-4 text-left ${isActive ? 'bg-gold/15 font-semibold text-gold-dark dark:text-gold' : 'text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-night-800'}`

        return (
          <button
            key={view}
            type="button"
            onClick={() => onChangeView(view)}
            className={buttonClass}
            aria-current={isActive ? 'page' : undefined}
          >
            <span>{viewLabels[view]}</span>

            {showBadge && (
              <span
                className={`min-w-5 rounded-full bg-red-500 px-1.5 text-center text-xs font-semibold leading-5 text-white ${isBottom ? 'absolute right-1 top-1.5' : ''}`}
              >
                {todayCount}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}
