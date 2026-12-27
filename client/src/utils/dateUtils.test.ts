import { expect, it } from 'vitest'
import { daysLeftInTrash, formatEditedAgo } from './dateUtils'


it('ghi thời điểm sửa gần nhất', () => {
  const now = new Date(2026, 11, 27, 10, 0)
  const minutesBefore = (minutes: number) => new Date(now.getTime() - minutes * 60_000)

  // Vừa lưu xong, đồng hồ của app chưa kịp nhảy
  expect(formatEditedAgo(minutesBefore(-0.5), now)).toBe('Vừa sửa')
  expect(formatEditedAgo(minutesBefore(5), now)).toBe('Sửa 5 phút trước')
  expect(formatEditedAgo(minutesBefore(3 * 60), now)).toBe('Sửa 3 giờ trước')
  expect(formatEditedAgo(minutesBefore(2 * 24 * 60), now)).toBe('Sửa 2 ngày trước')
  expect(formatEditedAgo(minutesBefore(10 * 24 * 60), now)).toBe('Sửa ngày 17/12/2026')
})


it('số ngày còn giữ trong thùng rác', () => {
  const now = new Date(2026, 11, 27, 10, 0)
  const daysBefore = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60_000)

  expect(daysLeftInTrash(now, now)).toBe(30)
  expect(daysLeftInTrash(daysBefore(1.5), now)).toBe(29)

  // Quá hạn mà server chưa kịp dọn (6 giờ dọn một lần)
  expect(daysLeftInTrash(daysBefore(31), now)).toBe(1)
})
