// Tiếng "SIUUU": phát khi hoàn thành deadline và khi có thông báo lúc app đang mở.
// Đặt file ở client/public/media/siuuu.mp3 (nên dưới 200KB). Không có file thì im lặng.

const soundUrl = '/media/siuuu.mp3'

const storageKey = 'ronaldo.soundEnabled'


export function isSoundEnabled(): boolean {
  return localStorage.getItem(storageKey) !== 'false'
}


export function setSoundEnabled(enabled: boolean): void {
  localStorage.setItem(storageKey, String(enabled))
}


/**
 * Phát tiếng nếu đang bật. Trình duyệt chỉ cho phát sau khi người dùng đã bấm vào trang
 * ít nhất một lần; chưa được phép thì bỏ qua, không báo lỗi.
 */
export function playSiuuu(force = false): void {
  if (!force && !isSoundEnabled()) {
    return
  }

  const audio = new Audio(soundUrl)
  audio.volume = 0.8

  void audio.play().catch(() => undefined)
}
