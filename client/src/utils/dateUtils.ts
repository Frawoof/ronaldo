import { differenceInDays, differenceInMinutes, format } from 'date-fns'
import { vi } from 'date-fns/locale'
import type { Deadline, Urgency } from '../types/deadline'


const minutesPerHour = 60
const minutesPerDay = 24 * minutesPerHour


/**
 * Chuỗi đếm ngược: "còn 2 ngày 5 giờ", "còn 40 phút", "quá hạn 3 giờ".
 */
export function formatCountdown(dueAt: Date, now: Date): string {
  const minutesLeft = differenceInMinutes(dueAt, now)
  const isOverdue = minutesLeft < 0

  const duration = formatDuration(Math.abs(minutesLeft))

  return isOverdue ? `quá hạn ${duration}` : `còn ${duration}`
}


function formatDuration(totalMinutes: number): string {
  const days = Math.floor(totalMinutes / minutesPerDay)
  const hours = Math.floor((totalMinutes % minutesPerDay) / minutesPerHour)
  const minutes = totalMinutes % minutesPerHour

  if (days > 0) {
    return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`
  }

  if (hours > 0) {
    return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`
  }

  return `${Math.max(minutes, 1)} phút`
}


/**
 * Mức độ gấp để tô màu:
 * quá hạn = đỏ, dưới 24 giờ = cam, dưới 3 ngày = vàng, còn lại = trung tính.
 */
export function getUrgency(deadline: Deadline, now: Date): Urgency {
  if (deadline.completedAt) {
    return 'done'
  }

  const minutesLeft = differenceInMinutes(new Date(deadline.dueAt), now)

  if (minutesLeft < 0) {
    return 'overdue'
  }

  if (minutesLeft < minutesPerDay) {
    return 'urgent'
  }

  if (minutesLeft < 3 * minutesPerDay) {
    return 'soon'
  }

  return 'normal'
}


/** "Thứ Sáu, 25/12 · 09:00" */
export function formatDueDate(dueAt: Date): string {
  return format(dueAt, "EEEE, dd/MM · HH:mm", { locale: vi })
}


/**
 * "Vừa sửa", "Sửa 5 phút trước", "Sửa 3 ngày trước", quá một tuần thì ghi ngày.
 * Đồng hồ của app chỉ chạy mỗi phút một lần nên `editedAt` có thể nhỉnh hơn `now` một chút.
 */
export function formatEditedAgo(editedAt: Date, now: Date): string {
  const minutesAgo = differenceInMinutes(now, editedAt)

  if (minutesAgo < 1) return 'Vừa sửa'
  if (minutesAgo < minutesPerHour) return `Sửa ${minutesAgo} phút trước`
  if (minutesAgo < minutesPerDay) return `Sửa ${Math.floor(minutesAgo / minutesPerHour)} giờ trước`
  if (minutesAgo < 7 * minutesPerDay) return `Sửa ${Math.floor(minutesAgo / minutesPerDay)} ngày trước`

  return `Sửa ngày ${format(editedAt, 'dd/MM/yyyy')}`
}


/** Thùng rác giữ 30 ngày (khớp với TrashCleanupService ở server). */
const trashKeepDays = 30


/** Số ngày còn lại trước khi bị xóa hẳn khỏi thùng rác, ít nhất là 1. */
export function daysLeftInTrash(deletedAt: Date, now: Date): number {
  const daysInTrash = Math.max(differenceInDays(now, deletedAt), 0)

  return Math.max(trashKeepDays - daysInTrash, 1)
}


// ---------- Chuyển đổi cho ô nhập <input type="datetime-local"> ----------

/** Date → "2026-12-25T09:00" theo giờ máy. */
export function toDateTimeInputValue(date: Date): string {
  return format(date, "yyyy-MM-dd'T'HH:mm")
}


/** "2026-12-25T09:00" (giờ máy) → chuỗi ISO UTC gửi lên backend. */
export function fromDateTimeInputValue(value: string): string {
  return new Date(value).toISOString()
}
