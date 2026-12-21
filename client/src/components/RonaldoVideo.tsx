import { useState } from 'react'
import { CloseIcon, VideoIcon } from './icons'


// Đặt file video của bạn ở client/public/media/ronaldo.mp4 (nên dưới 3MB).
// Dùng MP4 (H.264) vì chạy được trên mọi máy, kể cả iPhone đời cũ.
// Không có file thì component tự ẩn.
const videoSource = '/media/ronaldo.mp4'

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
  const [hasFailed, setHasFailed] = useState(false)

  const setEnabled = (value: boolean) => {
    setIsEnabled(value)
    localStorage.setItem(storageKey, String(value))
  }

  if (hasFailed) {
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
      {/* playsInline bắt buộc trên iPhone, thiếu là video bật toàn màn hình */}
      <video
        src={videoSource}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        onError={() => setHasFailed(true)}
        className="block aspect-[9/16] w-full object-cover"
      />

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
