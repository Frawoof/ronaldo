import { describe, expect, it } from 'vitest'
import type { Deadline } from '../types/deadline'
import type { SubjectNote } from '../types/note'
import type { Tag } from '../types/tag'
import { generalSubjectId, groupBySubject, matchesSearch, moveItem, pinnedNotesOf, sortNotes } from './noteFilters'


function note(id: string, extra: Partial<SubjectNote> = {}): SubjectNote {
  return {
    id,
    tagId: null,
    title: id,
    content: '',
    isPinned: false,
    sortOrder: 0,
    deletedAt: null,
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
    files: [],
    ...extra,
  }
}

const deadline = (id: string, tagId: string | null, text: string | null) => ({ id, tagId, note: text }) as Deadline


describe('sắp xếp note', () => {
  const notes = [
    note('Chương 10', { sortOrder: 2, updatedAt: '2026-12-23T00:00:00Z' }),
    note('Chương 2', { sortOrder: 1, updatedAt: '2026-12-21T00:00:00Z' }),
    note('Tính điểm', { sortOrder: 3, updatedAt: '2026-12-19T00:00:00Z', isPinned: true }),
    note('không tên', { title: '', content: 'Bài tập lớn\nnộp cuối kỳ', sortOrder: 0, updatedAt: '2026-12-22T00:00:00Z' }),
  ]

  const order = (mode: Parameters<typeof sortNotes>[1]) => sortNotes(notes, mode).map((item) => item.id)

  it('mới sửa gần nhất, note ghim vẫn đứng đầu', () => {
    expect(order('recent')).toEqual(['Tính điểm', 'Chương 10', 'không tên', 'Chương 2'])
  })

  it('tên A → Z, note không tiêu đề xếp theo dòng đầu nội dung', () => {
    expect(order('title')).toEqual(['Tính điểm', 'không tên', 'Chương 2', 'Chương 10'])
  })

  it('tự kéo thả', () => {
    expect(order('manual')).toEqual(['Tính điểm', 'không tên', 'Chương 2', 'Chương 10'])
  })
})


describe('tìm kiếm', () => {
  it('không cần gõ dấu, không cần đúng thứ tự từ', () => {
    expect(matchesSearch('tinh diem', 'Cách TÍNH ĐIỂM')).toBe(true)
    expect(matchesSearch('điểm mạng', 'Tính điểm', null, 'Mạng máy tính')).toBe(true)
  })

  it('thiếu một từ thì không khớp', () => {
    expect(matchesSearch('tính điểm toán', 'Tính điểm', 'B × C')).toBe(false)
  })
})


describe('gom theo môn', () => {
  const tags = [
    { id: 'a', name: 'Môn A', color: '#3b82f6', grades: [], targetScore: null },
    { id: 'b', name: 'Môn B', color: '#22c55e', grades: [], targetScore: null },
  ]

  it('note và deadline có ghi chú về đúng môn; tag đã xóa thì vào Chung', () => {
    const subjects = groupBySubject(
      tags,
      [note('1', { tagId: 'a' }), note('2'), note('3', { tagId: 'đã xóa' })],
      [deadline('d1', 'a', 'nộp bản in'), deadline('d2', 'a', null), deadline('d3', null, 'nhớ mang máy tính')],
    )

    const summary = subjects.map((subject) => [
      subject.id,
      subject.notes.map((item) => item.id),
      subject.deadlinesWithNote.map((item) => item.id),
    ])

    expect(summary).toEqual([
      ['a', ['1'], ['d1']],
      ['b', [], []],
      [generalSubjectId, ['2', '3'], ['d3']],
    ])
  })
})


it('chuyển vị trí khi kéo thả', () => {
  expect(moveItem(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  expect(moveItem(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
})


it('note đã ghim của môn: chỉ lấy note ghim, đúng môn, theo cách sắp xếp đang chọn', () => {
  const subject = { id: 'mon-a', name: 'Môn A', color: '#22c55e' } as Tag

  const notes = [
    note('Phòng thi', { tagId: 'mon-a', isPinned: true, sortOrder: 2 }),
    note('Tính điểm', { tagId: 'mon-a', isPinned: true, sortOrder: 1 }),
    note('Không ghim', { tagId: 'mon-a' }),
    note('Môn khác', { tagId: 'mon-b', isPinned: true }),
    note('Nhóm Chung', { isPinned: true }),
  ]

  expect(pinnedNotesOf(subject, notes, 'manual').map((item) => item.id)).toEqual(['Tính điểm', 'Phòng thi'])

  // Deadline không gắn môn thì không kéo note ghim của nhóm Chung vào
  expect(pinnedNotesOf(null, notes, 'manual')).toEqual([])
})
