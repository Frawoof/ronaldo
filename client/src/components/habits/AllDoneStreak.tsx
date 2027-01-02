interface AllDoneStreakProps {
  streak: number
  bestStreak: number

  /** Số việc của hôm nay, và số việc đã tick */
  totalCount: number
  doneCount: number
}


/** Chuỗi chung của tab Việc: số ngày liên tiếp làm xong hết mọi việc. */
export function AllDoneStreak({ streak, bestStreak, totalCount, doneCount }: AllDoneStreakProps) {
  const leftCount = totalCount - doneCount
  const isAllDone = totalCount > 0 && leftCount === 0

  return (
    <section
      aria-label="Chuỗi xong hết việc"
      data-flip-id="all-done-streak"
      className={`flex items-center gap-4 rounded-2xl border px-4 py-3 transition-colors duration-500 ${
        isAllDone ? 'border-gold/60 bg-gold/10' : 'border-slate-200 bg-white dark:border-night-800 dark:bg-night-900'
      }`}
    >
      <span className={`text-4xl transition-[filter,opacity] duration-500 ${streak > 0 ? '' : 'opacity-40 grayscale'}`} aria-hidden="true">
        🔥
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold leading-snug">
          <span key={streak} className="badge-bump inline-block tabular-nums">
            {streak}
          </span>{' '}
          ngày xong hết việc
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{describeToday(streak, totalCount, leftCount)}</p>
      </div>

      <div className="shrink-0 text-center leading-tight text-slate-500 dark:text-slate-400">
        <span className="block text-xl font-bold tabular-nums">{bestStreak}</span>
        <span className="text-xs">dài nhất</span>
      </div>
    </section>
  )
}


function describeToday(streak: number, totalCount: number, leftCount: number): string {
  if (totalCount === 0) return 'Hôm nay không có việc nào, chuỗi giữ nguyên.'
  if (leftCount === 0) return 'Hôm nay xong hết rồi!'

  return `Còn ${leftCount} việc hôm nay để lên ${streak + 1} ngày.`
}
