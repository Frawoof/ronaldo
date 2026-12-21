import { useCallback, useEffect, useState } from 'react'
import * as deadlinesApi from '../api/deadlinesApi'
import { UnauthorizedError } from '../api/httpClient'
import type { Deadline, SaveDeadlineInput } from '../types/deadline'


/**
 * Giữ danh sách deadline đang hoạt động + thùng rác, và các thao tác thêm/sửa/xóa.
 * Mỗi thao tác cập nhật danh sách tại chỗ, không tải lại toàn bộ.
 */
export function useDeadlines(onUnauthorized: () => void) {
  const [activeDeadlines, setActiveDeadlines] = useState<Deadline[]>([])
  const [trashedDeadlines, setTrashedDeadlines] = useState<Deadline[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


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

  const removeFromActive = (id: string) =>
    setActiveDeadlines((current) => current.filter((item) => item.id !== id))

  const removeFromTrash = (id: string) =>
    setTrashedDeadlines((current) => current.filter((item) => item.id !== id))


  // ---------- Thao tác ----------

  const createDeadline = async (input: SaveDeadlineInput) => {
    const created = await runSafely(() => deadlinesApi.createDeadline(input))

    if (created) {
      setActiveDeadlines((current) => [...current, created])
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


  const toggleDone = async (deadline: Deadline) => {
    const toggle = deadline.completedAt ? deadlinesApi.reopenDeadline : deadlinesApi.completeDeadline
    const updated = await runSafely(() => toggle(deadline.id))

    if (updated) {
      replaceActive(updated)
    }

    return updated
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
      setActiveDeadlines((current) => [...current, restored])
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
    loadTrash,
    createDeadline,
    updateDeadline,
    toggleDone,
    moveToTrash,
    restore,
    deletePermanently,
  }
}
