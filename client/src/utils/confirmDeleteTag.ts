import type { Tag } from '../types/tag'


/** Hỏi lại trước khi xóa tag (dùng ở hàng lọc tag và trong Cài đặt). */
export function confirmDeleteTag(tag: Tag): boolean {
  const gradeWarning = tag.grades.length > 0 ? ' Bảng điểm của môn này sẽ mất hẳn.' : ''

  return window.confirm(
    `Xóa tag "${tag.name}"? Deadline của tag vẫn còn, chỉ mất nhãn. Note của tag chuyển sang nhóm "Chung" trong mục Ghi chú.${gradeWarning}`,
  )
}
