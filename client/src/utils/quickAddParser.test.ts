import { describe, expect, it } from 'vitest'
import type { Tag } from '../types/tag'
import { parseQuickAdd, toSearchable } from './quickAddParser'


// Mốc cố định: thứ Hai 21/12/2026, 10:00 sáng (giờ máy)
const now = new Date(2026, 11, 21, 10, 0)

const tags: Tag[] = [
  { id: 'tag-csdl', name: 'CSDL', color: '#3b82f6', grades: [], targetScore: null },
  { id: 'tag-web', name: 'Lập trình web', color: '#22c55e', grades: [], targetScore: null },
]


/** Viết ngày giờ mong đợi cho dễ đọc: due(25, 12, 9, 0) = 25/12/2026 09:00 */
function due(day: number, month: number, hour: number, minute = 0, year = 2026): Date {
  return new Date(year, month - 1, day, hour, minute)
}

const parse = (input: string) => parseQuickAdd(input, now, tags)


describe('toSearchable', () => {
  it('bỏ dấu, chữ thường, giữ nguyên độ dài', () => {
    expect(toSearchable('Thứ Sáu Đi Học')).toBe('thu sau di hoc')
    expect(toSearchable('Thứ Sáu Đi Học')).toHaveLength('Thứ Sáu Đi Học'.length)
  })
})


describe('ngày và giờ', () => {
  it('thứ + giờ', () => {
    const result = parse('nộp báo cáo CSDL thứ 6 9h')

    expect(result.title).toBe('nộp báo cáo CSDL')
    expect(result.dueAt).toEqual(due(25, 12, 9))
  })

  it('chỉ có giờ, chưa qua → hôm nay', () => {
    expect(parse('học nhóm 20h').dueAt).toEqual(due(21, 12, 20))
  })

  it('chỉ có giờ, đã qua → ngày mai', () => {
    expect(parse('gọi điện 8h').dueAt).toEqual(due(22, 12, 8))
  })

  it('"mai" không có giờ → 23:59', () => {
    const result = parse('làm bài tập mai')

    expect(result.title).toBe('làm bài tập')
    expect(result.dueAt).toEqual(due(22, 12, 23, 59))
  })

  it('ngày cụ thể + giờ phút', () => {
    expect(parse('nộp đồ án 25/12 17h30').dueAt).toEqual(due(25, 12, 17, 30))
  })

  it('ngày đã qua trong năm → năm sau', () => {
    expect(parse('thi cuối kỳ 5/1').dueAt).toEqual(due(5, 1, 23, 59, 2027))
  })

  it('thứ 2 tuần sau', () => {
    const result = parse('họp lớp thứ 2 tuần sau 14h')

    expect(result.title).toBe('họp lớp')
    expect(result.dueAt).toEqual(due(28, 12, 14))
  })

  it('tối nay', () => {
    const result = parse('nộp báo cáo tối nay')

    expect(result.title).toBe('nộp báo cáo')
    expect(result.dueAt).toEqual(due(21, 12, 20))
  })

  it('9 giờ tối chủ nhật', () => {
    const result = parse('đọc sách 9 giờ tối chủ nhật')

    expect(result.title).toBe('đọc sách')
    expect(result.dueAt).toEqual(due(27, 12, 21))
  })

  it('gõ không dấu cũng hiểu', () => {
    expect(parse('nop bai thu sau 9h toi').dueAt).toEqual(due(25, 12, 21))
  })

  it('"mốt" là ngày kia, còn "một" thì không', () => {
    const later = parse('mốt đi khám')

    expect(later.title).toBe('đi khám')
    expect(later.dueAt).toEqual(due(23, 12, 23, 59))

    expect(parse('làm một bài').dueAt).toBeNull()
  })

  it('bỏ từ nối lơ lửng', () => {
    expect(parse('nộp bài lúc 9h thứ 6').title).toBe('nộp bài')
    expect(parse('nộp bài trước thứ 6').title).toBe('nộp bài')
  })

  it('không nhầm "thư" với thứ trong tuần', () => {
    const result = parse('viết thư cho mẹ')

    expect(result.title).toBe('viết thư cho mẹ')
    expect(result.dueAt).toBeNull()
  })

  it('ngày giờ không hợp lệ thì giữ nguyên trong tên', () => {
    const result = parse('mã lớp 32/13')

    expect(result.title).toBe('mã lớp 32/13')
    expect(result.dueAt).toBeNull()
  })
})


