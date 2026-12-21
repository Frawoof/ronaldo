import { useEffect, type CSSProperties } from 'react'


interface SiuuuCelebrationProps {
  /** Đổi giá trị này để chạy lại hiệu ứng (mỗi lần hoàn thành một deadline) */
  celebrationId: number
  onFinished: () => void
}

const durationMs = 1600

// Các tia sáng tỏa ra quanh chữ, xếp đều trên một vòng tròn
const sparkAngles = Array.from({ length: 12 }, (_, index) => index * 30)


/**
 * Hiệu ứng ăn mừng toàn màn hình khi đánh dấu xong một deadline.
 * Không chặn thao tác: bấm xuyên qua được.
 */
export function SiuuuCelebration({ celebrationId, onFinished }: SiuuuCelebrationProps) {
  useEffect(() => {
    const timerId = window.setTimeout(onFinished, durationMs)

    return () => window.clearTimeout(timerId)
  }, [celebrationId, onFinished])


  return (
    <div key={celebrationId} className="pointer-events-none fixed inset-0 z-50 grid place-items-center" aria-hidden="true">
      <div className="relative grid place-items-center">
        {sparkAngles.map((angle) => (
          <span
            key={angle}
            className="siuuu-spark absolute h-2 w-10 rounded-full bg-gold"
            style={{ '--spark-angle': `${angle}deg` } as CSSProperties}
          />
        ))}

        <span className="siuuu-text text-6xl font-black italic tracking-tight text-gold drop-shadow-[0_4px_24px_rgba(232,185,49,0.6)] sm:text-8xl">
          SIUUU!
        </span>
      </div>
    </div>
  )
}
