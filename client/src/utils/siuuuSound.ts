// Tiếng "SIUUU": phát khi hoàn thành deadline và khi có thông báo lúc app đang mở.
// Thứ tự ưu tiên:
//   1. File âm thanh bạn tự chọn trong Cài đặt (lưu trên máy)
//   2. client/public/media/siuuu.mp3 (nếu có đặt vào)
//   3. Tiếng chuông ăn mừng tự tạo bằng Web Audio (luôn có)

const defaultSoundUrl = '/media/siuuu.mp3'

const storageKey = 'ronaldo.soundEnabled'

/** Do useCustomMedia('siuuuSound') cập nhật khi người dùng chọn file */
let customSoundUrl: string | null = null


export function setCustomSoundUrl(url: string | null): void {
  customSoundUrl = url
}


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

  const audio = new Audio(customSoundUrl ?? defaultSoundUrl)
  audio.volume = 0.9

  // Không có file (404) → dùng tiếng chuông tự tạo
  audio.onerror = () => playFallbackChime()

  void audio.play().catch((error: DOMException) => {
    if (error.name !== 'NotAllowedError') {
      playFallbackChime()
    }
  })
}


/** Ba nốt đi lên "ting-ting-tiiing" kiểu ăn mừng, tạo bằng Web Audio, không cần file. */
function playFallbackChime(): void {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (!AudioContextClass) return

  const context = new AudioContextClass()
  const notes = [523.25, 659.25, 1046.5] // Đô – Mi – Đô cao

  notes.forEach((frequency, index) => {
    const startAt = context.currentTime + index * 0.12
    const duration = index === notes.length - 1 ? 0.6 : 0.18

    const oscillator = context.createOscillator()
    const gain = context.createGain()

    oscillator.type = 'triangle'
    oscillator.frequency.value = frequency

    gain.gain.setValueAtTime(0.0001, startAt)
    gain.gain.exponentialRampToValueAtTime(0.35, startAt + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)

    oscillator.connect(gain).connect(context.destination)
    oscillator.start(startAt)
    oscillator.stop(startAt + duration + 0.05)
  })

  window.setTimeout(() => void context.close(), 1500)
}
