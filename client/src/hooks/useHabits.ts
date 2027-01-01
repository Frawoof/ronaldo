import { useCallback, useEffect, useState } from 'react'
import * as habitsApi from '../api/habitsApi'
import { UnauthorizedError } from '../api/httpClient'
import type { Habit, SaveHabitInput } from '../types/habit'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'habits'


/** Các việc trong mục Phong độ. */
export function useHabits(onUnauthorized: () => void) {
  const [cachedHabits] = useState(() => readCache<Habit[]>(cacheKey))
  const [habits, setHabits] = useState<Habit[]>(cachedHabits ?? [])
  const [isLoading, setIsLoading] = useState(cachedHabits === null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  useEffect(() => {
    if (!isLoading) {
      writeCache(cacheKey, habits)
    }
  }, [habits, isLoading])


  const reloadHabits = useCallback(async () => {
    try {
      setHabits(await habitsApi.getHabits())
    } catch {
      // Mất mạng: giữ bản sao cũ
    }

    setIsLoading(false)
  }, [])


  useEffect(() => {
    void reloadHabits()
  }, [reloadHabits])


  const runSafely = async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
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
  }


  const replaceHabit = (updated: Habit) => {
    setHabits((current) => current.map((habit) => (habit.id === updated.id ? updated : habit)))
  }


  const setDates = (id: string, change: (dates: string[]) => string[]) => {
    setHabits((current) =>
      current.map((habit) => (habit.id === id ? { ...habit, checkedDates: change(habit.checkedDates) } : habit)),
    )
  }


  /** Đổi ngay trên màn hình rồi mới lưu; lưu lỗi thì trả ngày đó về như cũ. */
  const toggleCheck = async (habit: Habit, date: string): Promise<boolean> => {
    const isChecked = !habit.checkedDates.includes(date)
    const apply = (isOn: boolean) =>
      setDates(habit.id, (dates) => (isOn ? [...new Set([...dates, date])].sort() : dates.filter((item) => item !== date)))

    apply(isChecked)

    const updated = await runSafely(() => habitsApi.setHabitCheck(habit.id, date, isChecked))

    if (!updated) apply(!isChecked)

    return updated !== undefined
  }


  const saveHabit = async (id: string | null, input: SaveHabitInput): Promise<boolean> => {
    const saved = await runSafely(() => (id ? habitsApi.updateHabit(id, input) : habitsApi.createHabit(input)))

    if (!saved) return false

    // Tin đồng bộ từ server có thể đã tải việc mới này về trước
    setHabits((current) =>
      current.some((habit) => habit.id === saved.id)
        ? current.map((habit) => (habit.id === saved.id ? saved : habit))
        : [...current, saved],
    )

    return true
  }


  const setPaused = async (id: string, isPaused: boolean): Promise<void> => {
    const updated = await runSafely(() => habitsApi.pauseHabit(id, isPaused))

    if (updated) replaceHabit(updated)
  }


  const deleteHabit = async (id: string): Promise<void> => {
    const isDeleted = await runSafely(async () => {
      await habitsApi.deleteHabit(id)
      return true
    })

    if (isDeleted) setHabits((current) => current.filter((habit) => habit.id !== id))
  }


  return {
    habits,
    isLoading,
    errorMessage,
    clearError: () => setErrorMessage(null),
    reloadHabits,
    toggleCheck,
    saveHabit,
    setPaused,
    deleteHabit,
  }
}


export type HabitStore = ReturnType<typeof useHabits>
