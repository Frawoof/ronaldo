import { format } from 'date-fns'
import { useMemo, type ReactNode } from 'react'
import type { Deadline } from '../types/deadline'
import {
  calculateStats,
  goldenBallMinMatches,
  goldenBallMinWinRate,
  type HeatmapDay,
  type MatchResult,
} from '../utils/statsCalculator'


interface StatsViewProps {
  deadlines: Deadline[]
  now: Date
}


/** Trang "Thống kê kiểu cầu thủ". */
export function StatsView({ deadlines, now }: StatsViewProps) {
  const stats = useMemo(() => calculateStats(deadlines, now), [deadlines, now])

  const goldenBallCount = stats.months.filter((month) => month.isGoldenBall).length
  const currentMonth = stats.months[stats.months.length - 1]


  if (stats.matchCount === 0) {
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <p className="text-4xl">⚽</p>
        <p className="mt-3 text-lg font-semibold">Mùa giải chưa bắt đầu</p>
        <p className="mt-1 text-slate-500 dark:text-slate-400">
          Hoàn thành deadline đầu tiên để bắt đầu ghi bàn.
        </p>
      </div>
    )
  }


  return (
    <div className="flex flex-col gap-6">
      {/* Các con số chính */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Hiệu suất ghi bàn"
          value={`${stats.winRate}%`}
          detail={`${stats.winCount}/${stats.matchCount} deadline đúng hạn`}
          color="#e8b931"
        />

        <StatTile
          label="Chuỗi thắng"
          value={`🔥 ${stats.currentStreak}`}
          detail={`Kỷ lục: ${stats.bestStreak}`}
          color="#f97316"
        />

        <StatTile
          label="Trễ hạn"
          value={String(stats.lateCompletedCount + stats.overdueOpenCount)}
          detail={`${stats.overdueOpenCount} đang quá hạn chưa xong`}
          color="#f43f5e"
        />

        <StatTile label="Quả bóng vàng" value={`🏆 ${goldenBallCount}`} detail="trong 6 tháng gần nhất" color="#8b5cf6" />
      </div>


      <Section title="Phong độ 10 trận gần nhất">
        <RecentForm results={stats.recentForm} />
      </Section>


      <Section title="Số deadline hoàn thành mỗi ngày (16 tuần)">
        <Heatmap weeks={stats.heatmapWeeks} />
      </Section>


      <Section title="Quả bóng vàng theo tháng">
        <ul className="flex flex-col divide-y divide-slate-200 dark:divide-night-800">
          {[...stats.months].reverse().map((month) => (
            <li key={`${month.year}-${month.month}`} className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-medium">
                Tháng {month.month}/{month.year}
              </span>

              <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                {month.finishedCount > 0 ? `${month.onTimeCount}/${month.finishedCount} đúng hạn` : 'Chưa có trận'}
                {month.isGoldenBall && <span title="Quả bóng vàng">🏆</span>}
              </span>
            </li>
          ))}
        </ul>

        {currentMonth && !currentMonth.isGoldenBall && (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            Để giành Quả bóng vàng tháng {currentMonth.month}: hoàn thành ít nhất {goldenBallMinMatches} deadline
            trong tháng và đúng hạn từ {goldenBallMinWinRate}% trở lên.
          </p>
        )}
      </Section>


      <p className="text-xs text-slate-400">
        Đúng hạn = đánh dấu xong trước hạn chót. Quá hạn chưa xong tính là thua. Deadline đã xóa hẳn khỏi thùng rác
        không còn được tính.
      </p>
    </div>
  )
}


// ---------- Các khối nhỏ ----------

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-night-800 dark:bg-night-900">
      <h3 className="mb-3 font-semibold">{title}</h3>
      {children}
    </section>
  )
}


interface StatTileProps {
  label: string
  value: string
  detail: string

  /** Màu riêng của ô: viền và nền nhạt */
  color: string
}


