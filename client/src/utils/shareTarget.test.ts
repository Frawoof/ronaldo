import { describe, expect, it } from 'vitest'
import { buildDraftFromShare } from './shareTarget'


const now = new Date(2026, 11, 21, 10, 0)


describe('buildDraftFromShare', () => {
  it('tin nhắn ngắn có ngày giờ và link', () => {
    const draft = buildDraftFromShare(
      { title: '', text: 'Nộp bài tập lớn thứ 6 23h https://lms.example.edu/assign/42', url: '' },
      now,
      [],
    )

    expect(draft.title).toBe('Nộp bài tập lớn')
    expect(draft.link).toBe('https://lms.example.edu/assign/42')
    expect(new Date(draft.dueAt)).toEqual(new Date(2026, 11, 25, 23, 0))
    expect(draft.note).toBeNull()
  })

  it('tin nhắn nhiều dòng: tên là dòng đầu, cả tin vào ghi chú', () => {
    const text = 'Thông báo nộp đồ án\nCác nhóm nộp trước 17h ngày 28/12\nNộp qua email thầy'
    const draft = buildDraftFromShare({ title: '', text, url: '' }, now, [])

    expect(draft.title).toBe('Thông báo nộp đồ án')
    expect(new Date(draft.dueAt)).toEqual(new Date(2026, 11, 28, 17, 0))
    expect(draft.note).toBe(text)
  })

  it('chỉ có link (chia sẻ từ trình duyệt)', () => {
    const draft = buildDraftFromShare(
      { title: 'Đề bài tuần 12', text: '', url: 'https://drive.google.com/file/d/abc' },
      now,
      [],
    )

    expect(draft.title).toBe('Đề bài tuần 12')
    expect(draft.link).toBe('https://drive.google.com/file/d/abc')
    // Không có ngày → mặc định 23:59 ngày mai
    expect(new Date(draft.dueAt)).toEqual(new Date(2026, 11, 22, 23, 59))
  })

  it('link http (không an toàn) không được nhận làm link đính kèm', () => {
    const draft = buildDraftFromShare({ title: '', text: 'xem http://example.com', url: '' }, now, [])

    expect(draft.link).toBeNull()
  })
})
