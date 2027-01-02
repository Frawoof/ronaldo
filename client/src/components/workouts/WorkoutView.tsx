import { useState } from 'react'
import type { WorkoutStore } from '../../hooks/useWorkouts'
import type { SaveSessionInput } from '../../types/workout'
import { toDayNumber, weekdayOf } from '../../utils/habits'
import { formatDate } from '../../utils/meters'
import { describePhase, describeSets, findLastExercise, findNewRecords, isPlanPaused, nextWorkout, planDays, workoutStreaks } from '../../utils/workouts'
import { ErrorBanner } from '../ErrorBanner'
import { FlipList } from '../FlipList'
import { PlanDialog } from './PlanDialog'
import { SessionDialog } from './SessionDialog'
import { WorkoutWeeks } from './WorkoutWeeks'


interface WorkoutViewProps {
  store: WorkoutStore
  today: string

  /** Vừa ghi xong buổi tập của hôm nay */
  onWorkoutDone: () => void
}


const visibleHistory = 10

const secondaryClass =
  'h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold hover:border-gold hover:bg-gold/10 dark:border-night-700'


/** Tab Thể dục: hôm nay tập gì, chuỗi, lịch hai tuần và các buổi đã tập. */
export function WorkoutView({ store, today, onWorkoutDone }: WorkoutViewProps) {
  const { data } = store

  const [isPlanOpen, setIsPlanOpen] = useState(false)
  const [openDate, setOpenDate] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [newRecords, setNewRecords] = useState<string[]>([])
  const [showsAll, setShowsAll] = useState(false)


  if (store.isLoading) return <p className="py-12 text-center text-slate-500">Đang tải...</p>

  const planDialog = isPlanOpen && <PlanDialog data={data} today={today} onSave={store.savePlan} onClose={() => setIsPlanOpen(false)} />

  if (!data.plan) {
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <p className="text-lg font-semibold">Chưa có lịch tập</p>
        <p className="mt-1 max-w-sm text-slate-500 dark:text-slate-400">
          Chọn tập mấy ngày nghỉ mấy ngày, thêm các buổi và bài tập. Ngày nghỉ vẫn tính vào chuỗi.
        </p>

        <button type="button" onClick={() => setIsPlanOpen(true)} className="mt-5 h-12 rounded-2xl bg-gold px-6 font-semibold text-night-950 hover:bg-gold-dark">
          Lập lịch tập
        </button>

        {planDialog}
      </div>
    )
  }


  const todayNumber = toDayNumber(today)
  const thisMonday = todayNumber - ((weekdayOf(todayNumber) + 6) % 7)
  const [todayPlan] = planDays(data, today, todayNumber, 1)
  const { streak, bestStreak } = workoutStreaks(data, today)
  const isPaused = isPlanPaused(data.plan, todayNumber)
  const todaySession = data.sessions.find((session) => session.date === today)

  // Buổi tới lượt: đứng sau buổi tập gần nhất trước hôm nay
  const upNext = nextWorkout(data.workouts, data.sessions.findLast((session) => session.date < (openDate ?? today))?.workoutId ?? null)

  const history = [...data.sessions].reverse()

  const run = async (action: Promise<string | null>) => setMessage(await action)


  const saveSession = async (date: string, input: SaveSessionInput) => {
    const isNewToday = date === today && !todaySession
    const records = findNewRecords(data, input.exercises, date)
    const problem = await store.saveSession(date, input)

    if (!problem) {
      setNewRecords(records)
      if (isNewToday) onWorkoutDone()
    }

    return problem
  }


  const headline = {
    done: `Đã tập: ${todayPlan.workoutName}`,
    train: `Hôm nay tập: ${todayPlan.workoutName}`,
    rest: 'Hôm nay nghỉ',
    skipped: isPaused ? 'Đang tạm dừng' : 'Hôm nay xin nghỉ',
    missed: '',
    none: '',
  }[todayPlan.kind]

  const hint = {
    done: todaySession ? `${todaySession.exercises.length} bài` : '',
    train: '',
    rest: streak > 0 ? 'Ngày nghỉ vẫn được cộng vào chuỗi.' : 'Tập buổi đầu tiên để bắt đầu chuỗi.',
    skipped: isPaused ? 'Chuỗi được giữ nguyên tới khi tập lại.' : 'Chuỗi giữ nguyên, không cộng.',
    missed: '',
    none: '',
  }[todayPlan.kind]


  return (
    <FlipList className="flex flex-col gap-6">
      {message && <ErrorBanner message={message} onDismiss={() => setMessage(null)} />}

      {newRecords.length > 0 && (
        <p role="status" data-flip-id="records" className="rounded-2xl border border-gold/60 bg-gold/15 px-4 py-3 font-semibold text-gold-dark dark:text-gold">
          🏆 Kỷ lục mới: {newRecords.join(', ')}
        </p>
      )}


      <section aria-label="Hôm nay" data-flip-id="today" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-night-800 dark:bg-night-900">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 key={headline} className="card-enter break-words text-xl font-bold leading-snug">{headline}</h2>
            {hint && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{hint}</p>}
          </div>

          <div className={`shrink-0 text-center leading-tight ${streak > 0 ? '' : 'opacity-40 grayscale'}`} title={`Chuỗi ${streak} ngày`}>
            <span className="block text-2xl font-black tabular-nums">🔥{' '}
              <span key={streak} className="badge-bump inline-block">
                {streak}
              </span>
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">dài nhất {bestStreak}</span>
          </div>
        </div>

        {todayPlan.kind === 'train' && upNext && upNext.exercises.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-night-700">
            {upNext.exercises.map((exercise, index) => {
              const last = findLastExercise(data, exercise.name, today)

              return (
                <li key={index} className="flex flex-wrap items-baseline gap-x-3 py-2">
                  <span className="min-w-0 flex-1 break-words font-medium">{exercise.name}</span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    {last ? describeSets(last.sets) : `${exercise.sets} hiệp${exercise.reps ? ` × ${exercise.reps}` : ''}`}
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {todayPlan.kind === 'done' ? (
            <button type="button" onClick={() => setOpenDate(today)} className={secondaryClass}>
              Xem / sửa buổi tập
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setOpenDate(today)}
              className={todayPlan.kind === 'train' ? 'h-11 flex-1 rounded-xl bg-gold px-5 font-semibold text-night-950 hover:bg-gold-dark' : secondaryClass}
            >
              {todayPlan.kind === 'train' ? 'Bắt đầu tập' : 'Vẫn muốn tập'}
            </button>
          )}

          {todayPlan.kind === 'train' && (
            <button type="button" onClick={() => void run(store.setTodaySkipped(true))} className={secondaryClass}>
              Nghỉ hôm nay
            </button>
          )}

          {todayPlan.kind === 'skipped' && !isPaused && (
            <button type="button" onClick={() => void run(store.setTodaySkipped(false))} className={secondaryClass}>
              Bỏ xin nghỉ
            </button>
          )}
        </div>
      </section>


      <section aria-label="Lịch tập" data-flip-id="weeks" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 flex-1 text-lg font-bold">{describePhase(data.plan.phases.at(-1)!)}</h2>

          <button type="button" onClick={() => setIsPlanOpen(true)} className={secondaryClass}>
            Sửa lịch
          </button>
          <button type="button" onClick={() => void run(store.setPaused(!isPaused))} className={secondaryClass}>
            {isPaused ? 'Tập lại' : 'Tạm dừng'}
          </button>
        </div>

        <WorkoutWeeks days={planDays(data, today, thisMonday, 14)} today={today} onOpenDay={setOpenDate} />
        <p className="text-xs text-slate-500 dark:text-slate-400">Quên ghi? Bấm vào ngày đó để ghi bù.</p>
      </section>


      {history.length > 0 && (
        <section aria-label="Đã tập" className="flex flex-col gap-3">
          <h2 data-flip-id="history" className="text-lg font-bold">
            Đã tập <span className="text-base font-semibold text-slate-500 dark:text-slate-400">{history.length} buổi</span>
          </h2>

          <ul className="flex flex-col gap-2">
            {(showsAll ? history : history.slice(0, visibleHistory)).map((session) => (
              <li key={session.date} data-flip-id={session.date}>
                <button
                  type="button"
                  onClick={() => setOpenDate(session.date)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left hover:border-gold/60 dark:border-night-800 dark:bg-night-900"
                >
                  <span className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 break-words font-semibold">{session.workoutName}</span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">{formatDate(session.date)}</span>
                  </span>

                  {session.exercises.map((exercise, index) => (
                    <span key={index} className="mt-1 block break-words text-sm text-slate-600 dark:text-slate-300">
                      {exercise.name}: {describeSets(exercise.sets)}
                    </span>
                  ))}

                  {session.note && <span className="mt-1 block whitespace-pre-line break-words text-sm italic text-slate-500 dark:text-slate-400">{session.note}</span>}
                </button>
              </li>
            ))}
          </ul>

          {!showsAll && history.length > visibleHistory && (
            <button type="button" onClick={() => setShowsAll(true)} className={`self-center ${secondaryClass}`}>
              Xem tất cả
            </button>
          )}
        </section>
      )}


      {planDialog}

      {openDate && (
        <SessionDialog
          key={openDate}
          data={data}
          date={openDate}
          suggestedWorkout={upNext}
          onSave={(input) => saveSession(openDate, input)}
          onDelete={() => store.deleteSession(openDate)}
          onClose={() => setOpenDate(null)}
        />
      )}
    </FlipList>
  )
}
