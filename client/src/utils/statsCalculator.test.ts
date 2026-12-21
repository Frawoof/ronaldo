import { describe, expect, it } from 'vitest'
import type { Deadline } from '../types/deadline'
import { calculateStats } from './statsCalculator'


const now = new Date(2026, 11, 21, 10, 0)

let nextId = 0

/** Deadline hạn vào `due`, xong lúc `completed` (null = chưa xong) */
function deadline(due: Date, completed: Date | null): Deadline {
  nextId++

  return {
    id: String(nextId),
    title: `Deadline ${nextId}`,
    dueAt: due.toISOString(),
    note: null,
    link: null,
    priority: 'normal',
    kind: 'assignment',
    tagId: null,
    recurrence: 'none',
    reminderOffsetsMinutes: [],
    checklist: [],
    completedAt: completed?.toISOString() ?? null,
    deletedAt: null,
    createdAt: due.toISOString(),
    updatedAt: due.toISOString(),
  }
}

const day = (dayOfMonth: number, hour = 12, month = 12) => new Date(2026, month - 1, dayOfMonth, hour)


describe('calculateStats', () => {
  it('chưa có gì thì tỉ lệ là null', () => {
    const stats = calculateStats([], now)

    expect(stats.matchCount).toBe(0)
    expect(stats.winRate).toBeNull()
    expect(stats.currentStreak).toBe(0)
  })

  it('đúng hạn là thắng, trễ hạn và quá hạn chưa xong là thua', () => {
    const stats = calculateStats(
      [
        deadline(day(10), day(9)), // thắng
        deadline(day(12), day(13)), // thua: xong trễ
        deadline(day(20), null), // thua: quá hạn chưa xong
        deadline(day(25), null), // chưa tới hạn: chưa tính
      ],
      now,
    )

    expect(stats.matchCount).toBe(3)
    expect(stats.winCount).toBe(1)
    expect(stats.winRate).toBe(33)
    expect(stats.lateCompletedCount).toBe(1)
    expect(stats.overdueOpenCount).toBe(1)
  })

  it('chuỗi thắng hiện tại và kỷ lục', () => {
    const stats = calculateStats(
      [
        deadline(day(1), day(1, 8)),
        deadline(day(2), day(2, 8)),
        deadline(day(3), day(3, 8)),
        deadline(day(4), day(5)), // thua
        deadline(day(6), day(6, 8)),
        deadline(day(7), day(7, 8)),
      ],
      now,
    )

    expect(stats.bestStreak).toBe(3)
    expect(stats.currentStreak).toBe(2)
    expect(stats.recentForm).toEqual(['win', 'win', 'win', 'loss', 'win', 'win'])
  })

  it('quá hạn chưa xong làm đứt chuỗi', () => {
    const stats = calculateStats([deadline(day(1), day(1, 8)), deadline(day(20), null)], now)

    expect(stats.currentStreak).toBe(0)
  })

  it('biểu đồ nhiệt 16 tuần, cột cuối chứa hôm nay', () => {
    const stats = calculateStats([deadline(day(21, 20), day(21, 9)), deadline(day(22), day(21, 9, 12))], now)

    expect(stats.heatmapWeeks).toHaveLength(16)
    expect(stats.heatmapWeeks.every((week) => week.length === 7)).toBe(true)

    const lastWeek = stats.heatmapWeeks[15]
    expect(lastWeek[0].dateKey).toBe('2026-12-21') // thứ Hai
    expect(lastWeek[0].completedCount).toBe(2)
    expect(lastWeek[1].isFuture).toBe(true)
  })

  it('quả bóng vàng: ít nhất 5 trận, thắng từ 90%', () => {
    const fiveWinsInNovember = [1, 2, 3, 4, 5].map((dayOfMonth) =>
      deadline(day(dayOfMonth, 12, 11), day(dayOfMonth, 8, 11)),
    )

    const stats = calculateStats(fiveWinsInNovember, now)
    const november = stats.months.find((month) => month.month === 11)!
    const december = stats.months.find((month) => month.month === 12)!

    expect(stats.months).toHaveLength(6)
    expect(november.isGoldenBall).toBe(true)
    expect(december.isGoldenBall).toBe(false)
  })
})
