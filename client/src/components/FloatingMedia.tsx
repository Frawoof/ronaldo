import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useCustomMedia } from '../hooks/useCustomMedia'
import { useDraggable } from '../hooks/useDraggable'
import { contentColumnBounds } from '../utils/layout'
import { frameSize, readVideoSize, videoSizeChangedEvent } from '../utils/videoSize'
import { CloseIcon, VideoIcon, VolumeOffIcon, VolumeOnIcon } from './icons'


// Không chọn video riêng thì dùng file đặt sẵn trong client/public/media/
const defaultSources = [
  { type: 'video', url: '/media/ronaldo.mp4' },
  { type: 'gif', url: '/media/ronaldo.gif' },
] as const

const enabledKey = 'ronaldo.videoEnabled'
const mutedKey = 'ronaldo.videoMuted'
const volumeKey = 'ronaldo.videoVolume'

/** Chạm vào nút loa trên điện thoại: thanh âm lượng hiện trong mấy giây này */
const volumeSliderTouchMs = 4000


function readSavedVolume(): number {
  const saved = Number(localStorage.getItem(volumeKey))

  return Number.isFinite(saved) && saved > 0 && saved <= 1 ? saved : 0.8
}

const isSmallScreen = () => window.innerWidth < 1024


/** Khoảng cách tới mép màn hình (giống useDraggable) và tới cột danh sách */
const edgeGap = 12
const contentGap = 12

/** Thanh menu dưới đáy trên điện thoại: cách đáy 8px, cao 68px */
const bottomNavTop = 8 + 68

/** Trên máy tính, khung video không nhỏ hơn chừng này dù chỗ trống hẹp */
const minDesktopWidth = 140


interface Placement {
  width: number
  height: number
  defaultPosition: { xRatio: number; yRatio: number }
}


/**
 * Cỡ khung và vị trí mặc định sao cho video không đè lên danh sách:
 * - Máy tính: nằm ở khoảng trống rộng hơn bên cạnh cột danh sách (bên phải thì ngay dưới thanh trên cùng,
 *   bên trái thì ở góc dưới, phía dưới menu dọc). Khung được thu nhỏ cho vừa khoảng trống đó.
 * - Điện thoại: góc trái, ngay phía trên thanh menu dưới đáy.
 */
function computePlacement(frame: { width: number; height: number }): Placement {
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight

  const toYRatio = (top: number, height: number) => {
    const freeHeight = viewportHeight - height - edgeGap * 2

    return freeHeight <= 0 ? 0 : Math.min(Math.max((top - edgeGap) / freeHeight, 0), 1)
  }

  if (isSmallScreen()) {
    const top = viewportHeight - bottomNavTop - edgeGap - frame.height

    return { ...frame, defaultPosition: { xRatio: 0, yRatio: toYRatio(top, frame.height) } }
  }

  const column = contentColumnBounds(viewportWidth)
  const rightSpace = viewportWidth - column.right - contentGap - edgeGap
  const leftSpace = column.left - contentGap - edgeGap
  const isRightSide = rightSpace >= leftSpace

  const maxWidth = Math.max(isRightSide ? rightSpace : leftSpace, minDesktopWidth)
  const scale = Math.min(1, maxWidth / frame.width)
  const width = Math.round(frame.width * scale)
  const height = Math.round(frame.height * scale)

  if (isRightSide) {
    // Ngay dưới thanh trên cùng (cao 80px)
    return { width, height, defaultPosition: { xRatio: 1, yRatio: toYRatio(96, height) } }
  }

  // Góc dưới bên trái, phía dưới menu dọc
  return { width, height, defaultPosition: { xRatio: 0, yRatio: 1 } }
}


/**
 * Video nổi ở góc: lơ lửng nhẹ, kéo đi đâu cũng được, có nút bật/tắt tiếng và nút ẩn.
 */
export function FloatingMedia() {
  const customVideo = useCustomMedia('cornerVideo')

  const [isEnabled, setIsEnabled] = useState(() => localStorage.getItem(enabledKey) !== 'false')
  const [isMuted, setIsMuted] = useState(() => localStorage.getItem(mutedKey) !== 'false')
  const [volume, setVolume] = useState(readSavedVolume)
  const [isVolumeOpen, setIsVolumeOpen] = useState(false)
  const volumeTimerRef = useRef<number | undefined>(undefined)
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

  const { width, height, defaultPosition } = computePlacement(frameSize(videoSize, aspectRatio, isSmallScreen()))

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


  // Áp âm lượng đã chọn vào video
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume
    }
  }, [volume, source?.url])


  const setEnabled = (value: boolean) => {
    setIsEnabled(value)
    localStorage.setItem(enabledKey, String(value))
  }

  const setMuted = (value: boolean) => {
    setIsMuted(value)
    localStorage.setItem(mutedKey, String(value))
  }


  /** Bấm nút loa: bật/tắt tiếng, đồng thời hiện thanh âm lượng một lúc (cho điện thoại, không rê chuột được) */
  const toggleMuted = () => {
    setMuted(!isMuted)

    setIsVolumeOpen(true)
    window.clearTimeout(volumeTimerRef.current)
    volumeTimerRef.current = window.setTimeout(() => setIsVolumeOpen(false), volumeSliderTouchMs)
  }


  /** Kéo thanh âm lượng: về 0 thì tắt tiếng, kéo lên khi đang tắt tiếng thì tự bật */
  const changeVolume = (percent: number) => {
    const nextVolume = percent / 100

    if (nextVolume > 0) {
      setVolume(nextVolume)
      localStorage.setItem(volumeKey, String(nextVolume))
    }

    setMuted(nextVolume === 0)
    window.clearTimeout(volumeTimerRef.current)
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
        // Rê chuột vào video → hiện thanh âm lượng
        onPointerEnter={(event) => event.pointerType === 'mouse' && setIsVolumeOpen(true)}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setIsVolumeOpen(false)}
        className={`relative overflow-hidden rounded-2xl shadow-2xl ring-2 ring-gold/70 transition-transform duration-200 ${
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


        {/* Thanh âm lượng ở chân video */}
        {source.type === 'video' && (
          <div
            data-no-drag
            className={`absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-full bg-black/60 px-2.5 py-1.5 text-white backdrop-blur transition-all duration-200 ${
              isVolumeOpen ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
            }`}
          >
            {isMuted ? <VolumeOffIcon width={14} height={14} /> : <VolumeOnIcon width={14} height={14} />}

            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : Math.round(volume * 100)}
              onChange={(event) => changeVolume(Number(event.target.value))}
              aria-label="Âm lượng video"
              className="h-1.5 min-w-0 flex-1 rounded-full accent-gold outline-none focus-visible:ring-2 focus-visible:ring-gold"
            />

            <span className="w-8 text-right text-[11px] tabular-nums">{isMuted ? 0 : Math.round(volume * 100)}%</span>
          </div>
        )}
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
