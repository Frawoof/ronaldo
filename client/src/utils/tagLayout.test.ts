import { describe, expect, it } from 'vitest'
import { chooseTagLayout } from './tagLayout'


const layoutOf = (...names: string[]) => chooseTagLayout(names.map((name) => ({ name })))

const longNames = [
  'An toàn và bảo mật thông tin-1-2-26(N04)',
  'Hệ điều hành Windows Server-1-2-26(N03)',
  'Lập trình thiết bị di động-1-2-26(N05)',
  'Phân tích thiết kế hướng đối tượng-1-2-26(N04)',
]


describe('cách xếp hàng lọc tag', () => {
  it('ít tag thì nằm chung hàng với ô sắp xếp', () => {
    expect(layoutOf()).toBe('inline')
    expect(layoutOf('CSDL', 'Toán', 'Web')).toBe('inline')
    expect(layoutOf(longNames[0])).toBe('inline')
  })

  it('đa số tên dài thì xếp hai cột', () => {
    expect(layoutOf(...longNames)).toBe('columns')
    expect(layoutOf(longNames[0], longNames[1], 'CSDL', 'Toán')).toBe('columns')
  })

  it('nhiều tag mà phần lớn tên ngắn thì nối tiếp nhau dưới ô sắp xếp', () => {
    expect(layoutOf('Cơ sở dữ liệu', 'Mạng máy tính', 'Lập trình web', 'Toán rời rạc')).toBe('wrapped')
    expect(layoutOf(...longNames, 'CSDL', 'Toán', 'Web', 'CLB', 'Nhà')).toBe('wrapped')
  })

  it('chỉ một tag mà tên rất dài thì vẫn được dùng hết chiều ngang', () => {
    expect(layoutOf('x'.repeat(100))).toBe('wrapped')
  })
})
