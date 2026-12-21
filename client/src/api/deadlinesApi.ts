import type { CompleteDeadlineResult, Deadline, SaveDeadlineInput } from '../types/deadline'
import { request } from './httpClient'


const basePath = '/api/deadlines'


export function getActiveDeadlines(): Promise<Deadline[]> {
  return request<Deadline[]>('GET', basePath)
}


export function getTrashedDeadlines(): Promise<Deadline[]> {
  return request<Deadline[]>('GET', `${basePath}?trash=true`)
}


export function createDeadline(input: SaveDeadlineInput): Promise<Deadline> {
  return request<Deadline>('POST', basePath, input)
}


export function updateDeadline(id: string, input: SaveDeadlineInput): Promise<Deadline> {
  return request<Deadline>('PUT', `${basePath}/${id}`, input)
}


export function completeDeadline(id: string): Promise<CompleteDeadlineResult> {
  return request<CompleteDeadlineResult>('POST', `${basePath}/${id}/complete`)
}


export function reopenDeadline(id: string): Promise<Deadline> {
  return request<Deadline>('POST', `${basePath}/${id}/reopen`)
}


export function toggleChecklistItem(deadlineId: string, itemId: string): Promise<Deadline> {
  return request<Deadline>('POST', `${basePath}/${deadlineId}/checklist/${itemId}/toggle`)
}


export function moveDeadlineToTrash(id: string): Promise<Deadline> {
  return request<Deadline>('DELETE', `${basePath}/${id}`)
}


export function restoreDeadline(id: string): Promise<Deadline> {
  return request<Deadline>('POST', `${basePath}/${id}/restore`)
}


export function deleteDeadlinePermanently(id: string): Promise<void> {
  return request<void>('DELETE', `${basePath}/${id}/permanent`)
}
