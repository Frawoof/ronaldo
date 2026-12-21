import { useCallback, useEffect, useState } from 'react'
import { getCurrentUser, logout, logoutEverywhere } from '../api/authApi'
import { UnauthorizedError } from '../api/httpClient'
import type { CurrentUser } from '../types/user'


type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; user: CurrentUser }
  | { status: 'error'; message: string }


/**
 * Hỏi backend xem đã đăng nhập chưa (GET /api/auth/me).
 */
export function useCurrentUser() {
  const [authState, setAuthState] = useState<AuthState>({ status: 'loading' })


  const loadUser = useCallback(async () => {
    try {
      const user = await getCurrentUser()
      setAuthState({ status: 'signedIn', user })
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        setAuthState({ status: 'signedOut' })
      } else {
        setAuthState({ status: 'error', message: (error as Error).message })
      }
    }
  }, [])


  useEffect(() => {
    void loadUser()
  }, [loadUser])


  const signOut = useCallback(async (everywhere = false) => {
    await (everywhere ? logoutEverywhere() : logout())

    // Hiện service worker chỉ cache giao diện, không cache dữ liệu deadline.
    // Khi làm offline (v2) phải xóa IndexedDB ở đây.

    setAuthState({ status: 'signedOut' })
  }, [])


  /** Gọi khi một API báo 401 giữa chừng (phiên hết hạn). */
  const markSignedOut = useCallback(() => setAuthState({ status: 'signedOut' }), [])


  return { authState, reloadUser: loadUser, signOut, markSignedOut }
}
