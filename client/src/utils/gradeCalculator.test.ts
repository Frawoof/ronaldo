import { describe, expect, it } from 'vitest'
import type { GradeItem } from '../types/tag'
import { describeGrades, summarizeGrades } from './gradeCalculator'
import { parseDecimal, parseGradeDraft, starterGradeDraft, toSaveInput } from './gradeDraft'


const column = (name: string, weight: number, score: number | null = null): GradeItem => ({ id: name, name, weight, score })

const textOf = (items: GradeItem[], target: number | null) => describeGrades(items, target).text


describe('tính điểm cần thi', () => {
  it('giữa kỳ 7 (40%), muốn 8.0 → cuối kỳ cần 8.7 (làm tròn lên từ 8.666)', () => {
    const items = [column('Giữa kỳ', 40, 7), column('Cuối kỳ', 60)]

    expect(summarizeGrades(items, 8)).toMatchObject({ currentAverage: 7, neededScore: 8.7, bestPossible: 8.8 })
    expect(textOf(items, 8)).toBe('Cuối kỳ cần từ 8.7 để cả môn được 8.0.')
  })

  it('thi đúng điểm app báo thì đạt mục tiêu, kém 0.1 thì không', () => {
    // Thử nhiều tổ hợp để chắc không có chỗ nào làm tròn sai
    for (let weight = 5; weight < 100; weight += 5) {
      for (let score = 0; score <= 10; score += 0.25) {
        for (const target of [5, 6.5, 8, 9.2]) {
          const scored = column('Giữa kỳ', weight, score)
          const needed = summarizeGrades([scored, column('Cuối kỳ', 100 - weight)], target).neededScore!

          const finalWith = (final: number) =>
            summarizeGrades([scored, column('Cuối kỳ', 100 - weight, final)], target).bestPossible

          if (needed <= 10) expect(finalWith(needed)).toBeGreaterThanOrEqual(target)
          if (needed > 0) expect(finalWith(Math.min(needed - 0.1, 10))).toBeLessThan(target)
        }
      }
    }
  })

  it('còn nhiều cột thì báo điểm trung bình cần có', () => {
    const items = [column('Chuyên cần', 10, 10), column('Giữa kỳ', 30), column('Cuối kỳ', 60)]

    expect(textOf(items, 8)).toBe('Giữa kỳ, Cuối kỳ cần trung bình từ 7.8 để cả môn được 8.0.')
  })

  it('không tới được, và chắc chắn đạt', () => {
    expect(textOf([column('Giữa kỳ', 40, 3), column('Cuối kỳ', 60)], 8)).toBe('Không còn tới được 8.0. Cao nhất có thể là 7.2.')

    expect(textOf([column('Giữa kỳ', 60, 9), column('Cuối kỳ', 40)], 5)).toBe(
      'Chắc chắn được 5.0, kể cả khi các cột còn lại 0 điểm.',
    )
  })

  it('đã có đủ điểm', () => {
    const items = [column('Giữa kỳ', 40, 7), column('Cuối kỳ', 60, 8.25)]

    expect(textOf(items, null)).toBe('Điểm cả môn: 7.75.')
    expect(textOf(items, 7.5)).toBe('Điểm cả môn: 7.75. Đạt mục tiêu 7.5.')
    expect(textOf(items, 8)).toBe('Điểm cả môn: 7.75. Còn thiếu 0.25 so với mục tiêu 8.0.')
  })

  it('tổng phần trăm phải đủ 100, chấp nhận 33.3 × 3', () => {
    expect(textOf([column('Giữa kỳ', 40, 7), column('Cuối kỳ', 50)], 8)).toBe(
      'Tổng phần trăm đang là 90%, cần đủ 100% mới tính được.',
    )

    const thirds = [column('A', 33.3, 8), column('B', 33.3, 8), column('C', 33.3)]
    expect(summarizeGrades(thirds, 8).neededScore).toBe(8)
  })
})


describe('đọc bảng điểm đang gõ', () => {
  it('nhận cả dấu phẩy lẫn dấu chấm', () => {
    expect(parseDecimal(' 7,5 ')).toBe(7.5)
    expect(parseDecimal('7.')).toBe(7)
    expect(parseDecimal('')).toBeNull()
    expect(parseDecimal('bảy')).toBeNaN()
    expect(parseDecimal('-1')).toBeNaN()
  })

  it('báo đúng ô sai, bỏ qua dòng trống', () => {
    const row = (id: string, name: string, weight: string, score: string) => ({ id, name, weight, score })

    const parsed = parseGradeDraft({
      items: [row('a', 'Giữa kỳ', '40', '11'), row('b', '', '60', ''), row('c', '', '', ''), row('d', 'Bài tập', '', '')],
      target: 'x',
    })

    expect([...parsed.invalidFields].sort()).toEqual(['a.score', 'b.name', 'd.weight', 'target'])
    expect(parsed.messages).toHaveLength(4)
  })

  it('bảng mẫu lưu được ngay; xóa hết cột thì xóa cả điểm mục tiêu', () => {
    const parsed = parseGradeDraft({ ...starterGradeDraft(), target: '8' })

    expect(parsed.messages).toEqual([])
    expect(toSaveInput(parsed)).toMatchObject({ grades: [{ name: 'Giữa kỳ', weight: 40, score: null }, { name: 'Cuối kỳ' }], targetScore: 8 })
    expect(toSaveInput(parseGradeDraft({ items: [], target: '8' }))).toEqual({ grades: [], targetScore: null })
  })
})
