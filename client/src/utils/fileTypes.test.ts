import { describe, expect, it } from 'vitest'
import { matchesAccept } from './fileTypes'


const file = (name: string, type: string) => new File(['x'], name, { type })


describe('matchesAccept', () => {
  it('video và GIF được nhận vào ô video', () => {
    expect(matchesAccept(file('a.mp4', 'video/mp4'), 'video/*,image/gif')).toBe(true)
    expect(matchesAccept(file('a.gif', 'image/gif'), 'video/*,image/gif')).toBe(true)
  })

  it('ảnh thường và nhạc không được nhận vào ô video', () => {
    expect(matchesAccept(file('a.png', 'image/png'), 'video/*,image/gif')).toBe(false)
    expect(matchesAccept(file('a.mp3', 'audio/mpeg'), 'video/*,image/gif')).toBe(false)
  })

  it('ô âm thanh chỉ nhận âm thanh', () => {
    expect(matchesAccept(file('a.mp3', 'audio/mpeg'), 'audio/*')).toBe(true)
    expect(matchesAccept(file('a.mp4', 'video/mp4'), 'audio/*')).toBe(false)
  })
})