describe('ưu tiên, tag, lặp lại', () => {
  it('"gấp" và "!" → ưu tiên cao', () => {
    expect(parse('nộp báo cáo gấp tối nay').priority).toBe('high')

    const result = parse('mua quà !')
    expect(result.priority).toBe('high')
    expect(result.title).toBe('mua quà')
  })

  it('tag khớp theo tên, không phân biệt dấu', () => {
    expect(parse('ôn thi #csdl').tagId).toBe('tag-csdl')
    expect(parse('bài tập #web').tagId).toBe('tag-web')
    expect(parse('bài tập #laptrinh').tagId).toBe('tag-web')
  })

  it('tag không có thì giữ nguyên trong tên', () => {
    const result = parse('đọc #sachhay')

    expect(result.tagId).toBeNull()
    expect(result.title).toBe('đọc #sachhay')
  })

  it('mỗi thứ 2 → lặp hằng tuần vào thứ Hai', () => {
    const result = parse('bài tập web mỗi thứ 2 #web')

    expect(result.title).toBe('bài tập web')
    expect(result.recurrence).toBe('weekly')
    expect(result.tagId).toBe('tag-web')
    // Hôm nay là thứ Hai, 23:59 vẫn chưa qua → chính hôm nay
    expect(result.dueAt).toEqual(due(21, 12, 23, 59))
  })

  it('hằng tháng + ngày', () => {
    const result = parse('đóng học phí hằng tháng ngày 5')

    expect(result.title).toBe('đóng học phí')
    expect(result.recurrence).toBe('monthly')
    expect(result.dueAt).toEqual(due(5, 1, 23, 59, 2027))
  })
})


describe('link', () => {
  it('tách link https khỏi tên', () => {
    const result = parse('nop bai tap lms windows https://core-lms.utc.edu.vn/login/')

    expect(result.title).toBe('nop bai tap lms windows')
    expect(result.link).toBe('https://core-lms.utc.edu.vn/login/')
  })

  it('số trong link không bị hiểu nhầm thành ngày giờ', () => {
    const result = parse('đề bài https://drive.google.com/file/12/25/9h thứ 6')

    expect(result.link).toBe('https://drive.google.com/file/12/25/9h')
    expect(result.dueAt).toEqual(due(25, 12, 23, 59))
  })

  it('bỏ dấu chấm cuối câu dính vào link', () => {
    expect(parse('xem https://example.com/de-bai.').link).toBe('https://example.com/de-bai')
  })

  it('http (không an toàn) không được nhận làm link', () => {
    expect(parse('xem http://example.com').link).toBeNull()
  })
})


describe('loại deadline và lặp hằng ngày', () => {
  it('nhận ra bài kiểm tra nhưng giữ nguyên tên', () => {
    const result = parse('thi giữa kỳ toán thứ 6 7h30')

    expect(result.kind).toBe('exam')
    expect(result.title).toBe('thi giữa kỳ toán')
  })

  it('kiểm tra 15 phút', () => {
    expect(parse('kiểm tra 15 phút mai').kind).toBe('exam')
  })

  it('bài nộp bình thường', () => {
    expect(parse('nộp báo cáo thứ 6').kind).toBe('assignment')
  })

  it('"thiết kế" không bị nhầm là thi', () => {
    expect(parse('thiết kế giao diện').kind).toBe('assignment')
  })

  it('hằng ngày', () => {
    const result = parse('uống thuốc hằng ngày 8h')

    expect(result.recurrence).toBe('daily')
    expect(result.title).toBe('uống thuốc')
  })
})
