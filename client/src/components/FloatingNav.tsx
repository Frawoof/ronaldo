import type { ComponentType, CSSProperties, SVGProps } from 'react'
import type { DeadlineView } from '../types/deadline'
import { viewLabels } from '../utils/viewLabels'
import { ChartIcon, ExamIcon, FlameIcon, ListIcon, NoteIcon, TodayIcon, TrashIcon, WeekIcon } from './icons'


interface NavItem {
  view: DeadlineView
  icon: ComponentType<SVGProps<SVGSVGElement>>

  /** Màu riêng của mục: tô icon và ô sáng khi đang chọn */
  color: string

  /** Chữ trên ô sáng: tối trên nền vàng, trắng trên nền đậm */
  activeTextColor: string

  /** Nền của số đếm: bản đậm của màu mục, để chữ số trắng luôn dễ đọc */
  badgeColor: string
}


const navItems: NavItem[] = [
  { view: 'all', icon: ListIcon, color: '#e8b931', activeTextColor: '#0b0f14', badgeColor: '#a16207' },
  { view: 'exams', icon: ExamIcon, color: '#f43f5e', activeTextColor: '#ffffff', badgeColor: '#be123c' },
  { view: 'today', icon: TodayIcon, color: '#f97316', activeTextColor: '#ffffff', badgeColor: '#c2410c' },
  { view: 'week', icon: WeekIcon, color: '#0ea5e9', activeTextColor: '#ffffff', badgeColor: '#0369a1' },
  { view: 'habits', icon: FlameIcon, color: '#22c55e', activeTextColor: '#0b0f14', badgeColor: '#15803d' },
  { view: 'notes', icon: NoteIcon, color: '#14b8a6', activeTextColor: '#0b0f14', badgeColor: '#0f766e' },
  { view: 'stats', icon: ChartIcon, color: '#8b5cf6', activeTextColor: '#ffffff', badgeColor: '#6d28d9' },
  { view: 'trash', icon: TrashIcon, color: '#64748b', activeTextColor: '#ffffff', badgeColor: '#475569' },
]

/** Điện thoại chỉ đủ chỗ cho 7 mục: Thùng rác chuyển vào menu ảnh đại diện (xem UserMenu) */
const phoneNavItems = navItems.filter((item) => item.view !== 'trash')

/** Chiều cao mỗi nút trong menu dọc (px), dùng để tính vị trí ô sáng trượt theo */
const verticalItemHeight = 64


interface FloatingNavProps {
  currentView: DeadlineView
  onChangeView: (view: DeadlineView) => void

  /** Số nhỏ trên từng mục (0 hoặc không có thì ẩn) */
  counts: Partial<Record<DeadlineView, number>>
}


/**
 * Menu nổi: cột dọc bên trái (thẳng hàng với logo) trên máy tính, thanh bo tròn dưới đáy trên điện thoại.
 * Mỗi mục một màu; ô sáng trượt mượt tới mục đang chọn và đổi sang màu của mục đó.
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

const indicatorTransition = 'transition-[transform,background-color,box-shadow] duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]'


function indicatorStyle(item: NavItem): CSSProperties {
  return {
    backgroundColor: item.color,
    boxShadow: `0 8px 24px -6px ${item.color}aa`,
  }
}


function VerticalNav({ currentView, onChangeView, counts }: FloatingNavProps) {
  const activeIndex = Math.max(navItems.findIndex((item) => item.view === currentView), 0)

  return (
    <nav
      aria-label="Chọn danh sách"
      className={`nav-in-left fixed left-8 top-24 z-30 hidden rounded-3xl p-2 lg:block ${glassPanel}`}
    >
      <div className="relative flex flex-col">
        {/* Ô sáng trượt theo mục đang chọn */}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 top-0 rounded-2xl ${indicatorTransition}`}
          style={{
            ...indicatorStyle(navItems[activeIndex]),
            height: verticalItemHeight,
            transform: `translateY(${activeIndex * verticalItemHeight}px)`,
          }}
        />

        {navItems.map((item, index) => (
          <NavButton
            key={item.view}
            item={item}
            isActive={index === activeIndex}
            count={counts[item.view] ?? 0}
            onClick={() => onChangeView(item.view)}
            className="w-20 rounded-2xl text-[11px]"
            style={{ height: verticalItemHeight }}
            iconSize={22}
            badgeClassName="right-3 top-1.5"
          />
        ))}
      </div>
    </nav>
  )
}


function BottomNav({ currentView, onChangeView, counts }: FloatingNavProps) {
  // -1 khi đang xem Thùng rác: không mục nào sáng
  const activeIndex = phoneNavItems.findIndex((item) => item.view === currentView)

  return (
    <nav
      aria-label="Chọn danh sách"
      className={`nav-in-bottom fixed inset-x-2 bottom-2 z-30 rounded-[28px] p-1.5 lg:hidden ${glassPanel}`}
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="relative grid grid-cols-7">
        {activeIndex >= 0 && (
          <span
            aria-hidden="true"
            className={`absolute inset-y-0 left-0 w-1/7 rounded-[22px] ${indicatorTransition}`}
            style={{ ...indicatorStyle(phoneNavItems[activeIndex]), transform: `translateX(${activeIndex * 100}%)` }}
          />
        )}

        {phoneNavItems.map((item, index) => (
          <NavButton
            key={item.view}
            item={item}
            isActive={index === activeIndex}
            count={counts[item.view] ?? 0}
            onClick={() => onChangeView(item.view)}
            className="h-14 rounded-[22px] text-[10px]"
            iconSize={20}
            badgeClassName="right-1 top-0"
          />
        ))}
      </div>
    </nav>
  )
}


interface NavButtonProps {
  item: NavItem
  isActive: boolean
  count: number
  onClick: () => void
  className: string
  style?: CSSProperties
  iconSize: number
  badgeClassName: string
}


function NavButton({ item, isActive, count, onClick, className, style, iconSize, badgeClassName }: NavButtonProps) {
  const Icon = item.icon

  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-label={count > 0 ? `${viewLabels[item.view]} (${count})` : viewLabels[item.view]}
      className={`group relative flex flex-col items-center justify-center gap-1 font-medium transition-colors duration-200 ${className} ${
        isActive
          ? ''
          : 'text-slate-500 hover:bg-[color-mix(in_srgb,var(--item-color)_16%,transparent)] hover:text-[var(--item-color)] dark:text-slate-400'
      }`}
      style={{ ...style, color: isActive ? item.activeTextColor : undefined, '--item-color': item.color } as CSSProperties}
    >
      {/* Icon mang màu riêng của mục, kể cả khi chưa chọn */}
      <Icon
        width={iconSize}
        height={iconSize}
        className="transition-transform duration-200 group-hover:scale-110"
        style={{ color: isActive ? item.activeTextColor : item.color }}
      />

      <span className="max-w-full truncate px-0.5">{viewLabels[item.view]}</span>

      {count > 0 && (
        <span
          key={count}
          className={`badge-bump absolute min-w-[18px] rounded-full px-1 text-center text-[11px] font-bold leading-[18px] text-white shadow ring-2 ring-white dark:ring-night-900 ${badgeClassName}`}
          style={{ backgroundColor: item.badgeColor }}
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  )
}
