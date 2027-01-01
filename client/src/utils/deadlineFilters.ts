import { addDays, endOfDay } from 'date-fns'
import type { Deadline, DeadlineView, SortMode } from '../types/deadline'


/**
 * Lọc và sắp xếp danh sách theo tab đang xem.
 * - Tất cả: chưa xong lên trước, đã xong xuống cuối.
 * - Kiểm tra: bài kiểm tra chưa xong (gồm cả đã qua ngày mà chưa đánh dấu xong).
 * - Hôm nay: chưa xong, hạn trước cuối ngày hôm nay (gồm cả quá hạn).
 * - Tuần này: chưa xong, hạn trong 7 ngày tới (gồm cả quá hạn).
 */
export function filterDeadlines(
  allDeadlines: Deadline[],
  view: DeadlineView,
  now: Date,
  tagId: string | null = null,
  sortMode: SortMode = 'due',
): Deadline[] {
  // Đang lọc theo tag thì chỉ giữ deadline có tag đó
  const deadlines = tagId ? allDeadlines.filter((deadline) => deadline.tagId === tagId) : allDeadlines
  const notDone = deadlines.filter((deadline) => !deadline.completedAt)

  const sort = (items: Deadline[]) => sortDeadlines(items, sortMode)

  switch (view) {
    case 'all': {
      const done = deadlines.filter((deadline) => deadline.completedAt)

      return [...sort(notDone), ...sortByCompletedDate(done)]
    }

    case 'exams':
      return sort(notDone.filter((deadline) => deadline.kind === 'exam'))

    case 'today':
      return sort(notDone.filter((deadline) => dueBefore(deadline, endOfDay(now))))

    case 'week':
      return sort(notDone.filter((deadline) => dueBefore(deadline, endOfDay(addDays(now, 7)))))

    case 'trash':
      return deadlines

    // Các mục này có giao diện riêng, không dùng danh sách deadline
    case 'stats':
    case 'notes':
    case 'habits':
      return []
  }
}


/** Số nhỏ hiện trên từng nút menu: số việc chưa xong trong tab đó. */
export function countPerView(
  activeDeadlines: Deadline[],
  trashedCount: number,
  now: Date,
): Partial<Record<DeadlineView, number>> {
  return {
    all: activeDeadlines.filter((deadline) => !deadline.completedAt).length,
    exams: filterDeadlines(activeDeadlines, 'exams', now).length,
    today: filterDeadlines(activeDeadlines, 'today', now).length,
    week: filterDeadlines(activeDeadlines, 'week', now).length,
    trash: trashedCount,
  }
}


/** Số việc của từng tag, để hiện trong khung Môn học. Khóa null = tổng số. Việc đã xong không tính. */
export function countPerTag(items: { tagId: string | null; completedAt?: string | null }[]): Map<string | null, number> {
  const pending = items.filter((item) => !item.completedAt)
  const counts = new Map<string | null, number>([[null, pending.length]])

  for (const { tagId } of pending) {
    if (tagId) {
      counts.set(tagId, (counts.get(tagId) ?? 0) + 1)
    }
  }

  return counts
}


// ---------- Sắp xếp ----------

const priorityRank = { high: 0, normal: 1, low: 2 }


export function sortDeadlines(deadlines: Deadline[], sortMode: SortMode): Deadline[] {
  const byDue = (first: Deadline, second: Deadline) => first.dueAt.localeCompare(second.dueAt)
  const byPriority = (first: Deadline, second: Deadline) => priorityRank[first.priority] - priorityRank[second.priority]

  const compare: Record<SortMode, (first: Deadline, second: Deadline) => number> = {
    // Hạn gần nhất lên trước; cùng hạn thì ưu tiên cao lên trước
    due: (first, second) => byDue(first, second) || byPriority(first, second),

    // Ưu tiên cao lên trước; cùng mức ưu tiên thì hạn gần nhất lên trước
    priority: (first, second) => byPriority(first, second) || byDue(first, second),

    newest: (first, second) => second.createdAt.localeCompare(first.createdAt),

    title: (first, second) => first.title.localeCompare(second.title, 'vi'),
  }

  return [...deadlines].sort(compare[sortMode])
}


function dueBefore(deadline: Deadline, limit: Date): boolean {
  return new Date(deadline.dueAt) <= limit
}


function sortByCompletedDate(deadlines: Deadline[]): Deadline[] {
  return [...deadlines].sort((first, second) => (second.completedAt ?? '').localeCompare(first.completedAt ?? ''))
}
