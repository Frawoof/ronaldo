import type { SortOption } from '../components/SortSelect'
import type { DeadlineKind, Priority, Recurrence, SortMode } from '../types/deadline'


export const priorityOptions: { value: Priority; label: string }[] = [
  { value: 'low', label: 'Thấp' },
  { value: 'normal', label: 'Bình thường' },
  { value: 'high', label: 'Cao' },
]


export const kindOptions: { value: DeadlineKind; label: string }[] = [
  { value: 'assignment', label: '📄 Bài nộp' },
  { value: 'exam', label: '📝 Kiểm tra' },
]


export const recurrenceOptions: { value: Recurrence; label: string }[] = [
  { value: 'none', label: 'Không lặp' },
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekly', label: 'Hằng tuần' },
  { value: 'monthly', label: 'Hằng tháng' },
]


export const sortOptions: SortOption<SortMode>[] = [
  { value: 'due', label: 'Gần hạn nhất', icon: '⏰' },
  { value: 'priority', label: 'Quan trọng nhất', icon: '🔥' },
  { value: 'newest', label: 'Mới thêm', icon: '✨' },
  { value: 'title', label: 'Tên A → Z', icon: '🔤' },
]


/** Các mốc nhắc có sẵn để chọn, tính bằng phút trước hạn chót. */
export const reminderOptions: { minutes: number; label: string }[] = [
  { minutes: 4320, label: '3 ngày' },
  { minutes: 1440, label: '1 ngày' },
  { minutes: 180, label: '3 giờ' },
  { minutes: 60, label: '1 giờ' },
  { minutes: 15, label: '15 phút' },
  { minutes: 0, label: 'Đúng hạn' },
]

export const defaultReminderOffsets = [1440, 60]


/** Tên tag / môn học dài tối đa bao nhiêu ký tự (server cũng kiểm tra, xem TagContracts.cs). */
export const maxTagNameLength = 100


/** Bảng màu cho tag: đủ tương phản trên cả nền tối và nền sáng. */
export const tagColors = [
  '#e8b931', // vàng
  '#ef4444', // đỏ
  '#f97316', // cam
  '#22c55e', // xanh lá
  '#14b8a6', // xanh ngọc
  '#3b82f6', // xanh dương
  '#8b5cf6', // tím
  '#ec4899', // hồng
]
