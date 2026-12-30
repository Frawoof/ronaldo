import { describe, expect, it } from 'vitest'
import type { Deadline } from '../types/deadline'
import { countPerTag, countPerView, filterDeadlines, sortDeadlines } from './deadlineFilters'


const now = new Date(2026, 11, 21, 10, 0)

function deadline(id: string, dueInHours: number, extra: Partial<Deadline> = {}): Deadline {
  const dueAt = new Date(now.getTime() + dueInHours * 3600_000).toISOString()

  return {
    id,
    title: id,
    dueAt,
    note: null,
    link: null,
    priority: 'normal',
    kind: 'assignment',
    tagId: null,
    recurrence: 'none',
    reminderOffsetsMinutes: [],
    checklist: [],
    completedAt: null,
    deletedAt: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    ...extra,
  }
}


describe('sắp xếp', () => {
  const items = [
    deadline('Bài C', 48, { priority: 'high', createdAt: '2026-12-20T00:00:00Z' }),
    deadline('Bài A', 5, { priority: 'low', createdAt: '2026-12-21T00:00:00Z' }),
    deadline('Bài B', 24, { createdAt: '2026-12-19T00:00:00Z' }),
  ]

  const order = (mode: Parameters<typeof sortDeadlines>[1]) => sortDeadlines(items, mode).map((item) => item.id)

  it('gần hạn nhất', () => expect(order('due')).toEqual(['Bài A', 'Bài B', 'Bài C']))
  it('quan trọng nhất, rồi gần hạn nhất', () => expect(order('priority')).toEqual(['Bài C', 'Bài B', 'Bài A']))
  it('mới thêm', () => expect(order('newest')).toEqual(['Bài A', 'Bài C', 'Bài B']))
  it('tên A → Z', () => expect(order('title')).toEqual(['Bài A', 'Bài B', 'Bài C']))
})


describe('tab Kiểm tra và số đếm', () => {
  const items = [
    deadline('Thi giữa kỳ', 72, { kind: 'exam' }),
    deadline('Kiểm tra 15 phút', 3, { kind: 'exam' }),
    deadline('Thi đã xong', -5, { kind: 'exam', completedAt: now.toISOString() }),
    deadline('Báo cáo', 2),
  ]

  it('chỉ hiện bài kiểm tra chưa xong', () => {
    expect(filterDeadlines(items, 'exams', now).map((item) => item.id)).toEqual(['Kiểm tra 15 phút', 'Thi giữa kỳ'])
  })

  it('đếm cho từng tab', () => {
    expect(countPerView(items, 4, now)).toEqual({ all: 3, exams: 2, today: 2, week: 3, trash: 4 })
  })
})


describe('đếm theo tag', () => {
  it('chỉ tính việc chưa xong, khóa null là tổng số', () => {
    const counts = countPerTag([
      deadline('a', 1, { tagId: 'csdl' }),
      deadline('b', 2, { tagId: 'csdl' }),
      deadline('c', 3, { tagId: 'csdl', completedAt: now.toISOString() }),
      deadline('d', 4),
    ])

    expect(counts.get('csdl')).toBe(2)
    expect(counts.get(null)).toBe(3)
    expect(counts.get('toan')).toBeUndefined()
  })
})
