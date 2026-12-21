import { useEffect, type CSSProperties } from 'react'
import { celebrateCompletion } from '../utils/confetti'


interface SiuuuCelebrationProps {
  /** Đổi giá trị này để chạy lại hiệu ứng (mỗi lần hoàn thành một deadline) */
  celebrationId: number
  onFinished: () => void
}

const durationMs = 1900

// Các tia sáng tỏa ra quanh chữ, xếp đều trên một vòng tròn, xen kẽ màu
const sparkColors = ['#e8b931', '#f97316', '#f43f5e', '#a855f7', '#3b82f6', '#22c55e']

const sparks = Array.from({ length: 18 }, (_, index) => ({
  angle: index * 20,
  color: sparkColors[index % sparkColors.length],
}))

// Ngôi sao bay ra ngẫu nhiên quanh chữ
const stars = Array.from({ length: 10 }, (_, index) => ({
  angle: index * 36 + 10,
  distance: 110 + (index % 3) * 40,
  delayMs: 120 + (index % 4) * 70,
}))


/**
 * Hiệu ứng ăn mừng toàn màn hình khi đánh dấu xong một deadline:
 * lóe sáng, pháo giấy, vòng sóng, tia sáng và chữ SIUUU nảy.
 * Không chặn thao tác: bấm xuyên qua được.
 */
export function SiuuuCelebration({ celebrationId, onFinished }: SiuuuCelebrationProps) {
  useEffect(() => {
    celebrateCompletion()
  }, [celebrationId])


  useEffect(() => {
    const timerId = window.setTimeout(onFinished, durationMs)

    return () => window.clearTimeout(timerId)
  }, [celebrationId, onFinished])


  return (
    <div key={celebrationId} className="pointer-events-none fixed inset-0 z-50 grid place-items-center overflow-hidden" aria-hidden="true">
      {/* Lóe sáng vàng toàn màn hình */}
      <div className="siuuu-flash absolute inset-0" />

      <div className="relative grid place-items-center">
        <span className="siuuu-ring absolute size-40 rounded-full border-4 border-gold" />
        <span className="siuuu-ring siuuu-ring-late absolute size-40 rounded-full border-4 border-rose-400" />

        {sparks.map((spark) => (
          <span
            key={spark.angle}
            className="siuuu-spark absolute h-2 w-12 rounded-full"
            style={{ '--spark-angle': `${spark.angle}deg`, backgroundColor: spark.color } as CSSProperties}
          />
        ))}

        {stars.map((star) => (
          <span
            key={star.angle}
            className="siuuu-star absolute text-2xl"
            style={
              {
                '--star-angle': `${star.angle}deg`,
                '--star-distance': `${star.distance}px`,
                animationDelay: `${star.delayMs}ms`,
              } as CSSProperties
            }
          >
            ★
          </span>
        ))}

        <span className="siuuu-text bg-gradient-to-br from-yellow-200 via-gold to-orange-500 bg-clip-text text-7xl font-black italic tracking-tight text-transparent drop-shadow-[0_6px_30px_rgba(232,185,49,0.75)] sm:text-9xl">
          SIUUU!
        </span>
      </div>
    </div>
  )
}
