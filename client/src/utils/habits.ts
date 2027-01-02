// Tính chuỗi và ngày tới hạn của các việc trong mục Phong độ.
// Quy tắc "hôm nay có phải làm không" cũng có ở backend (HabitCalendar.cs) để gửi lời nhắc:
// đổi ở đây thì đổi cả bên đó.

import type { Habit } from '../types/habit'


/** Việc mỗi N ngày: làm trễ chừng này ngày vẫn giữ chuỗi */
export const intervalGraceDays = 1

/** Được tick bù mấy ngày trước (khớp với HabitEndpoints.cs) */
export const editableDays = 7

const millisecondsPerDay = 86_400_000


export interface HabitStatus {
  isPaused: boolean
  isDoneToday: boolean

  /** Hôm nay phải làm (kể cả đã làm xong) */
  isForToday: boolean

  /** Còn mấy ngày tới lần sau; số âm = đã trễ. Null khi đang tạm dừng. */
  daysLeft: number | null

  streak: number
  bestStreak: number
}


// ---------- Ngày ----------
// Tính trên "số ngày" (1, 2, 3...) để không vướng múi giờ

export function toDayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / millisecondsPerDay)
}


export function toDateText(dayNumber: number): string {
  return new Date(dayNumber * millisecondsPerDay).toISOString().slice(0, 10)
}


/** Ngày hôm nay trên máy của người dùng. */
export function localDateText(now: Date): string {
  return toDateText(Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / millisecondsPerDay))
}


/** 0 = Chủ nhật. Ngày số 0 (01/01/1970) là thứ Năm. */
export function weekdayOf(dayNumber: number): number {
  return (((dayNumber + 4) % 7) + 7) % 7
}


export function isPausedOn(habit: Habit, day: number): boolean {
  return habit.pauses.some(
    (pause) => day >= toDayNumber(pause.from) && (pause.resumedOn === null || day < toDayNumber(pause.resumedOn)),
  )
}


/** Ngày bắt đầu tính: ngày đã chọn, hoặc sớm hơn nếu có tick bù cho ngày trước đó. */
function firstCountedDay(habit: Habit): number {
  const startDay = toDayNumber(habit.startDate)

  return habit.checkedDates.length > 0 ? Math.min(startDay, toDayNumber(habit.checkedDates[0])) : startDay
}


/** Việc theo ngày; việc theo số thì xem utils/meters.ts. */
export const isDayHabit = (habit: Habit) => habit.schedule !== 'meter'


/** Ngày này theo lịch có phải làm không. Chỉ có nghĩa với việc theo thứ trong tuần. */
export function isScheduledOn(habit: Habit, day: number): boolean {
  return day >= firstCountedDay(habit) && habit.weekdays.includes(weekdayOf(day)) && !isPausedOn(habit, day)
}


// ---------- Trạng thái ----------

export function habitStatus(habit: Habit, todayText: string): HabitStatus {
  const today = toDayNumber(todayText)
  const checkedDays = habit.checkedDates.map(toDayNumber).filter((day) => day <= today)

  const isPaused = isPausedOn(habit, today)
  const isDoneToday = checkedDays.at(-1) === today

  const { streak, bestStreak } =
    habit.schedule === 'weekdays' ? weekdayStreaks(habit, checkedDays, today) : intervalStreaks(habit, checkedDays, today)

  const daysLeft = isPaused ? null : findNextDay(habit, checkedDays, today, isDoneToday) - today

  return {
    isPaused,
    isDoneToday,
    isForToday: isDoneToday || (daysLeft !== null && daysLeft <= 0),
    daysLeft,
    streak,
    bestStreak,
  }
}


function findNextDay(habit: Habit, checkedDays: number[], today: number, isDoneToday: boolean): number {
  const start = toDayNumber(habit.startDate)

  if (habit.schedule === 'weekdays') {
    let day = Math.max(isDoneToday ? today + 1 : today, start)

    while (!habit.weekdays.includes(weekdayOf(day))) day++

    return day
  }

  const lastDay = checkedDays.at(-1)

  return lastDay === undefined ? start : addActiveDays(habit, lastDay, today)
}


/** Cộng thêm intervalDays ngày, không đếm các ngày tạm dừng. Hôm nay không tạm dừng nên luôn có kết quả. */
function addActiveDays(habit: Habit, from: number, today: number): number {
  let day = from
  let counted = 0

  while (counted < habit.intervalDays) {
    day++

    if (day > today || !isPausedOn(habit, day)) counted++
  }

  return day
}


