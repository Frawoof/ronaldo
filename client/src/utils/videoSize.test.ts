import { describe, expect, it } from 'vitest'
import { frameSize } from './videoSize'


describe('frameSize', () => {
  it('video dọc 9:16', () => {
    expect(frameSize('medium', 9 / 16, false)).toEqual({ width: 180, height: 320 })
  })

  it('video ngang 16:9 không bị cắt thành khung dọc', () => {
    expect(frameSize('medium', 16 / 9, false)).toEqual({ width: 320, height: 180 })
  })

  it('tỉ lệ quá dẹt bị giới hạn ở 2:1', () => {
    expect(frameSize('small', 5, true)).toEqual({ width: 150, height: 75 })
  })
})