function StatTile({ label, value, detail, color }: StatTileProps) {
  return (
    <div
      className="card-enter rounded-2xl border p-4"
      style={{ borderColor: `${color}66`, background: `linear-gradient(135deg, ${color}26, ${color}08)` }}
    >
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{detail}</p>
    </div>
  )
}


/** Thắng/thua không chỉ dựa vào màu: có thêm dấu ✓ / ✗ và chữ cho trình đọc màn hình. */
function RecentForm({ results }: { results: MatchResult[] }) {
  return (
    <div>
      <ol className="flex flex-wrap gap-2" aria-label="Kết quả các trận gần nhất, cũ đến mới">
        {results.map((result, index) => (
          <li
            key={index}
            className={`grid size-8 place-items-center rounded-full text-sm font-bold ${
              result === 'win'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                : 'bg-red-500/15 text-red-700 dark:text-red-400'
            }`}
            aria-label={result === 'win' ? 'Đúng hạn' : 'Trễ hạn'}
            title={result === 'win' ? 'Đúng hạn' : 'Trễ hạn'}
          >
            {result === 'win' ? '✓' : '✗'}
          </li>
        ))}
      </ol>

      <p className="mt-2 text-xs text-slate-400">Cũ → mới · ✓ đúng hạn · ✗ trễ hạn</p>
    </div>
  )
}


// ---------- Biểu đồ nhiệt ----------

// Một màu vàng, nhạt → đậm theo số deadline hoàn thành. Nền tối dùng bậc riêng.
const heatLevelClasses = [
  'bg-slate-100 dark:bg-night-800',
  'bg-amber-200 dark:bg-amber-900',
  'bg-amber-300 dark:bg-amber-700',
  'bg-amber-500 dark:bg-amber-500',
  'bg-amber-700 dark:bg-amber-300',
]

const weekdayLabels = ['T2', '', 'T4', '', 'T6', '', 'CN']


function heatLevel(count: number): number {
  return Math.min(count, heatLevelClasses.length - 1)
}


function Heatmap({ weeks }: { weeks: HeatmapDay[][] }) {
  // Ghi tên tháng ở cột tuần có ngày mùng 1, hoặc ở cột đầu tiên
  const monthLabels = weeks.map((week, index) => {
    const firstOfMonth = week.find((day) => day.date.getDate() === 1)
    const labelDay = firstOfMonth ?? (index === 0 ? week[0] : null)

    return labelDay ? `Th${labelDay.date.getMonth() + 1}` : ''
  })


  return (
    <div className="overflow-x-auto">
      <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `auto repeat(${weeks.length}, 14px)` }}>
        {/* Hàng tên tháng */}
        <span />
        {monthLabels.map((label, index) => (
          <span key={index} className="h-4 overflow-visible whitespace-nowrap text-[10px] text-slate-400">
            {label}
          </span>
        ))}

        {/* 7 hàng: thứ Hai → Chủ nhật */}
        {weekdayLabels.map((weekdayLabel, dayOfWeek) => (
          <HeatmapRow key={dayOfWeek} label={weekdayLabel} days={weeks.map((week) => week[dayOfWeek])} />
        ))}
      </div>


      <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-400">
        <span>Ít</span>
        {heatLevelClasses.map((levelClass) => (
          <span key={levelClass} className={`size-3.5 rounded-[3px] ${levelClass}`} />
        ))}
        <span>Nhiều</span>
      </div>
    </div>
  )
}


function HeatmapRow({ label, days }: { label: string; days: HeatmapDay[] }) {
  return (
    <>
      <span className="pr-1 text-[10px] leading-[14px] text-slate-400">{label}</span>

      {days.map((day) => {
        const description = `${format(day.date, 'dd/MM')}: ${day.completedCount} deadline hoàn thành`

        return day.isFuture ? (
          <span key={day.dateKey} className="size-[14px]" />
        ) : (
          <span
            key={day.dateKey}
            className={`size-[14px] rounded-[3px] ${heatLevelClasses[heatLevel(day.completedCount)]}`}
            title={description}
            aria-label={description}
            role="img"
          />
        )
      })}
    </>
  )
}
