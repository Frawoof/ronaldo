// Kiểu dữ liệu khớp với HabitResponse / SaveHabitRequest bên backend.
// Ngày là chuỗi "yyyy-MM-dd" theo giờ địa phương, không kèm múi giờ.

/** Theo thứ trong tuần (đủ 7 thứ = hằng ngày), mỗi N ngày kể từ lần làm gần nhất, hoặc theo số trên đồng hồ */
export type HabitSchedule = 'weekdays' | 'interval' | 'meter'


export interface SaveHabitInput {
  name: string

  /** Một emoji */
  icon: string
  color: string
  schedule: HabitSchedule

  /** 0 = Chủ nhật ... 6 = thứ Bảy */
  weekdays: number[]
  intervalDays: number

  /** Với việc theo số: ngày làm gần nhất trước khi dùng app */
  startDate: string

  /** Các trường dưới chỉ dùng với việc theo số */
  meterId: string | null
  everyAmount: number
  everyMonths: number | null
  startValue: number

  /** Số phút từ 0 giờ; null = không nhắc */
  reminderMinutes: number | null
}


export interface Habit extends SaveHabitInput {
  id: string

  /** Tạm dừng từ `from` tới trước `resumedOn`; null = đang dừng */
  pauses: { from: string; resumedOn: string | null }[]

  /** Các ngày đã tick, cũ trước mới sau */
  checkedDates: string[]

  /** Các lần làm của việc theo số, cũ trước mới sau */
  meterChecks: { date: string; value: number }[]
}
