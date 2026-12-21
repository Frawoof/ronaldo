import { useState } from 'react'
import { CloseIcon, VideoIcon } from './icons'


// Đặt file của bạn ở client/public/media/ với một trong hai tên:
//   ronaldo.mp4 — ưu tiên: nhẹ hơn GIF nhiều lần, chạy trên mọi máy
//   ronaldo.gif — dùng khi không có MP4
// Thử lần lượt từ trên xuống; không có file nào thì khung tự ẩn.
const mediaSources = [
  { type: 'video', url: '/media/ronaldo.mp4' },
  { type: 'gif', url: '/media/ronaldo.gif' },
] as const

const storageKey = 'ronaldo.videoEnabled'


/** Máy đang bật chế độ tiết kiệm dữ liệu thì mặc định tắt video. */
function isSaveDataOn(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection

  return connection?.saveData === true
}


function readInitialEnabled(): boolean {
  const savedValue = localStorage.getItem(storageKey)

  if (savedValue !== null) {
    return savedValue === 'true'
  }

  return !isSaveDataOn()
}


export function RonaldoVideo() {
  const [isEnabled, setIsEnabled] = useState(readInitialEnabled)
  const [sourceIndex, setSourceIndex] = useState(0)

  const currentSource = mediaSources[sourceIndex]

  // File hiện tại không có hoặc lỗi → thử file tiếp theo
  const tryNextSource = () => setSourceIndex((current) => current + 1)

  const setEnabled = (value: boolean) => {
    setIsEnabled(value)
    localStorage.setItem(storageKey, String(value))
  }

  if (!currentSource) {
    return null
  }


  // Đã tắt: chỉ hiện một nút nhỏ để bật lại
  if (!isEnabled) {
    return (
      <button
        type="button"
        onClick={() => setEnabled(true)}
        className="fixed bottom-20 left-4 z-30 grid size-11 place-items-center rounded-full bg-night-800/80 text-slate-300 lg:bottom-8 lg:left-8"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Bật video"
        title="Bật video"
      >
        <VideoIcon />
      </button>
    )
  }


  return (
    <div
      className="fixed bottom-20 left-4 z-30 w-24 overflow-hidden rounded-xl shadow-lg ring-2 ring-gold/60 sm:w-32 lg:bottom-8 lg:left-8 lg:w-44"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      {currentSource.type === 'video' ? (
        // playsInline bắt buộc trên iPhone, thiếu là video bật toàn màn hình
        <video
          key={currentSource.url}
          src={currentSource.url}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onError={tryNextSource}
          className="block aspect-[9/16] w-full object-cover"
        />
      ) : (
        <img
          key={currentSource.url}
          src={currentSource.url}
          alt=""
          onError={tryNextSource}
          className="block aspect-[9/16] w-full object-cover"
        />
      )}

      <button
        type="button"
        onClick={() => setEnabled(false)}
        className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-white"
        aria-label="Tắt video"
      >
        <CloseIcon width={14} height={14} />
      </button>
    </div>
  )
}
