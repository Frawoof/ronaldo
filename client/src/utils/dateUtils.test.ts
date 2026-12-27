import { expect, it } from 'vitest'
import { formatEditedAgo } from './dateUtils'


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