/** Đi qua từng ngày phải làm: tick thì cộng, bỏ thì về 0. Hôm nay chưa tick thì chưa tính là bỏ. */
function weekdayStreaks(habit: Habit, checkedDays: number[], today: number) {
  const checked = new Set(checkedDays)
  let streak = 0
  let bestStreak = 0

  for (let day = firstCountedDay(habit); day <= today; day++) {
    if (checked.has(day)) {
      streak++
      bestStreak = Math.max(bestStreak, streak)
    } else if (day < today && isScheduledOn(habit, day)) {
      streak = 0
    }
  }

  return { streak, bestStreak }
}


/** Mỗi lần làm đúng hạn (trễ tối đa 1 ngày) thì chuỗi cộng 1. */
function intervalStreaks(habit: Habit, checkedDays: number[], today: number) {
  const allowedGap = habit.intervalDays + intervalGraceDays

  let streak = 0
  let bestStreak = 0
  let previousDay: number | null = null

  for (const day of checkedDays) {
    const isOnTime = previousDay !== null && countActiveDays(habit, previousDay, day) <= allowedGap

    streak = isOnTime ? streak + 1 : 1
    bestStreak = Math.max(bestStreak, streak)
    previousDay = day
  }

  if (previousDay !== null && countActiveDays(habit, previousDay, today) > allowedGap) {
    streak = 0
  }

  return { streak, bestStreak }
}


function countActiveDays(habit: Habit, from: number, to: number): number {
  let count = 0

  for (let day = from + 1; day <= to; day++) {
    if (!isPausedOn(habit, day)) count++
  }

  return count
}


/**
 * Số ngày liên tiếp làm xong hết mọi việc của ngày đó (đúng bằng danh sách "Hôm nay" lúc ấy).
 * Ngày không có việc nào: không cộng, không đứt. Hôm nay chưa xong thì chưa tính là đứt.
 */
export function allDoneStreaks(habits: Habit[], todayText: string): { streak: number; bestStreak: number } {
  const today = toDayNumber(todayText)

  const items = habits.filter(isDayHabit).map((habit) => ({
    habit,
    checkedDays: new Set(habit.checkedDates.map(toDayNumber)),
    lastCheckedDay: null as number | null,
  }))

  let streak = 0
  let bestStreak = 0

  for (let day = Math.min(today, ...habits.filter(isDayHabit).map(firstCountedDay)); day <= today; day++) {
    let doneCount = 0
    let missedCount = 0

    for (const item of items) {
      if (item.checkedDays.has(day)) {
        item.lastCheckedDay = day
        doneCount++
      } else if (!isPausedOn(item.habit, day)) {
        const lastDays = item.lastCheckedDay === null ? [] : [item.lastCheckedDay]

        if (findNextDay(item.habit, lastDays, day, false) <= day) missedCount++
      }
    }

    if (missedCount === 0 && doneCount > 0) streak++
    else if (missedCount > 0 && day < today) streak = 0

    bestStreak = Math.max(bestStreak, streak)
  }

  return { streak, bestStreak }
}


// ---------- Chữ hiển thị ----------

const weekdayLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/** Thứ Hai đứng đầu tuần */
export const weekdayOptions = [1, 2, 3, 4, 5, 6, 0].map((value) => ({ value, label: weekdayLabels[value] }))


export function describeSchedule(habit: Pick<Habit, 'schedule' | 'weekdays' | 'intervalDays'>): string {
  if (habit.schedule === 'interval') return `${habit.intervalDays} ngày một lần`

  if (habit.weekdays.length === 7) return 'Hằng ngày'

  return weekdayOptions.filter((option) => habit.weekdays.includes(option.value)).map((option) => option.label).join(', ')
}


export function describeDue(status: HabitStatus): string {
  if (status.isPaused) return 'Đang tạm dừng'
  if (status.isDoneToday) return 'Xong hôm nay'

  const daysLeft = status.daysLeft ?? 0

  if (daysLeft === 1) return 'Ngày mai'
  if (daysLeft > 1) return `Còn ${daysLeft} ngày`
  if (daysLeft === 0) return 'Hôm nay'

  return status.streak > 0 ? `Trễ ${-daysLeft} ngày, làm hôm nay vẫn giữ chuỗi` : `Trễ ${-daysLeft} ngày`
}


/** "ngày" với việc theo thứ, "lần" với việc mỗi N ngày */
export function streakUnit(habit: Pick<Habit, 'schedule'>): string {
  return habit.schedule === 'weekdays' ? 'ngày' : 'lần'
}


/** 480 → "08:00" */
export function minutesToTime(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}


export function timeToMinutes(time: string): number | null {
  const [hours, minutes] = time.split(':').map(Number)

  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : null
}
