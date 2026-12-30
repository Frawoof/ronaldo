// Kích thước bố cục trên máy tính (từ 1024px), khớp với class trong DeadlinesPage.
// Dùng để đặt video góc màn hình vào chỗ trống, không đè lên danh sách.

/** Bề rộng tối đa của cột danh sách (max-w-3xl) */
const contentMaxWidth = 768

/** Cột danh sách luôn cách mép trái ít nhất chừng này để chừa chỗ cho menu dọc (10rem) */
const contentMinLeft = 160


/** Mép trái / phải của cột danh sách theo bề rộng cửa sổ */
export function contentColumnBounds(viewportWidth: number): { left: number; right: number } {
  const left = Math.max(contentMinLeft, (viewportWidth - contentMaxWidth) / 2)

  return { left, right: left + Math.min(contentMaxWidth, viewportWidth - left) }
}


/** Khung Môn học (TagPanel) cách đỉnh màn hình bao nhiêu px, khớp với class `top-22` */
export const tagPanelTop = 88
