import { useCallback, useEffect, useState } from 'react'
import * as tagsApi from '../api/tagsApi'
import type { SaveGradesInput, SaveTagInput, Tag } from '../types/tag'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'tags'


/** Bản sao lưu trên máy từ trước khi có bảng điểm thì thiếu hai trường này. */
function readCachedTags(): Tag[] {
  const cachedTags = readCache<Tag[]>(cacheKey) ?? []

  return cachedTags.map((tag) => ({ ...tag, grades: tag.grades ?? [], targetScore: tag.targetScore ?? null }))
}


/**
 * Danh sách tag / môn học của người dùng.
 * Lỗi được trả về cho nơi gọi tự hiển thị (form, cài đặt).
 */
export function useTags() {
  const [tags, setTags] = useState<Tag[]>(readCachedTags)


  const saveTags = (nextTags: Tag[]) => {
    const sorted = [...nextTags].sort((first, second) => first.name.localeCompare(second.name, 'vi'))

    setTags(sorted)
    writeCache(cacheKey, sorted)
  }


  const reloadTags = useCallback(async () => {
    try {
      const loaded = await tagsApi.getTags()
      setTags(loaded)
      writeCache(cacheKey, loaded)
    } catch {
      // Mất mạng: giữ bản sao cũ
    }
  }, [])


  useEffect(() => {
    void reloadTags()
  }, [reloadTags])


  const createTag = async (input: SaveTagInput): Promise<Tag> => {
    const created = await tagsApi.createTag(input)
    saveTags([...tags, created])

    return created
  }


  const updateTag = async (id: string, input: SaveTagInput): Promise<Tag> => {
    const updated = await tagsApi.updateTag(id, input)
    saveTags(tags.map((tag) => (tag.id === id ? updated : tag)))

    return updated
  }


  const saveGrades = async (id: string, input: SaveGradesInput): Promise<Tag> => {
    const updated = await tagsApi.saveGrades(id, input)
    saveTags(tags.map((tag) => (tag.id === id ? updated : tag)))

    return updated
  }


  const deleteTag = async (id: string): Promise<void> => {
    await tagsApi.deleteTag(id)
    saveTags(tags.filter((tag) => tag.id !== id))
  }


  const findTag = (id: string | null) => tags.find((tag) => tag.id === id) ?? null


  return { tags, reloadTags, createTag, updateTag, saveGrades, deleteTag, findTag }
}
