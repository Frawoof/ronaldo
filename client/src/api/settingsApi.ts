import type { UserSettings } from '../types/settings'
import { request } from './httpClient'


export function getSettings(): Promise<UserSettings> {
  return request<UserSettings>('GET', '/api/settings')
}


export function saveSettings(settings: UserSettings): Promise<UserSettings> {
  return request<UserSettings>('PUT', '/api/settings', settings)
}
