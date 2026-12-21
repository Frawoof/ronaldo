import type { SaveTagInput, Tag } from '../types/tag'
import { request } from './httpClient'


const basePath = '/api/tags'


export function getTags(): Promise<Tag[]> {
  return request<Tag[]>('GET', basePath)
}


export function createTag(input: SaveTagInput): Promise<Tag> {
  return request<Tag>('POST', basePath, input)
}


export function updateTag(id: string, input: SaveTagInput): Promise<Tag> {
  return request<Tag>('PUT', `${basePath}/${id}`, input)
}


export function deleteTag(id: string): Promise<void> {
  return request<void>('DELETE', `${basePath}/${id}`)
}
