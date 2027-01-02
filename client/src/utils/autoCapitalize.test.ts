import { describe, expect, it } from 'vitest'
import { capitalizeFirst, restoreLinkStart, shouldCapitalize } from './autoCapitalize'


describe('tự viết hoa', () => {
  it('đầu ô, đầu dòng, đầu mục, sau dấu chấm', () => {
    for (const before of ['', '  ', 'A\n', 'A\n- ', 'A\n1. ', 'Xong. ', 'Hả? ']) expect(shouldCapitalize(before, '')).toBe(true)
  })

  it('giữa câu, sau số thập phân, sửa chữ đầu của từ có sẵn thì không', () => {
    for (const before of ['A', 'A ', '0.', 'file.', 'B × 0.4 ']) expect(shouldCapitalize(before, '')).toBe(false)
    expect(shouldCapitalize('', 'Phone')).toBe(false)
    expect(shouldCapitalize('', ' sau')).toBe(true)
  })

  it('chữ tiếng Việt, link, email', () => {
    expect(['uống nước', 'đi học', 'ước mơ', '5 quả', '💪 tập'].map(capitalizeFirst)).toEqual(['Uống nước', 'Đi học', 'Ước mơ', '5 quả', '💪 tập'])
    expect(['https://a.vn', 'www.a.vn', 'ban@gmail.com'].map(capitalizeFirst)).toEqual(['https://a.vn', 'www.a.vn', 'ban@gmail.com'])
    expect(restoreLinkStart('Https://')).toBe('https://')
    expect(restoreLinkStart('Xem Http')).toBe('Xem Http')
  })
})
