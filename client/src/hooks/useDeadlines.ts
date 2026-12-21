import { useCallback, useEffect, useState } from 'react'
import * as deadlinesApi from '../api/deadlinesApi'
import { UnauthorizedError } from '../api/httpClient'
import type { Deadline, SaveDeadlineInput } from '../types/deadline'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'deadlines'


/**
 * Giữ danh sách deadline đang hoạt động + thùng rác, và các thao tác thêm/sửa/xóa.
 * Mỗi thao tác cập nhật danh sách tại chỗ, không tải lại toàn bộ.
 * Danh sách được lưu bản sao trên máy để mở app khi mất mạng vẫn xem được.
 */
export function useDeadlines(onUnauthorized: () => void) {
  const [cachedDeadlines] = useState(() => readCache<Deadline[]>(cacheKey))

  const [activeDeadlines, setActiveDeadlines] = useState<Deadline[]>(cachedDeadlines ?? [])
  const [trashedDeadlines, setTrashedDeadlines] = useState<Deadline[]>([])
  const [isLoading, setIsLoading] = useState(cachedDeadlines === null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  // Mỗi khi danh sách đổi thì lưu lại bản sao
  useEffect(() => {
    if (!isLoading) {
      writeCache(cacheKey, activeDeadlines)
    }
  }, [activeDeadlines, isLoading])


  /** Bọc mỗi lời gọi API: 401 thì báo đăng xuất, lỗi khác thì hiện thông báo. */
  const runSafely = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      try {
        setErrorMessage(null)
        return await action()
      } catch (error) {
        if (error instanceof UnauthorizedError) {
          onUnauthorized()
        } else {
          setErrorMessage((error as Error).message)
        }

        return undefined
      }
    },
    [onUnauthorized],
  )


  // ---------- Tải dữ liệu ----------

  const loadActive = useCallback(async () => {
    const deadlines = await runSafely(deadlinesApi.getActiveDeadlines)

    if (deadlines) {
      setActiveDeadlines(deadlines)
    }

    setIsLoading(false)
  }, [runSafely])


  const loadTrash = useCallback(async () => {
    const deadlines = await runSafely(deadlinesApi.getTrashedDeadlines)

    if (deadlines) {
      setTrashedDeadlines(deadlines)
    }
  }, [runSafely])


  useEffect(() => {
    void loadActive()
  }, [loadActive])


  // ---------- Hàm cập nhật danh sách tại chỗ ----------

  const replaceActive = (updated: Deadline) =>
    setActiveDeadlines((current) => current.map((item) => (item.id === updated.id ? updated : item)))

  const addActive = (added: Deadline) => setActiveDeadlines((current) => [...current, added])

  const removeFromActive = (id: string) =>
    setActiveDeadlines((current) => current.filter((item) => item.id !== id))

  const removeFromTrash = (id: string) =>
    setTrashedDeadlines((current) => current.filter((item) => item.id !== id))


  // ---------- Thao tác ----------

  const createDeadline = async (input: SaveDeadlineInput) => {
    const created = await runSafely(() => deadlinesApi.createDeadline(input))

    if (created) {
      addActive(created)
    }

    return created
  }


  const updateDeadline = async (id: string, input: SaveDeadlineInput) => {
    const updated = await runSafely(() => deadlinesApi.updateDeadline(id, input))

    if (updated) {
      replaceActive(updated)
    }

    return updated
  }


  /**
   * Đánh dấu xong / chưa xong.
   * Deadline lặp lại: đánh dấu xong thì backend trả về luôn kỳ tiếp theo, thêm vào danh sách.
   */
  /** Trả về true nếu vừa đánh dấu xong (để chạy hiệu ứng ăn mừng). */
  const toggleDone = async (deadline: Deadline): Promise<boolean> => {
    if (deadline.completedAt) {
      const reopened = await runSafely(() => deadlinesApi.reopenDeadline(deadline.id))

      if (reopened) {
        replaceActive(reopened)
      }

      return false
    }

    const result = await runSafely(() => deadlinesApi.completeDeadline(deadline.id))

    if (result) {
      replaceActive(result.deadline)

      if (result.nextOccurrence) {
        addActive(result.nextOccurrence)
      }
    }

    return result !== undefined
  }


  const toggleChecklistItem = async (deadline: Deadline, itemId: string) => {
    const updated = await runSafely(() => deadlinesApi.toggleChecklistItem(deadline.id, itemId))

    if (updated) {
      replaceActive(updated)
    }
  }


  const moveToTrash = async (id: string) => {
    const trashed = await runSafely(() => deadlinesApi.moveDeadlineToTrash(id))

    if (trashed) {
      removeFromActive(id)
      setTrashedDeadlines((current) => [trashed, ...current])
    }

    return trashed
  }


  const restore = async (id: string) => {
    const restored = await runSafely(() => deadlinesApi.restoreDeadline(id))

    if (restored) {
      removeFromTrash(id)
      addActive(restored)
    }

    return restored
  }


  const deletePermanently = async (id: string) => {
    const isDeleted = await runSafely(async () => {
      await deadlinesApi.deleteDeadlinePermanently(id)
      return true
    })

    if (isDeleted) {
      removeFromTrash(id)
    }
  }


  return {
    activeDeadlines,
    trashedDeadlines,
    isLoading,
    errorMessage,
    clearError: () => setErrorMessage(null),
    reloadActive: loadActive,
    loadTrash,
    createDeadline,
    updateDeadline,
    toggleDone,
    toggleChecklistItem,
    moveToTrash,
    restore,
    deletePermanently,
  }
}
