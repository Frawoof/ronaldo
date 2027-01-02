// Ngày tập / ngày nghỉ, chuỗi và mức tạ của tab Thể dục.
// Quy tắc ngày tập và buổi tới cũng có ở backend (WorkoutCalendar.cs) để gửi lời nhắc:
// đổi ở đây thì đổi cả bên đó.

import type { SessionExercise, SessionSet, Workout, WorkoutData, WorkoutPhase, WorkoutPlan } from '../types/workout'
import { toDateText, toDayNumber, weekdayOf, weekdayOptions } from './habits'


export type DayKind =
  /** Đã tập */
  | 'done'
  /** Ngày tập, hôm nay hoặc sắp tới */
  | 'train'
  | 'rest'
  /** Ngày tập đã qua mà không tập */
  | 'missed'
  /** Xin nghỉ hoặc đang tạm dừng */
  | 'skipped'
  /** Trước khi lập lịch */
  | 'none'


export interface PlanDay {
  date: string
  kind: DayKind

  /** Tên buổi đã tập, hoặc buổi dự kiến */
  workoutName: string | null
}


// ---------- Lịch ----------

export function isPlanPaused(plan: WorkoutPlan, day: number): boolean {
  return plan.pauses.some(
    (pause) => day >= toDayNumber(pause.from) && (pause.resumedOn === null || day < toDayNumber(pause.resumedOn)),
  )
}


/** Vị trí trong chu kỳ, 0 = ngày tập thứ nhất. */
export function cyclePosition(phase: WorkoutPhase, day: number): number {
  const length = phase.trainDays + phase.restDays

  return (((day - toDayNumber(phase.cycleStart)) % length) + length) % length
}


function isTrainingDay(phase: WorkoutPhase, day: number): boolean {
  return phase.weekdays.length > 0 ? phase.weekdays.includes(weekdayOf(day)) : cyclePosition(phase, day) < phase.trainDays
}


function dayKind(data: WorkoutData, sessionDates: Set<string>, day: number, today: number): DayKind {
  const { plan } = data
  const date = toDateText(day)

  if (sessionDates.has(date)) return 'done'

  const phase = plan?.phases.findLast((item) => item.from <= date)

  if (!plan || !phase) return 'none'
  if (plan.skippedDates.includes(date) || isPlanPaused(plan, day)) return 'skipped'
  if (!isTrainingDay(phase, day)) return 'rest'

  return day < today ? 'missed' : 'train'
}


/** Buổi đứng sau buổi này trong vòng; không tìm thấy thì là buổi đầu. */
export function nextWorkout(workouts: Workout[], lastWorkoutId: string | null): Workout | null {
  const lastIndex = workouts.findIndex((workout) => workout.id === lastWorkoutId)

  return workouts.length > 0 ? workouts[(lastIndex + 1) % workouts.length] : null
}


/** Các ngày liên tiếp kèm tên buổi; ngày sắp tới thì xếp buổi theo vòng. */
export function planDays(data: WorkoutData, todayText: string, fromDay: number, count: number): PlanDay[] {
  const today = toDayNumber(todayText)
  const sessionByDate = new Map(data.sessions.map((session) => [session.date, session]))
  const sessionDates = new Set(sessionByDate.keys())
  const days: PlanDay[] = []

  let lastWorkoutId = data.sessions.findLast((session) => session.date <= todayText)?.workoutId ?? null

  // Đi từ hôm nay để xếp đúng lượt, kể cả khi chỉ cần xem từ giữa tuần sau
  for (let day = Math.min(fromDay, today); day < fromDay + count; day++) {
    const date = toDateText(day)
    const kind = dayKind(data, sessionDates, day, today)
    let workoutName = sessionByDate.get(date)?.workoutName ?? null

    if (kind === 'train') {
      const workout = nextWorkout(data.workouts, lastWorkoutId)
      workoutName = workout?.name ?? null
      lastWorkoutId = workout?.id ?? null
    }

    if (day >= fromDay) days.push({ date, kind, workoutName })
  }

  return days
}


// ---------- Chuỗi ----------

/**
 * Số ngày liên tiếp theo đúng lịch. Ngày nghỉ cũng được cộng, nhưng phải có buổi tập mở đầu chuỗi
 * (không tập buổi nào thì nghỉ bao nhiêu cũng là 0). Xin nghỉ, tạm dừng: không cộng, không đứt.
 */
