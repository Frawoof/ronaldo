import type { CurrentUser } from '../types/user'
import { request } from './httpClient'


/** Trang đăng nhập Google do backend xử lý (không phải API, nên mở bằng chuyển trang). */
export const loginUrl = '/login'


export function getCurrentUser(): Promise<CurrentUser> {
  return request<CurrentUser>('GET', '/api/auth/me')
}


export function logout(): Promise<void> {
  return request<void>('POST', '/api/auth/logout')
}


export function logoutEverywhere(): Promise<void> {
  return request<void>('POST', '/api/auth/logout-everywhere')
}
