/** Hỏi lại trước khi xóa tag (dùng ở hàng lọc tag và trong Cài đặt). */
export function confirmDeleteTag(tagName: string): boolean {
  return window.confirm(
    `Xóa tag "${tagName}"? Deadline của tag vẫn còn, chỉ mất nhãn. Note của tag chuyển sang nhóm "Chung" trong mục Ghi chú.`,
  )
}
