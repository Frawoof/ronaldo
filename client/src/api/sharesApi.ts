import type { ShareRecipient, SharedDeadline } from '../types/share'
import { request } from './httpClient'


export function getShareRecipients(deadlineId: string): Promise<ShareRecipient[]> {
  return request<ShareRecipient[]>('GET', `/api/deadlines/${deadlineId}/shares`)
}


export function addShareRecipient(deadlineId: string, email: string): Promise<ShareRecipient[]> {
  return request<ShareRecipient[]>('POST', `/api/deadlines/${deadlineId}/shares`, { email })
}


export function removeShareRecipient(deadlineId: string, userId: string): Promise<ShareRecipient[]> {
  return request<ShareRecipient[]>('DELETE', `/api/deadlines/${deadlineId}/shares/${userId}`)
}


export function getSharedWithMe(): Promise<SharedDeadline[]> {
  return request<SharedDeadline[]>('GET', '/api/shared-with-me')
}


export function leaveSharedDeadline(deadlineId: string): Promise<void> {
  return request<void>('DELETE', `/api/shared-with-me/${deadlineId}`)
}
