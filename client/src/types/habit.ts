// Kiểu dữ liệu khớp với HabitResponse / SaveHabitRequest bên backend.
// Ngày là chuỗi "yyyy-MM-dd" theo giờ địa phương, không kèm múi giờ.

/** Theo thứ trong tuần (đủ 7 thứ = hằng ngày), hoặc mỗi N ngày kể từ lần làm gần nhất */
export type HabitSchedule = 'weekdays' | 'interval'


export interface SaveHabitInput {
  name: string

  /** Một emoji */
  icon: string
  color: string
  schedule: HabitSchedule

  /** 0 = Chủ nhật ... 6 = thứ Bảy */
  weekdays: number[]
  intervalDays: number
  startDate: string

  /** Số phút từ 0 giờ; null = không nhắc */
  reminderMinutes: number | null
}


export interface Habit extends SaveHabitInput {
  id: string

  /** Tạm dừng từ `from` tới trước `resumedOn`; null = đang dừng */
  pauses: { from: string; resumedOn: string | null }[]

  /** Các ngày đã tick, cũ trước mới sau */
  checkedDates: string[]
}
