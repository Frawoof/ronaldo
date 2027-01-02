import { useCallback, useEffect, useState } from 'react'
import { UnauthorizedError } from '../api/httpClient'
import * as workoutsApi from '../api/workoutsApi'
import type { SavePlanInput, SaveSessionInput, WorkoutData } from '../types/workout'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'workouts'
const emptyData: WorkoutData = { plan: null, workouts: [], sessions: [] }


/** Dữ liệu tab Thể dục: lịch tập, các buổi, các lần đã tập. */
export function useWorkouts(onUnauthorized: () => void) {
  const [cachedData] = useState(() => readCache<WorkoutData>(cacheKey))
  const [data, setData] = useState<WorkoutData>(cachedData ?? emptyData)
  const [isLoading, setIsLoading] = useState(cachedData === null)


  const applyData = useCallback((loaded: WorkoutData) => {
    setData(loaded)
    writeCache(cacheKey, loaded)
  }, [])


  const reloadWorkouts = useCallback(async () => {
    try {
      applyData(await workoutsApi.getWorkoutData())
    } catch {
      // Mất mạng: giữ bản sao cũ
    }

    setIsLoading(false)
  }, [applyData])


  useEffect(() => {
    void reloadWorkouts()
  }, [reloadWorkouts])


  /** Chạy một thao tác ghi. Trả về lời báo lỗi để nơi gọi tự hiện, null = được. */
  const run = async (action: () => Promise<WorkoutData>): Promise<string | null> => {
    try {
      applyData(await action())

      return null
    } catch (error) {
      if (error instanceof UnauthorizedError) onUnauthorized()

      return (error as Error).message
    }
  }


  return {
    data,
    isLoading,
    reloadWorkouts,
    savePlan: (input: SavePlanInput) => run(() => workoutsApi.savePlan(input)),
    setPaused: (isPaused: boolean) => run(() => workoutsApi.pausePlan(isPaused)),
    setTodaySkipped: (isSkipped: boolean) => run(() => workoutsApi.setTodaySkipped(isSkipped)),
    saveSession: (date: string, input: SaveSessionInput) => run(() => workoutsApi.saveSession(date, input)),
    deleteSession: (date: string) => run(() => workoutsApi.deleteSession(date)),
  }
}


export type WorkoutStore = ReturnType<typeof useWorkouts>
