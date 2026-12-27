import type { Deadline } from '../types/deadline'
import type { NoteSortMode, SubjectNote } from '../types/note'
import type { Tag } from '../types/tag'
import { toSearchable } from './quickAddParser'


/** Id của nhóm "Chung": note không thuộc môn nào. */
export const generalSubjectId = 'general'


/** Một môn trong mục Ghi chú: các note của môn + note viết trong deadline của môn đó. */
export interface Subject {
  id: string

  /** null = nhóm "Chung" */
  tag: Tag | null

  notes: SubjectNote[]
  deadlinesWithNote: Deadline[]
}


/** Gom note theo môn: các môn theo thứ tự của danh sách tag, nhóm "Chung" nằm cuối. */
export function groupBySubject(tags: Tag[], notes: SubjectNote[], deadlines: Deadline[]): Subject[] {
  const deadlinesWithNote = deadlines.filter((deadline) => deadline.note)
  const tagIds = new Set(tags.map((tag) => tag.id))

  // Tag vừa bị xóa mà note chưa tải lại kịp thì cũng tính là "Chung", để note không biến mất
  const isGeneral = (item: { tagId: string | null }) => item.tagId === null || !tagIds.has(item.tagId)

  const subjects: Subject[] = tags.map((tag) => ({
    id: tag.id,
    tag,
    notes: notes.filter((note) => note.tagId === tag.id),
    deadlinesWithNote: deadlinesWithNote.filter((deadline) => deadline.tagId === tag.id),
  }))

  subjects.push({
    id: generalSubjectId,
    tag: null,
    notes: notes.filter(isGeneral),
    deadlinesWithNote: deadlinesWithNote.filter(isGeneral),
  })

  return subjects
}


/** Dòng đại diện cho note: tiêu đề, không có thì lấy dòng đầu của nội dung. */
export function noteHeading(note: SubjectNote): string {
  return note.title || note.content.split('\n')[0]
}


/** Note ghim luôn đứng đầu, rồi tới cách sắp xếp đang chọn. */
export function sortNotes(notes: SubjectNote[], sortMode: NoteSortMode): SubjectNote[] {
  const byRecent = (first: SubjectNote, second: SubjectNote) => second.updatedAt.localeCompare(first.updatedAt)

  const compare: Record<NoteSortMode, (first: SubjectNote, second: SubjectNote) => number> = {
    recent: byRecent,

    // numeric: "Chương 2" đứng trước "Chương 10"
    title: (first, second) => noteHeading(first).localeCompare(noteHeading(second), 'vi', { numeric: true }),

    manual: (first, second) => first.sortOrder - second.sortOrder || byRecent(first, second),
  }

  return [...notes].sort(
    (first, second) => Number(second.isPinned) - Number(first.isPinned) || compare[sortMode](first, second),
  )
}


/** Note đã ghim của một môn, để hiện trong chi tiết deadline của môn đó. */
export function pinnedNotesOf(tag: Tag | null, notes: SubjectNote[], sortMode: NoteSortMode): SubjectNote[] {
  // Deadline không gắn môn thì không hiện gì (note ghim ở nhóm "Chung" không liên quan tới nó)
  if (!tag) return []

  return sortNotes(
    notes.filter((note) => note.isPinned && note.tagId === tag.id),
    sortMode,
  )
}


/**
 * Đúng khi mọi từ cần tìm đều có mặt ở một trong các đoạn chữ (thứ tự nào cũng được).
 * Không phân biệt dấu và chữ hoa: gõ "tinh diem" vẫn ra "Tính điểm".
 */
export function matchesSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
  const toPlain = (text: string) => toSearchable(text.normalize('NFC'))
  const haystack = toPlain(texts.filter(Boolean).join('\n'))

  return toPlain(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word))
}


/** Chuyển một phần tử từ vị trí này sang vị trí khác. */
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)

  return next
}
