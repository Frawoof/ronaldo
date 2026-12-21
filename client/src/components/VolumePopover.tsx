import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { VolumeOffIcon, VolumeOnIcon } from './icons'


interface VolumePopoverProps {
  /** Âm lượng 0 → 100 (0 khi đang tắt tiếng) */
  percent: number
  isMuted: boolean
  onToggleMuted: () => void
  onChange: (percent: number) => void
}


/** Chạm nút loa trên điện thoại: ô âm lượng hiện trong mấy giây này */
const touchOpenMs = 4000

/** Rời chuột khỏi nút loa: đợi một chút mới đóng, để kịp đưa chuột xuống ô */
const closeDelayMs = 250

const keyboardStep = 5


function clampPercent(value: number): number {
  return Math.round(Math.min(100, Math.max(0, value)))
}


/**
 * Nút loa trên video. Rê chuột vào (hoặc chạm trên điện thoại) thì hiện
 * một ô chữ nhật nhỏ ngay bên dưới, có thanh âm lượng dọc để kéo.
 */
export function VolumePopover({ percent, isMuted, onToggleMuted, onChange }: VolumePopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const closeTimerRef = useRef<number | undefined>(undefined)
  const trackRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => window.clearTimeout(closeTimerRef.current), [])


  const openNow = () => {
    window.clearTimeout(closeTimerRef.current)
    setIsOpen(true)
  }


  const closeLater = (delayMs: number) => {
    window.clearTimeout(closeTimerRef.current)
    closeTimerRef.current = window.setTimeout(() => setIsOpen(false), delayMs)
  }


  const handleButtonClick = () => {
    onToggleMuted()

    // Điện thoại không rê chuột được: mở ô một lúc rồi tự đóng
    openNow()
    closeLater(touchOpenMs)
  }


  // ---------- Kéo thanh âm lượng (tự vẽ, kéo dọc: trên = to, dưới = nhỏ) ----------

  const percentFromPointer = (clientY: number) => {
    const track = trackRef.current

    if (!track) {
      return percent
    }

    const rect = track.getBoundingClientRect()

    return clampPercent(((rect.bottom - clientY) / rect.height) * 100)
  }


  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDragging(true)
    openNow()
    onChange(percentFromPointer(event.clientY))
  }


  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      onChange(percentFromPointer(event.clientY))
    }
  }


  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    setIsDragging(false)

    if (event.pointerType !== 'mouse') {
      closeLater(touchOpenMs)
    }
  }


  const handleKeyDown = (event: KeyboardEvent) => {
    const changes: Record<string, number> = {
      ArrowUp: percent + keyboardStep,
      ArrowRight: percent + keyboardStep,
      ArrowDown: percent - keyboardStep,
      ArrowLeft: percent - keyboardStep,
      Home: 0,
      End: 100,
    }

    if (event.key in changes) {
      event.preventDefault()
      onChange(clampPercent(changes[event.key]))
    }
  }


  // Lăn chuột trên ô cũng chỉnh được
  const handleWheel = (event: WheelEvent) => {
    onChange(clampPercent(percent - Math.sign(event.deltaY) * keyboardStep))
  }


  const VolumeIcon = isMuted || percent === 0 ? VolumeOffIcon : VolumeOnIcon

  return (
    <div
      className="relative"
      data-no-drag
      onPointerEnter={(event) => event.pointerType === 'mouse' && openNow()}
      onPointerLeave={(event) => event.pointerType === 'mouse' && !isDragging && closeLater(closeDelayMs)}
    >
      <button
        type="button"
        onClick={handleButtonClick}
        aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
        title={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
        className={`grid size-7 place-items-center rounded-full text-white backdrop-blur transition-all duration-200 hover:scale-110 active:scale-95 ${
          isOpen ? 'bg-gold text-night-950' : 'bg-black/60'
        }`}
      >
        <VolumeIcon width={14} height={14} />
      </button>


      {/* pt-2 làm "cầu nối" vô hình giữa nút và ô, để chuột đi xuống không bị đóng */}
      <div
        className={`absolute left-1/2 top-full z-10 -translate-x-1/2 pt-2 transition-all duration-200 ease-out ${
          isOpen ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-1 scale-90 opacity-0'
        }`}
        style={{ transformOrigin: 'top center' }}
      >
        <div
          onWheel={handleWheel}
          className="relative flex w-11 flex-col items-center gap-2 rounded-2xl border border-white/15 bg-night-950/80 px-2 pb-2.5 pt-2 text-white shadow-xl shadow-black/40 backdrop-blur-md"
        >
          {/* Mũi nhọn chỉ lên nút loa */}
          <span className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-l border-t border-white/15 bg-night-950/80" />

          <span className="relative text-[11px] font-semibold tabular-nums text-gold">{percent}</span>

          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Âm lượng video"
            aria-orientation="vertical"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={`${percent}%`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleKeyDown}
            onFocus={openNow}
            className="group/track relative h-24 w-5 cursor-pointer touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            {/* Rãnh */}
            <span className="absolute inset-x-[7px] inset-y-0 rounded-full bg-white/20" />

            {/* Phần đã đầy, màu vàng → cam */}
            <span
              className={`absolute inset-x-[7px] bottom-0 rounded-full bg-gradient-to-t from-gold to-orange-400 ${isDragging ? '' : 'transition-[height] duration-150'}`}
              style={{ height: `${percent}%` }}
            />

            {/* Núm kéo */}
            <span
              className={`absolute left-1/2 size-3.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-white shadow-md ring-2 ring-gold transition-transform duration-150 group-hover/track:scale-125 ${
                isDragging ? 'scale-125' : 'transition-[bottom,transform]'
              }`}
              style={{ bottom: `${percent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
