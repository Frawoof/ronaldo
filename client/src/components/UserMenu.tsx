import { useEffect, useRef, useState } from 'react'
import type { CurrentUser } from '../types/user'


interface UserMenuProps {
  user: CurrentUser
  onOpenSettings: () => void

  /** Chỉ hiện trên điện thoại; máy tính đã có Thùng rác trong menu dọc */
  onOpenTrash: () => void
  trashedCount: number
  onSignOut: (everywhere: boolean) => void
}


export function UserMenu({ user, onOpenSettings, onOpenTrash, trashedCount, onSignOut }: UserMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const displayName = user.name ?? user.email ?? 'Bạn'
  const initial = displayName.charAt(0).toUpperCase()


  // Bấm ra ngoài menu thì đóng menu
  useEffect(() => {
    if (!isOpen) return

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', closeOnOutsideClick)

    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [isOpen])


  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className="grid size-11 place-items-center rounded-full"
        aria-label="Tài khoản"
        aria-expanded={isOpen}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt="" className="size-9 rounded-full" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-9 place-items-center rounded-full bg-gold font-semibold text-night-950">
            {initial}
          </span>
        )}
      </button>


      {isOpen && (
        <div className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-night-700 dark:bg-night-900">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-night-700">
            <p className="truncate font-medium">{displayName}</p>
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setIsOpen(false)
              onOpenSettings()
            }}
            className="block w-full px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-night-800"
          >
            Cài đặt
          </button>

          <button
            type="button"
            onClick={() => {
              setIsOpen(false)
              onOpenTrash()
            }}
            className="block w-full px-4 py-3 text-left hover:bg-slate-100 lg:hidden dark:hover:bg-night-800"
          >
            Thùng rác{trashedCount > 0 && ` (${trashedCount})`}
          </button>

          <button
            type="button"
            onClick={() => onSignOut(false)}
            className="block w-full px-4 py-3 text-left hover:bg-slate-100 dark:hover:bg-night-800"
          >
            Đăng xuất
          </button>

          <button
            type="button"
            onClick={() => onSignOut(true)}
            className="block w-full px-4 py-3 text-left text-red-600 hover:bg-slate-100 dark:text-red-400 dark:hover:bg-night-800"
          >
            Đăng xuất khỏi mọi thiết bị
          </button>
        </div>
      )}
    </div>
  )
}
