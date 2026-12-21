import { useCallback, useEffect, useMemo, useState } from 'react'
import * as sharesApi from '../api/sharesApi'
import type { SharedDeadline } from '../types/share'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'sharedDeadlines'


/** Deadline người khác chia sẻ cho mình. */
export function useSharedDeadlines() {
  const [sharedDeadlines, setSharedDeadlines] = useState<SharedDeadline[]>(
    () => readCache<SharedDeadline[]>(cacheKey) ?? [],
  )


  const reloadShared = useCallback(async () => {
    try {
      const loaded = await sharesApi.getSharedWithMe()
      setSharedDeadlines(loaded)
      writeCache(cacheKey, loaded)
    } catch {
      // Mất mạng: giữ bản sao cũ
    }
  }, [])


  useEffect(() => {
    void reloadShared()
  }, [reloadShared])


  const leave = async (deadlineId: string) => {
    await sharesApi.leaveSharedDeadline(deadlineId)

    const remaining = sharedDeadlines.filter((shared) => shared.deadline.id !== deadlineId)
    setSharedDeadlines(remaining)
    writeCache(cacheKey, remaining)
  }


  /** id deadline → tên người chia sẻ */
  const ownerNameById = useMemo(
    () => new Map(sharedDeadlines.map((shared) => [shared.deadline.id, shared.ownerName])),
    [sharedDeadlines],
  )


  return { sharedDeadlines, ownerNameById, reloadShared, leave }
}
