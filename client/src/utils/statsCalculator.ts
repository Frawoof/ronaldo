// Thống kê "kiểu cầu thủ" từ danh sách deadline (chưa xóa).
// Mỗi deadline đã kết thúc là một "trận":
//   - Thắng: đánh dấu xong trước hoặc đúng hạn
//   - Thua: xong sau hạn, hoặc đã quá hạn mà chưa xong

import { addDays, format, startOfDay } from 'date-fns'
import type { Deadline } from '../types/deadline'


export type MatchResult = 'win' | 'loss'


export interface HeatmapDay {
  /** "2026-12-21" */
  dateKey: string
  date: Date
  completedCount: number
  isFuture: boolean
}


export interface MonthStats {
  year: number

  /** 1–12 */
  month: number

  finishedCount: number
  onTimeCount: number
  isGoldenBall: boolean
}


export interface DeadlineStats {
  /** Số trận đã kết thúc: đã xong + quá hạn chưa xong */
  matchCount: number
  winCount: number

  /** Phần trăm thắng, null khi chưa có trận nào */
  winRate: number | null

  lateCompletedCount: number
  overdueOpenCount: number

  currentStreak: number
  bestStreak: number

  /** 10 trận gần nhất, cũ → mới */
  recentForm: MatchResult[]

  /** 16 tuần gần nhất, theo cột tuần (thứ Hai → Chủ nhật) */
  heatmapWeeks: HeatmapDay[][]

  /** 6 tháng gần nhất, cũ → mới */
  months: MonthStats[]
}


/** Tháng đạt "Quả bóng vàng": ít nhất 5 trận và thắng từ 90% trở lên */
export const goldenBallMinMatches = 5
export const goldenBallMinWinRate = 90

const heatmapWeekCount = 16
const recentFormSize = 10
const monthCount = 6


interface Match {
  time: Date
  result: MatchResult
}


export function calculateStats(deadlines: Deadline[], now: Date): DeadlineStats {
  const matches = collectMatches(deadlines, now)
  const winCount = matches.filter((match) => match.result === 'win').length

  const completed = deadlines.filter((deadline) => deadline.completedAt)


  return {
    matchCount: matches.length,
    winCount,
    winRate: matches.length > 0 ? Math.round((winCount / matches.length) * 100) : null,

    lateCompletedCount: completed.filter((deadline) => !isOnTime(deadline)).length,
    overdueOpenCount: deadlines.filter((deadline) => !deadline.completedAt && new Date(deadline.dueAt) < now).length,

    currentStreak: countCurrentStreak(matches),
    bestStreak: countBestStreak(matches),

    recentForm: matches.slice(-recentFormSize).map((match) => match.result),

    heatmapWeeks: buildHeatmap(completed, now),
    months: buildMonths(matches, now),
  }
}


// ---------- Trận đấu ----------

function isOnTime(deadline: Deadline): boolean {
  return deadline.completedAt !== null && new Date(deadline.completedAt) <= new Date(deadline.dueAt)
}


/** Các trận đã có kết quả, xếp theo thời gian cũ → mới. */
function collectMatches(deadlines: Deadline[], now: Date): Match[] {
  const matches: Match[] = []

  for (const deadline of deadlines) {
    if (deadline.completedAt) {
      matches.push({ time: new Date(deadline.completedAt), result: isOnTime(deadline) ? 'win' : 'loss' })
    } else if (new Date(deadline.dueAt) < now) {
      // Quá hạn mà chưa xong: tính là thua tại thời điểm hết hạn
      matches.push({ time: new Date(deadline.dueAt), result: 'loss' })
    }
  }

  return matches.sort((first, second) => first.time.getTime() - second.time.getTime())
}


/** Số trận thắng liên tiếp tính từ trận gần nhất trở về trước. */
function countCurrentStreak(matches: Match[]): number {
  let streak = 0

  for (let index = matches.length - 1; index >= 0 && matches[index].result === 'win'; index--) {
    streak++
  }

  return streak
}


function countBestStreak(matches: Match[]): number {
  let best = 0
  let running = 0

  for (const match of matches) {
    running = match.result === 'win' ? running + 1 : 0
    best = Math.max(best, running)
  }

  return best
}


// ---------- Biểu đồ nhiệt ----------

function buildHeatmap(completed: Deadline[], now: Date): HeatmapDay[][] {
  const countByDay = new Map<string, number>()

  for (const deadline of completed) {
    const dateKey = format(new Date(deadline.completedAt!), 'yyyy-MM-dd')
    countByDay.set(dateKey, (countByDay.get(dateKey) ?? 0) + 1)
  }


  // Cột cuối là tuần hiện tại; tuần bắt đầu từ thứ Hai
  const today = startOfDay(now)
  const daysSinceMonday = (today.getDay() + 6) % 7
  const firstMonday = addDays(today, -daysSinceMonday - (heatmapWeekCount - 1) * 7)

  const weeks: HeatmapDay[][] = []

  for (let week = 0; week < heatmapWeekCount; week++) {
    const days: HeatmapDay[] = []

    for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
      const date = addDays(firstMonday, week * 7 + dayOfWeek)
      const dateKey = format(date, 'yyyy-MM-dd')

      days.push({ dateKey, date, completedCount: countByDay.get(dateKey) ?? 0, isFuture: date > today })
    }

    weeks.push(days)
  }

  return weeks
}


// ---------- Theo tháng ----------

function buildMonths(matches: Match[], now: Date): MonthStats[] {
  const months: MonthStats[] = []

  for (let offset = monthCount - 1; offset >= 0; offset--) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const nextMonthStart = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1)

    const monthMatches = matches.filter((match) => match.time >= monthStart && match.time < nextMonthStart)
    const onTimeCount = monthMatches.filter((match) => match.result === 'win').length

    const winRate = monthMatches.length > 0 ? (onTimeCount / monthMatches.length) * 100 : 0

    months.push({
      year: monthStart.getFullYear(),
      month: monthStart.getMonth() + 1,
      finishedCount: monthMatches.length,
      onTimeCount,
      isGoldenBall: monthMatches.length >= goldenBallMinMatches && winRate >= goldenBallMinWinRate,
    })
  }

  return months
}
