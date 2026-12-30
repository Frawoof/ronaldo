import { describe, expect, it } from 'vitest'
import { checkFiles, formatFileSize, isViewableImage, maxFileBytes, viewerKind } from './noteFiles'


const file = (name: string, size = 10) => ({ name, size }) as File


describe('file đính kèm', () => {
  it('nhận Word, Excel, ảnh; từ chối loại lạ, file trống, file quá nặng', () => {
    const { accepted, problems } = checkFiles(
      [file('Đề cương.DOCX'), file('diem.xlsx'), file('anh.png'), file('x.html'), file('y.txt', 0), file('z.pdf', maxFileBytes + 1), file('khongduoi')],
      0,
    )

    expect(accepted.map((item) => item.name)).toEqual(['Đề cương.DOCX', 'diem.xlsx', 'anh.png'])
    expect(problems).toHaveLength(4)
  })

  it('không vượt quá 10 file mỗi note', () => {
    expect(checkFiles([file('a.txt'), file('b.txt')], 9).accepted).toHaveLength(1)
  })

  it('biết file nào xem được trong app', () => {
    expect(['a.PNG', 'b.pdf', 'c.docx', 'd.xlsx', 'e.csv', 'f.doc', 'g.xls'].map(viewerKind)).toEqual([
      'image', 'pdf', 'word', 'excel', 'excel', null, null,
    ])
  })

  it('cỡ file và loại ảnh', () => {
    expect(formatFileSize(10)).toBe('1 KB')
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB')
    expect(isViewableImage('A.JPG')).toBe(true)
    expect(isViewableImage('a.heic')).toBe(false)
  })
})
