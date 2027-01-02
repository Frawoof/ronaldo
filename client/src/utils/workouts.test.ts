import { describe, expect, it } from 'vitest'
import type { WorkoutData, WorkoutPhase, WorkoutSession } from '../types/workout'
import { toDayNumber } from './habits'
import { bestWeight, describeSets, findExtraExercises, findLastExercise, findNewRecords, parseDecimal, planDays, workoutStreaks } from './workouts'


const on = (day: number) => `2027-01-${String(day).padStart(2, '0')}`

const phase = (extra: Partial<WorkoutPhase> = {}): WorkoutPhase => ({
  from: on(1), weekdays: [], trainDays: 2, restDays: 1, cycleStart: on(1), ...extra,
})

const session = (day: number, workoutId = 'a', weight = 40): WorkoutSession => ({
  date: on(day), workoutId, workoutName: workoutId, note: '', exercises: [{ name: 'Bench', sets: [{ weight, reps: 10 }] }],
})

const data = (sessions: WorkoutSession[], phases = [phase()], extra = {}): WorkoutData => ({
  plan: { phases, skippedDates: [], pauses: [], reminderMinutes: null, ...extra },
  workouts: ['a', 'b', 'c'].map((id) => ({ id, name: id, exercises: [] })),
  sessions,
})

const kinds = (value: WorkoutData, today: number, from: number, count: number) =>
  planDays(value, on(today), toDayNumber(on(from)), count).map((day) => day.workoutName ?? day.kind)


describe('lịch tập', () => {
  it('tập 2 nghỉ 1, ba buổi xoay vòng', () => {
    expect(kinds(data([]), 1, 1, 8)).toEqual(['a', 'b', 'rest', 'c', 'a', 'rest', 'b', 'c'])
    expect(kinds(data([session(1)]), 2, 1, 4)).toEqual(['a', 'b', 'rest', 'c'])
  })

  it('xem từ giữa tuần sau vẫn đúng lượt', () => {
    expect(kinds(data([]), 1, 4, 2)).toEqual(['c', 'a'])
  })

  it('theo thứ: T2, T4, T6', () => {
    // 1/1/2027 là thứ Sáu
    expect(kinds(data([], [phase({ weekdays: [1, 3, 5] })]), 1, 1, 6)).toEqual(['a', 'rest', 'rest', 'b', 'rest', 'c'])
  })
})


describe('chuỗi', () => {
  it('ngày nghỉ cũng cộng, hôm nay chưa tập thì chưa đứt', () => {
    expect(workoutStreaks(data([session(1), session(2)]), on(3)).streak).toBe(3)
    expect(workoutStreaks(data([session(1), session(2)]), on(4)).streak).toBe(3)
  })

  it('bỏ buổi thì về 0, ngày nghỉ sau đó không tự cộng', () => {
    expect(workoutStreaks(data([session(1)]), on(3))).toEqual({ streak: 0, bestStreak: 1 })
    expect(workoutStreaks(data([]), on(3)).streak).toBe(0)
  })

  it('xin nghỉ hoặc tạm dừng: không cộng, không đứt', () => {
    expect(workoutStreaks(data([session(1)], [phase(), phase({ from: on(3), cycleStart: on(2) })], { skippedDates: [on(2)] }), on(3)).streak).toBe(1)
    expect(workoutStreaks(data([session(1)], [phase()], { pauses: [{ from: on(2), resumedOn: null }] }), on(20)).streak).toBe(1)
  })

  it('đổi lịch không tính lại ngày cũ', () => {
    const everyDay = phase({ from: on(4), trainDays: 1, restDays: 0, cycleStart: on(4) })

    expect(workoutStreaks(data([session(1), session(2), session(4)], [phase(), everyDay]), on(4)).streak).toBe(4)
  })
})


describe('mức tạ', () => {
  const history = data([session(1, 'a', 40), session(2, 'b', 45), session(4, 'c', 42.5)])

  it('lần trước, nặng nhất, kỷ lục mới', () => {
    expect(findLastExercise(history, ' bench ', on(5))).toMatchObject({ date: on(4), sets: [{ weight: 42.5 }] })
    expect(bestWeight(history, 'Bench', on(5))).toBe(45)
    expect(findNewRecords(history, [{ name: 'Bench', sets: [{ weight: 47.5, reps: 5 }] }], on(5))).toEqual(['Bench'])
    expect(findNewRecords(history, [{ name: 'Bench', sets: [{ weight: 45, reps: 5 }] }, { name: 'Mới', sets: [{ weight: 99, reps: 1 }] }], on(5))).toEqual([])
  })

  it('bài tập thêm ở lần trước của đúng buổi đó', () => {
    expect(findExtraExercises(history, 'a', ['Squat'], on(5))).toEqual(['Bench'])
    expect(findExtraExercises(history, 'a', ['bench '], on(5))).toEqual([])
    expect(findExtraExercises(history, 'a', [], on(1))).toEqual([])
  })

  it('đọc số và viết gọn', () => {
    expect([parseDecimal('22,5'), parseDecimal(' 40 '), parseDecimal(''), parseDecimal('4a')]).toEqual([22.5, 40, null, undefined])
    expect(describeSets([{ weight: 40, reps: 10 }, { weight: 40, reps: 8 }, { weight: 45, reps: 6 }])).toBe('40kg × 10, 8 · 45kg × 6')
    expect(describeSets([{ weight: null, reps: 15 }, { weight: null, reps: 12 }])).toBe('15, 12 lần')
  })
})
