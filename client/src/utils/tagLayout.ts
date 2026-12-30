import type { Tag } from '../types/tag'


/**
 * Cách xếp hàng lọc tag trên máy tính (điện thoại luôn là một hàng vuốt ngang):
 * - inline: vừa một hàng, nằm bên trái ô sắp xếp.
 * - wrapped: các tag xuống dưới ô sắp xếp, nối tiếp nhau.
 * - columns: các tag xuống dưới ô sắp xếp, xếp thành hai cột. Dành cho khi đa số tên dài.
 */
export type TagLayout = 'inline' | 'wrapped' | 'columns'


/** Chỗ trống bên trái ô sắp xếp, sau nút "Tất cả" (px) */
const inlineSpace = 400

/** Tên dài hơn mức này thì một hàng chỉ vừa hai tag, xếp thẳng cột cho dễ nhìn */
const longNameLength = 26


/** Bề rộng ước chừng của một tag (px): chữ, chấm màu, lề và khoảng cách tới tag sau. */
function estimateWidth(name: string): number {
  return name.length * 7.5 + 50
}


/** Chỉ cần ước chừng: đoán lệch một chút thì tag xuống hàng sớm hay muộn hơn, không chỗ nào bị vỡ. */
export function chooseTagLayout(tags: Pick<Tag, 'name'>[]): TagLayout {
  const totalWidth = tags.reduce((sum, tag) => sum + estimateWidth(tag.name), 0)

  if (totalWidth <= inlineSpace) {
    return 'inline'
  }

  const longNameCount = tags.filter((tag) => tag.name.length > longNameLength).length

  return longNameCount >= 2 && longNameCount * 2 >= tags.length ? 'columns' : 'wrapped'
}
