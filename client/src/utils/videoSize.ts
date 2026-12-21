// Cỡ khung video góc màn hình (Nhỏ / Vừa / Lớn), lưu riêng trên từng máy.

export type VideoSize = 'small' | 'medium' | 'large'

const storageKey = 'ronaldo.videoSize'

export const videoSizeChangedEvent = 'ronaldo-video-size-changed'

export const videoSizeOptions: { value: VideoSize; label: string }[] = [
  { value: 'small', label: 'Nhỏ' },
  { value: 'medium', label: 'Vừa' },
  { value: 'large', label: 'Lớn' },
]

/** Cạnh dài nhất của khung video (px) theo cỡ đã chọn */
const longSideBySize: Record<VideoSize, { phone: number; desktop: number }> = {
  small: { phone: 150, desktop: 220 },
  medium: { phone: 210, desktop: 320 },
  large: { phone: 280, desktop: 440 },
}


export function readVideoSize(): VideoSize {
  const saved = localStorage.getItem(storageKey)

  return saved === 'small' || saved === 'large' ? saved : 'medium'
}


export function saveVideoSize(size: VideoSize): void {
  localStorage.setItem(storageKey, size)
  window.dispatchEvent(new Event(videoSizeChangedEvent))
}


/**
 * Kích thước khung theo đúng tỉ lệ của video / GIF (dọc, ngang hay vuông đều vừa khít, không bị cắt).
 * aspectRatio = rộng / cao.
 */
export function frameSize(size: VideoSize, aspectRatio: number, isPhone: boolean): { width: number; height: number } {
  const longSide = isPhone ? longSideBySize[size].phone : longSideBySize[size].desktop

  // Giới hạn tỉ lệ để video quá dài / quá dẹt không thành một sợi chỉ
  const ratio = Math.min(Math.max(aspectRatio, 0.5), 2)

  return ratio >= 1
    ? { width: longSide, height: Math.round(longSide / ratio) }
    : { width: Math.round(longSide * ratio), height: longSide }
}
