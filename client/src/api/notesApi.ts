import type { SaveNoteInput, SubjectNote } from '../types/note'
import { request } from './httpClient'


const basePath = '/api/notes'


export function getNotes(): Promise<SubjectNote[]> {
  return request<SubjectNote[]>('GET', basePath)
}


export function getTrashedNotes(): Promise<SubjectNote[]> {
  return request<SubjectNote[]>('GET', `${basePath}?trash=true`)
}


export function createNote(input: SaveNoteInput): Promise<SubjectNote> {
  return request<SubjectNote>('POST', basePath, input)
}


export function updateNote(id: string, input: SaveNoteInput): Promise<SubjectNote> {
  return request<SubjectNote>('PUT', `${basePath}/${id}`, input)
}


export function pinNote(id: string, isPinned: boolean): Promise<SubjectNote> {
  return request<SubjectNote>('PUT', `${basePath}/${id}/pin`, { isPinned })
}


export function reorderNotes(noteIds: string[]): Promise<void> {
  return request<void>('PUT', `${basePath}/order`, { noteIds })
}


export function deleteNote(id: string): Promise<SubjectNote> {
  return request<SubjectNote>('DELETE', `${basePath}/${id}`)
}


export function restoreNote(id: string): Promise<SubjectNote> {
  return request<SubjectNote>('POST', `${basePath}/${id}/restore`)
}


export function deleteNotePermanently(id: string): Promise<void> {
  return request<void>('DELETE', `${basePath}/${id}/permanent`)
}


export function uploadNoteFile(noteId: string, file: File): Promise<SubjectNote> {
  return request<SubjectNote>('POST', `${basePath}/${noteId}/files?name=${encodeURIComponent(file.name)}`, file)
}


export function deleteNoteFile(noteId: string, fileId: string): Promise<SubjectNote> {
  return request<SubjectNote>('DELETE', `${basePath}/${noteId}/files/${fileId}`)
}
