import type { ComponentType, SVGProps } from 'react'
import type { DeadlineView } from '../types/deadline'
import { viewLabels } from '../utils/viewLabels'
import { ChartIcon, ListIcon, TodayIcon, TrashIcon, WeekIcon } from './icons'


const navItems: { view: DeadlineView; icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { view: 'today', icon: TodayIcon },
  { view: 'week', icon: WeekIcon },
  { view: 'all', icon: ListIcon },
  { view: 'stats', icon: ChartIcon },
  { view: 'trash', icon: TrashIcon },
]

/** Chiều cao mỗi nút trong menu dọc (px), dùng để tính vị trí ô sáng trượt theo */
const verticalItemHeight = 64


interface FloatingNavProps {
  currentView: DeadlineView
  onChangeView: (view: DeadlineView) => void
  todayCount: number
}


/**
 * Menu nổi: cột dọc bên trái trên máy tính, thanh bo tròn dưới đáy trên điện thoại.
 * Ô sáng màu vàng trượt mượt tới mục đang chọn.
 */
export function FloatingNav(props: FloatingNavProps) {
  return (
    <>
      <VerticalNav {...props} />
      <BottomNav {...props} />
    </>
  )
}


const glassPanel =
  'border border-white/40 bg-white/75 shadow-2xl shadow-black/10 backdrop-blur-xl dark:border-white/10 dark:bg-night-900/75 dark:shadow-black/50'


function VerticalNav({ currentView, onChangeView, todayCount }: FloatingNavProps) {
  const activeIndex = navItems.findIndex((item) => item.view === currentView)

  return (
    <nav
      aria-label="Chọn danh sách"
      className={`nav-in-left fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 rounded-3xl p-2 lg:block ${glassPanel}`}
    >
      <div className="relative flex flex-col">
        {/* Ô sáng trượt theo mục đang chọn */}
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 rounded-2xl bg-gold shadow-lg shadow-gold/30 transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
          style={{ height: verticalItemHeight, transform: `translateY(${activeIndex * verticalItemHeight}px)` }}
        />

        {navItems.map(({ view, icon: Icon }) => {
          const isActive = view === currentView

          return (
            <button
              key={view}
              type="button"
              onClick={() => onChangeView(view)}
              aria-current={isActive ? 'page' : undefined}
              className={`group relative flex w-20 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium transition-colors ${
                isActive ? 'text-night-950' : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
              style={{ height: verticalItemHeight }}
            >
              <Icon width={22} height={22} className="transition-transform duration-200 group-hover:scale-110" />
              {viewLabels[view]}

              {view === 'today' && todayCount > 0 && <CountBadge count={todayCount} className="right-3 top-1.5" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}


function BottomNav({ currentView, onChangeView, todayCount }: FloatingNavProps) {
  const activeIndex = navItems.findIndex((item) => item.view === currentView)

  return (
    <nav
      aria-label="Chọn danh sách"
      className={`nav-in-bottom fixed inset-x-3 bottom-3 z-30 rounded-full p-1.5 lg:hidden ${glassPanel}`}
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="relative grid grid-cols-5">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1/5 rounded-full bg-gold shadow-lg shadow-gold/30 transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />

        {navItems.map(({ view, icon: Icon }) => {
          const isActive = view === currentView

          return (
            <button
              key={view}
              type="button"
              onClick={() => onChangeView(view)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium transition-colors ${
                isActive ? 'text-night-950' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon width={20} height={20} />
              <span className="max-w-full truncate px-1">{viewLabels[view]}</span>

              {view === 'today' && todayCount > 0 && <CountBadge count={todayCount} className="right-2 top-0.5" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}


function CountBadge({ count, className }: { count: number; className: string }) {
  return (
    <span
      className={`absolute min-w-5 rounded-full bg-red-500 px-1.5 text-center text-[11px] font-bold leading-5 text-white ring-2 ring-white dark:ring-night-900 ${className}`}
    >
      {count}
    </span>
  )
}