export function workoutStreaks(data: WorkoutData, todayText: string): { streak: number; bestStreak: number } {
  const firstDate = data.plan?.phases[0]?.from

  if (!firstDate) return { streak: 0, bestStreak: 0 }

  const today = toDayNumber(todayText)
  const sessionDates = new Set(data.sessions.map((session) => session.date))

  let streak = 0
  let bestStreak = 0

  for (let day = toDayNumber(firstDate); day <= today; day++) {
    const kind = dayKind(data, sessionDates, day, today)

    if (kind === 'done' || (kind === 'rest' && streak > 0)) streak++
    if (kind === 'missed') streak = 0

    bestStreak = Math.max(bestStreak, streak)
  }

  return { streak, bestStreak }
}


// ---------- Mức tạ ----------

const toKey = (name: string) => name.trim().toLowerCase()


/** Lần gần nhất tập bài này trước ngày đã cho, dù ở buổi nào. */
export function findLastExercise(data: WorkoutData, name: string, beforeDate: string): { date: string; sets: SessionSet[] } | null {
  const session = data.sessions.findLast(
    (item) => item.date < beforeDate && item.exercises.some((exercise) => toKey(exercise.name) === toKey(name) && exercise.sets.length > 0),
  )

  const exercise = session?.exercises.find((item) => toKey(item.name) === toKey(name))

  return session && exercise ? { date: session.date, sets: exercise.sets } : null
}


/** Các bài lần trước tập thêm ở buổi này mà lần này chưa có trong danh sách. */
export function findExtraExercises(data: WorkoutData, workoutId: string | null, currentNames: string[], beforeDate: string): string[] {
  if (workoutId === null) return []

  const lastSession = data.sessions.findLast((session) => session.date < beforeDate && session.workoutId === workoutId)
  const current = new Set(currentNames.map(toKey))

  return [...new Set(lastSession?.exercises.map((exercise) => exercise.name))].filter((name) => !current.has(toKey(name)))
}


/** Mức tạ nặng nhất từng nâng ở bài này trước ngày đã cho. */
export function bestWeight(data: WorkoutData, name: string, beforeDate: string): number | null {
  const weights = data.sessions
    .filter((session) => session.date < beforeDate)
    .flatMap((session) => session.exercises)
    .filter((exercise) => toKey(exercise.name) === toKey(name))
    .flatMap((exercise) => exercise.sets.map((set) => set.weight ?? 0))

  const best = Math.max(0, ...weights)

  return best > 0 ? best : null
}


/** Các bài vừa vượt mức tạ nặng nhất trước đó. Lần đầu tập thì không tính là kỷ lục. */
export function findNewRecords(data: WorkoutData, exercises: SessionExercise[], date: string): string[] {
  return exercises
    .filter((exercise) => {
      const previousBest = bestWeight(data, exercise.name, date)

      return previousBest !== null && exercise.sets.some((set) => (set.weight ?? 0) > previousBest)
    })
    .map((exercise) => exercise.name)
}


// ---------- Chữ hiển thị ----------

/** "40kg × 10, 10, 8"; mỗi hiệp một mức tạ thì "40kg × 10 · 45kg × 8" */
export function describeSets(sets: SessionSet[]): string {
  const groups: { weight: number | null; reps: string[] }[] = []

  for (const set of sets) {
    const current = groups.at(-1)
    const reps = set.reps === null ? '?' : String(set.reps)

    if (current && current.weight === set.weight) current.reps.push(reps)
    else groups.push({ weight: set.weight, reps: [reps] })
  }

  return groups
    .map(({ weight, reps }) => (weight === null ? `${reps.join(', ')} lần` : `${weight}kg × ${reps.join(', ')}`))
    .join(' · ')
}


export function describePhase(phase: WorkoutPhase): string {
  if (phase.weekdays.length > 0) {
    return `Tập ${weekdayOptions.filter((option) => phase.weekdays.includes(option.value)).map((option) => option.label).join(', ')}`
  }

  return phase.restDays === 0 ? 'Tập mỗi ngày' : `Tập ${phase.trainDays} nghỉ ${phase.restDays}`
}


/** "22,5" hoặc "22.5" → 22.5; trống → null; không phải số → undefined */
export function parseDecimal(text: string): number | null | undefined {
  const normalized = text.trim().replace(',', '.')

  if (normalized === '') return null

  return /^\d{1,4}(\.\d{0,2})?$/.test(normalized) ? Number(normalized) : undefined
}
