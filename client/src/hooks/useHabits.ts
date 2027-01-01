import { useCallback, useEffect, useState } from 'react'
import * as habitsApi from '../api/habitsApi'
import * as metersApi from '../api/metersApi'
import { UnauthorizedError } from '../api/httpClient'
import type { Habit, SaveHabitInput } from '../types/habit'
import type { CreateMeterInput, Meter } from '../types/meter'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'habits'
const metersCacheKey = 'meters'


/** Bản sao lưu trên máy từ trước khi có việc theo số thì thiếu các trường này. */
function readCachedHabits(): Habit[] | null {
  const defaults = { meterId: null, everyAmount: 0, everyMonths: null, startValue: 0, meterChecks: [] }

  return readCache<Habit[]>(cacheKey)?.map((habit) => ({ ...defaults, ...habit })) ?? null
}


/** Các việc trong mục Phong độ, và đồng hồ (số km của xe) cho việc theo số. */
export function useHabits(onUnauthorized: () => void) {
  const [cachedHabits] = useState(readCachedHabits)
  const [habits, setHabits] = useState<Habit[]>(cachedHabits ?? [])
  const [meters, setMeters] = useState<Meter[]>(() => readCache<Meter[]>(metersCacheKey) ?? [])
  const [isLoading, setIsLoading] = useState(cachedHabits === null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  useEffect(() => {
    if (!isLoading) {
      writeCache(cacheKey, habits)
      writeCache(metersCacheKey, meters)
    }
  }, [habits, meters, isLoading])


  const reloadHabits = useCallback(async () => {
    try {
      const [loadedHabits, loadedMeters] = await Promise.all([habitsApi.getHabits(), metersApi.getMeters()])

      setHabits(loadedHabits)
      setMeters(loadedMeters)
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
    upsertHabit(saved)
    void reloadMeters(input)

    return true
  }


  const upsertHabit = (saved: Habit) => {
    setHabits((current) =>
      current.some((habit) => habit.id === saved.id)
        ? current.map((habit) => (habit.id === saved.id ? saved : habit))
        : [...current, saved],
    )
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


  // ---------- Đồng hồ và việc theo số ----------

  /** Lần làm gần nhất nhập lúc tạo việc cũng là một số của đồng hồ, nên đồng hồ đổi theo. */
  const reloadMeters = async (input: Pick<SaveHabitInput, 'schedule'>) => {
    if (input.schedule !== 'meter') return

    const loaded = await runSafely(metersApi.getMeters)

    if (loaded) setMeters(loaded)
  }


  const replaceMeter = (updated: Meter) => {
    setMeters((current) => current.map((meter) => (meter.id === updated.id ? updated : meter)))
  }


  /** Lỗi hiện ngay trong ô đang nhập chứ không hiện trên đầu trang. Trả về lời báo lỗi, null = được. */
  const runInDialog = async (action: () => Promise<void>): Promise<string | null> => {
    try {
      await action()

      return null
    } catch (error) {
      if (error instanceof UnauthorizedError) onUnauthorized()

      return (error as Error).message
    }
  }


  const createMeter = async (input: CreateMeterInput): Promise<Meter> => {
    const created = await metersApi.createMeter(input)
    setMeters((current) => [...current.filter((meter) => meter.id !== created.id), created])

    return created
  }


  const saveReading = (id: string, date: string, value: number) =>
    runInDialog(async () => replaceMeter(await metersApi.saveReading(id, date, value)))


  const deleteReading = async (id: string, date: string): Promise<void> => {
    const updated = await runSafely(() => metersApi.deleteReading(id, date))

    if (updated) replaceMeter(updated)
  }


  const checkAtValue = (habitId: string, date: string, value: number) =>
    runInDialog(async () => {
      replaceHabit(await metersApi.checkHabitAtValue(habitId, date, value))
      setMeters(await metersApi.getMeters())
    })


  const deleteMeterCheck = async (habitId: string, date: string): Promise<void> => {
    const updated = await runSafely(() => metersApi.deleteMeterCheck(habitId, date))

    if (updated) replaceHabit(updated)
  }


  const deleteMeter = async (id: string): Promise<void> => {
    const isDeleted = await runSafely(async () => {
      await metersApi.deleteMeter(id)
      return true
    })

    if (isDeleted) {
      setMeters((current) => current.filter((meter) => meter.id !== id))
      setHabits((current) => current.filter((habit) => habit.meterId !== id))
    }
  }


  return {
    habits,
    meters,
    isLoading,
    errorMessage,
    clearError: () => setErrorMessage(null),
    reloadHabits,
    toggleCheck,
    saveHabit,
    setPaused,
    deleteHabit,
    createMeter,
    saveReading,
    deleteReading,
    checkAtValue,
    deleteMeterCheck,
    deleteMeter,
  }
}


export type HabitStore = ReturnType<typeof useHabits>
