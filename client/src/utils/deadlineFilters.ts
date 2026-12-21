import { addDays, endOfDay } from 'date-fns'
import type { Deadline, DeadlineView } from '../types/deadline'


/**
 * Lọc và sắp xếp danh sách theo tab đang xem.
 * - Hôm nay: chưa xong, hạn trước cuối ngày hôm nay (gồm cả quá hạn).
 * - Tuần này: chưa xong, hạn trong 7 ngày tới (gồm cả quá hạn).
 * - Tất cả: chưa xong lên trước theo hạn gần nhất, đã xong xuống cuối.
 */
export function filterDeadlines(deadlines: Deadline[], view: DeadlineView, now: Date): Deadline[] {
  const notDone = deadlines.filter((deadline) => !deadline.completedAt)

  switch (view) {
    case 'today':
      return sortByDueDate(notDone.filter((deadline) => dueBefore(deadline, endOfDay(now))))

    case 'week':
      return sortByDueDate(notDone.filter((deadline) => dueBefore(deadline, endOfDay(addDays(now, 7)))))

    case 'all': {
      const done = deadlines.filter((deadline) => deadline.completedAt)

      return [...sortByDueDate(notDone), ...sortByCompletedDate(done)]
    }

    case 'trash':
      return deadlines
  }
}


/** Số deadline chưa xong cần làm hôm nay, hiện trên tab. */
export function countDueToday(deadlines: Deadline[], now: Date): number {
  return filterDeadlines(deadlines, 'today', now).length
}


function dueBefore(deadline: Deadline, limit: Date): boolean {
  return new Date(deadline.dueAt) <= limit
}


function sortByDueDate(deadlines: Deadline[]): Deadline[] {
  return [...deadlines].sort((first, second) => first.dueAt.localeCompare(second.dueAt))
}


function sortByCompletedDate(deadlines: Deadline[]): Deadline[] {
  return [...deadlines].sort((first, second) =>
    (second.completedAt ?? '').localeCompare(first.completedAt ?? ''),
  )
}
