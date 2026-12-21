import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useCustomMedia } from '../hooks/useCustomMedia'
import { useDraggable } from '../hooks/useDraggable'
import { frameSize, readVideoSize, videoSizeChangedEvent } from '../utils/videoSize'
import { CloseIcon, VideoIcon, VolumeOffIcon, VolumeOnIcon } from './icons'


// Không chọn video riêng thì dùng file đặt sẵn trong client/public/media/
const defaultSources = [
  { type: 'video', url: '/media/ronaldo.mp4' },
  { type: 'gif', url: '/media/ronaldo.gif' },
] as const

const enabledKey = 'ronaldo.videoEnabled'
const mutedKey = 'ronaldo.videoMuted'

const isSmallScreen = () => window.innerWidth < 1024


/**
 * Video nổi ở góc: lơ lửng nhẹ, kéo đi đâu cũng được, có nút bật/tắt tiếng và nút ẩn.
 */
export function FloatingMedia() {
  const customVideo = useCustomMedia('cornerVideo')

  const [isEnabled, setIsEnabled] = useState(() => localStorage.getItem(enabledKey) !== 'false')
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem(mutedKey) !== 'false')
  const [defaultIndex, setDefaultIndex] = useState(0)

  const videoRef = useRef<HTMLVideoElement>(null)

  // Tỉ lệ rộng/cao thật của video, đọc khi video tải xong (mặc định dọc 9:16)
  const [aspectRatio, setAspectRatio] = useState(9 / 16)
  const [videoSize, setVideoSize] = useState(readVideoSize)

  useEffect(() => {
    const updateSize = () => setVideoSize(readVideoSize())

    window.addEventListener(videoSizeChangedEvent, updateSize)

    return () => window.removeEventListener(videoSizeChangedEvent, updateSize)
  }, [])

  const { width, height } = frameSize(videoSize, aspectRatio, isSmallScreen())

  // Mặc định: máy tính để bên phải (chỗ trống, không đè menu), điện thoại để góc trái trên thanh menu
  const defaultPosition = isSmallScreen() ? { xRatio: 0, yRatio: 0.68 } : { xRatio: 1, yRatio: 0.3 }

  const draggable = useDraggable('ronaldo.mediaPosition', { width, height }, defaultPosition)
  const toggleDraggable = useDraggable('ronaldo.mediaButtonPosition', { width: 44, height: 44 }, { xRatio: 1, yRatio: 0.7 })


  // Chọn nguồn: file riêng → file mặc định (MP4 rồi GIF)
  const fallbackSource = defaultSources[defaultIndex]
  const source = customVideo.url
    ? { type: customVideo.isImage ? 'gif' : 'video', url: customVideo.url }
    : fallbackSource


  // Bật tiếng sau khi tải lại trang có thể bị trình duyệt chặn → tạm tắt tiếng để video vẫn chạy
  useEffect(() => {
    const video = videoRef.current

    if (!video || source?.type !== 'video') return

    video.muted = isMuted
    video.play().catch(() => {
      video.muted = true
      setIsMuted(true)
      void video.play().catch(() => undefined)
    })
  }, [isMuted, source?.url, source?.type])


  const setEnabled = (value: boolean) => {
    setIsEnabled(value)
    localStorage.setItem(enabledKey, String(value))
  }

  const toggleMuted = () => {
    const next = !isMuted
    setIsMuted(next)
    localStorage.setItem(mutedKey, String(next))
  }


  if (!source) {
    return null
  }


  // Đã ẩn: chỉ còn một nút nhỏ (cũng kéo được) để hiện lại
  if (!isEnabled) {
    return (
      <button
        type="button"
        {...toggleDraggable.dragHandlers}
        onClick={() => !toggleDraggable.wasDragged() && setEnabled(true)}
        style={toggleDraggable.style}
        className="fixed z-30 grid size-11 place-items-center rounded-full border border-white/40 bg-white/75 text-slate-600 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-night-900/75 dark:text-slate-300"
        aria-label="Hiện video"
        title="Hiện video (kéo để di chuyển)"
      >
        <VideoIcon />
      </button>
    )
  }


  return (
    <div
      {...draggable.dragHandlers}
      style={{ ...draggable.style, width }}
      className={`fixed z-30 select-none ${draggable.isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      title="Kéo để di chuyển"
    >
      <div
        className={`overflow-hidden rounded-2xl shadow-2xl ring-2 ring-gold/70 transition-transform duration-200 ${
          draggable.isDragging ? 'scale-105' : 'float-bob'
        }`}
      >
        {source.type === 'video' ? (
          <video
            ref={videoRef}
            key={source.url}
            src={source.url}
            autoPlay
            muted={isMuted}
            loop
            playsInline
            preload="metadata"
            onLoadedMetadata={(event) => {
              const video = event.currentTarget
              if (video.videoWidth && video.videoHeight) setAspectRatio(video.videoWidth / video.videoHeight)
            }}
            onError={() => !customVideo.url && setDefaultIndex((index) => index + 1)}
            className="pointer-events-none block w-full object-cover"
            style={{ height }}
          />
        ) : (
          <img
            key={source.url}
            src={source.url}
            alt=""
            draggable={false}
            onLoad={(event) => {
              const image = event.currentTarget
              if (image.naturalWidth && image.naturalHeight) setAspectRatio(image.naturalWidth / image.naturalHeight)
            }}
            onError={() => !customVideo.url && setDefaultIndex((index) => index + 1)}
            className="pointer-events-none block w-full object-cover"
            style={{ height }}
          />
        )}


        <div className="absolute right-1.5 top-1.5 flex gap-1" data-no-drag>
          {source.type === 'video' && (
            <MediaButton label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'} onClick={toggleMuted}>
              {isMuted ? <VolumeOffIcon width={14} height={14} /> : <VolumeOnIcon width={14} height={14} />}
            </MediaButton>
          )}

          <MediaButton label="Ẩn video" onClick={() => setEnabled(false)}>
            <CloseIcon width={14} height={14} />
          </MediaButton>
        </div>
      </div>
    </div>
  )
}


function MediaButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid size-7 place-items-center rounded-full bg-black/60 text-white backdrop-blur transition-transform hover:scale-110 active:scale-95"
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
