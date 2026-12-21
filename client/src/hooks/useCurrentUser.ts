import { useCallback, useEffect, useState } from 'react'
import { getCurrentUser, logout, logoutEverywhere } from '../api/authApi'
import { UnauthorizedError } from '../api/httpClient'
import type { CurrentUser } from '../types/user'
import { clearAllCaches } from '../utils/offlineCache'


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

    // Xóa bản sao dữ liệu trên máy, để người sau dùng chung máy không thấy gì
    clearAllCaches()

    setAuthState({ status: 'signedOut' })
  }, [])


  /** Gọi khi một API báo 401 giữa chừng (phiên hết hạn). */
  const markSignedOut = useCallback(() => setAuthState({ status: 'signedOut' }), [])


  return { authState, reloadUser: loadUser, signOut, markSignedOut }
}
