// Tính việc theo số (thay dầu mỗi 2000 km...). Quy tắc "tới mốc chưa" cũng có ở backend
// (MeterCalculator.cs) để gửi lời nhắc: đổi ở đây thì đổi cả bên đó.

import { addMonths, format } from 'date-fns'
import type { Habit } from '../types/habit'
import type { Meter } from '../types/meter'
import { toDateText, toDayNumber } from './habits'


/** Làm trễ không quá 10% thì vẫn tính là đúng hạn */
const lateTolerance = 0.1


export interface MeterTaskStatus {
  /** due = đã tới mốc; maybe = đoán là đã tới, cần xem đồng hồ; ok = chưa tới */
  state: 'ok' | 'maybe' | 'due'
  text: string

  /** 0–1, đã dùng bao nhiêu phần của một kỳ */
  progress: number
  streak: number
}


/** Số đoán cho hôm nay: số ghi gần nhất cộng phần đã đi thêm từ đó. */
export function estimateValue(meter: Meter, today: string): number {
  const latest = meter.readings[meter.readings.length - 1]
  const daysSince = Math.max(0, toDayNumber(today) - toDayNumber(latest.date))

  return latest.value + Math.floor((meter.perDay ?? 0) * daysSince)
}


export function meterTaskStatus(habit: Habit, meter: Meter, today: string): MeterTaskStatus {
  const last = habit.meterChecks.at(-1) ?? { date: habit.startDate, value: habit.startValue }
  const latestValue = meter.readings[meter.readings.length - 1].value
  const estimated = estimateValue(meter, today)
  const dueValue = last.value + habit.everyAmount

  const dueDateByMonths = habit.everyMonths === null ? null : addMonthsText(last.date, habit.everyMonths)
  const progress = Math.min(Math.max((estimated - last.value) / habit.everyAmount, 0), 1)
  const streak = countOnTime(habit)

  if (latestValue >= dueValue) {
    const over = latestValue - dueValue

    return { state: 'due', text: over === 0 ? 'Tới mốc rồi' : `Quá ${formatValue(over)} ${meter.unit}`, progress: 1, streak }
  }

  if (dueDateByMonths !== null && today >= dueDateByMonths) {
    return { state: 'due', text: `Đã ${habit.everyMonths} tháng kể từ lần trước`, progress: 1, streak }
  }

  if (estimated >= dueValue) {
    return { state: 'maybe', text: 'Có thể đã tới mốc, cập nhật số để biết chắc', progress: 1, streak }
  }

  // Tới mốc theo số hay theo tháng, ngày nào đến trước thì báo ngày đó
  const dueDateByValue =
    meter.perDay === null ? null : toDateText(toDayNumber(today) + Math.ceil((dueValue - estimated) / meter.perDay))

  const dueDate = [dueDateByValue, dueDateByMonths].filter((date) => date !== null).sort()[0]
  const isEstimate = estimated > latestValue

  return {
    state: 'ok',
    text: `Còn ${isEstimate ? 'khoảng ' : ''}${formatValue(dueValue - estimated)} ${meter.unit}${dueDate ? ` · chừng ${formatDate(dueDate)}` : ''}`,
    progress,
    streak,
  }
}


/** Số lần liên tiếp làm đúng hạn, tính từ lần gần nhất trở về trước. */
function countOnTime(habit: Habit): number {
  const history = [{ date: habit.startDate, value: habit.startValue }, ...habit.meterChecks]
  let streak = 0

  for (let index = history.length - 1; index > 0; index--) {
    const isOnTime = history[index].value - history[index - 1].value <= habit.everyAmount * (1 + lateTolerance)

    if (!isOnTime) break

    streak++
  }

  return streak
}


export function describeMeterSchedule(habit: Habit, unit: string): string {
  const months = habit.everyMonths === null ? '' : ` hoặc ${habit.everyMonths} tháng`

  return `Mỗi ${formatValue(habit.everyAmount)} ${unit}${months}`
}


/** 12340 → "12.340" */
export function formatValue(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}


/** "12.340", "12 340" → 12340. Trả về null nếu không phải số nguyên. */
export function parseValue(text: string): number | null {
  const digits = text.replace(/[\s.,]/g, '')

  return /^\d{1,8}$/.test(digits) ? Number(digits) : null
}


/** "2027-02-20" → "20/02/2027" */
export function formatDate(date: string): string {
  return date.split('-').reverse().join('/')
}


function addMonthsText(date: string, months: number): string {
  const [year, month, day] = date.split('-').map(Number)

  return format(addMonths(new Date(year, month - 1, day), months), 'yyyy-MM-dd')
}
