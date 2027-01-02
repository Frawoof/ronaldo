import { describe, expect, it } from 'vitest'
import type { Habit } from '../types/habit'
import { allDoneStreaks, describeDue, describeSchedule, habitStatus, localDateText, minutesToTime, timeToMinutes, toDayNumber, weekdayOf } from './habits'


function habit(extra: Partial<Habit> = {}): Habit {
  return {
    id: 'h', name: 'Creatine', icon: '💪', color: '#22c55e', schedule: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6],
    intervalDays: 0, startDate: '2027-01-01', reminderMinutes: null, pauses: [], checkedDates: [],
    meterId: null, everyAmount: 0, everyMonths: null, startValue: 0, meterChecks: [], ...extra,
  }
}

const days = (...numbers: number[]) => numbers.map((day) => `2027-01-${String(day).padStart(2, '0')}`)
const on = (day: number) => days(day)[0]


describe('ngày', () => {
  it('thứ trong tuần và ngày địa phương', () => {
    expect(weekdayOf(toDayNumber('2027-01-01'))).toBe(5)
    expect(weekdayOf(toDayNumber('2027-01-03'))).toBe(0)
    expect(localDateText(new Date(2027, 0, 1, 23, 59))).toBe('2027-01-01')
    expect([minutesToTime(485), timeToMinutes('08:05')]).toEqual(['08:05', 485])
  })
})


describe('việc hằng ngày', () => {
  it('hôm nay chưa tick thì chuỗi chưa đứt', () => {
    const status = habitStatus(habit({ checkedDates: days(1, 2, 3) }), on(4))

    expect(status).toMatchObject({ streak: 3, isForToday: true, isDoneToday: false, daysLeft: 0 })
  })

  it('bỏ một ngày thì đếm lại, chuỗi dài nhất vẫn giữ', () => {
    expect(habitStatus(habit({ checkedDates: days(1, 2, 3, 5) }), on(5))).toMatchObject({ streak: 1, bestStreak: 3 })
    expect(habitStatus(habit({ checkedDates: days(1, 2) }), on(5))).toMatchObject({ streak: 0, bestStreak: 2 })
  })

  it('tick bù trước ngày bắt đầu: hở một ngày ở giữa vẫn là đứt chuỗi', () => {
    expect(habitStatus(habit({ startDate: on(4), checkedDates: days(1, 3, 4) }), on(4))).toMatchObject({ streak: 2, bestStreak: 2 })
  })

  it('chỉ làm T2, T4, T6: các ngày khác không làm đứt chuỗi', () => {
    // 1/1/2027 là thứ Sáu, 4/1 là thứ Hai
    const gym = habit({ weekdays: [1, 3, 5], checkedDates: days(1, 4) })

    expect(habitStatus(gym, on(5))).toMatchObject({ streak: 2, isForToday: false, daysLeft: 1 })
    expect(describeSchedule(gym)).toBe('T2, T4, T6')
  })

  it('tạm dừng không mất chuỗi', () => {
    const paused = habit({ checkedDates: days(1, 2), pauses: [{ from: on(3), resumedOn: null }] })
    const resumed = habit({ checkedDates: days(1, 2, 8), pauses: [{ from: on(3), resumedOn: on(8) }] })

    expect(habitStatus(paused, on(7))).toMatchObject({ streak: 2, isPaused: true, isForToday: false, daysLeft: null })
    expect(habitStatus(resumed, on(8)).streak).toBe(3)
  })
})


describe('chuỗi xong hết việc', () => {
  const creatine = (...checked: number[]) => habit({ checkedDates: days(...checked) })
  const pillow = (...checked: number[]) => habit({ schedule: 'interval', weekdays: [], intervalDays: 2, checkedDates: days(...checked) })

  it('chỉ cộng ngày xong hết, việc chưa tới hạn không tính', () => {
    expect(allDoneStreaks([creatine(1, 2, 3), pillow(1, 3)], on(3)).streak).toBe(3)
  })

  it('thiếu một việc: hôm nay thì chưa đứt, qua ngày thì về 0', () => {
    expect(allDoneStreaks([creatine(1, 2, 3), pillow(1)], on(3))).toEqual({ streak: 2, bestStreak: 2 })
    expect(allDoneStreaks([creatine(1, 2, 3, 4), pillow(1, 4)], on(4))).toEqual({ streak: 1, bestStreak: 2 })
  })

  it('việc thêm sau không làm đứt những ngày trước đó', () => {
    expect(allDoneStreaks([creatine(1, 2, 3), habit({ startDate: on(3), checkedDates: days(3) })], on(3)).streak).toBe(3)
  })

  it('ngày không có việc, tạm dừng, việc theo km: không cộng, không đứt', () => {
    expect(allDoneStreaks([pillow(1, 3)], on(4)).streak).toBe(2)
    expect(allDoneStreaks([creatine(1, 2), habit({ pauses: [{ from: on(1), resumedOn: null }] }), habit({ schedule: 'meter' })], on(2)).streak).toBe(2)
    expect(allDoneStreaks([], on(2))).toEqual({ streak: 0, bestStreak: 0 })
  })
})


describe('việc mỗi 2 ngày', () => {
  const pillow = (...checked: number[]) => habit({ schedule: 'interval', weekdays: [], intervalDays: 2, checkedDates: days(...checked) })

  it('tới hạn tính từ lần làm gần nhất', () => {
    expect(habitStatus(pillow(), on(1)).isForToday).toBe(true)
    expect(habitStatus(pillow(1), on(2))).toMatchObject({ isForToday: false, daysLeft: 1, streak: 1 })
    expect(habitStatus(pillow(1), on(3))).toMatchObject({ isForToday: true, daysLeft: 0 })
  })

  it('trễ 1 ngày vẫn giữ chuỗi, trễ 2 ngày thì mất', () => {
    const late = habitStatus(pillow(1, 3), on(6))

    expect(late).toMatchObject({ streak: 2, daysLeft: -1 })
    expect(describeDue(late)).toContain('vẫn giữ chuỗi')
    expect(habitStatus(pillow(1, 3, 6), on(6)).streak).toBe(3)
    expect(habitStatus(pillow(1, 3), on(7))).toMatchObject({ streak: 0, bestStreak: 2 })
  })

  it('ngày tạm dừng không tính', () => {
    const item = { ...pillow(1), pauses: [{ from: on(2), resumedOn: on(10) }] }

    expect(habitStatus(item, on(10))).toMatchObject({ streak: 1, daysLeft: 1 })
  })
})
