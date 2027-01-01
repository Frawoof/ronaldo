import { describe, expect, it } from 'vitest'
import type { Habit } from '../types/habit'
import type { Meter } from '../types/meter'
import { formatValue, meterTaskStatus, parseValue } from './meters'


const meter = (perDay: number | null, ...readings: [string, number][]): Meter => ({
  id: 'm', name: 'Xe', unit: 'km', perDay, readings: readings.map(([date, value]) => ({ date, value })),
})

const oil = (extra: Partial<Habit> = {}): Habit => ({
  id: 'h', name: 'Thay dầu', icon: '', color: '#f97316', schedule: 'meter', weekdays: [], intervalDays: 0, reminderMinutes: null,
  pauses: [], checkedDates: [], startDate: '2027-01-01', startValue: 10000, meterId: 'm', everyAmount: 2000, everyMonths: null,
  meterChecks: [], ...extra,
})


describe('việc theo số', () => {
  it('còn bao nhiêu, đoán ngày tới mốc', () => {
    expect(meterTaskStatus(oil(), meter(50, ['2027-01-11', 10500]), '2027-01-11')).toMatchObject({
      state: 'ok', text: 'Còn 1.500 km · chừng 10/02/2027', progress: 0.25,
    })

    // 10 ngày chưa ghi số: cộng thêm phần đoán
    expect(meterTaskStatus(oil(), meter(50, ['2027-01-11', 10500]), '2027-01-21').text).toBe('Còn khoảng 1.000 km · chừng 10/02/2027')
    expect(meterTaskStatus(oil(), meter(null, ['2027-01-11', 10500]), '2027-01-21').text).toBe('Còn 1.500 km')
  })

  it('tới mốc thật, tới mốc theo đoán, tới hạn theo tháng', () => {
    expect(meterTaskStatus(oil(), meter(50, ['2027-02-15', 12120]), '2027-02-15')).toMatchObject({ state: 'due', text: 'Quá 120 km' })
    expect(meterTaskStatus(oil(), meter(50, ['2027-01-11', 10500]), '2027-02-10').state).toBe('maybe')
    expect(meterTaskStatus(oil({ everyMonths: 6 }), meter(null, ['2027-01-01', 10000]), '2027-07-01').state).toBe('due')
    expect(meterTaskStatus(oil({ everyMonths: 6 }), meter(null, ['2027-01-01', 10000]), '2027-06-30').text).toBe('Còn 2.000 km · chừng 01/07/2027')
  })

  it('chuỗi đúng hạn cho trễ 10%', () => {
    const history = (...values: number[]) => oil({ meterChecks: values.map((value, index) => ({ date: `2027-0${index + 2}-01`, value })) })
    const now = meter(null, ['2027-05-01', 20000])

    expect(meterTaskStatus(history(12000, 14200), now, '2027-05-01').streak).toBe(2)
    expect(meterTaskStatus(history(12000, 14300), now, '2027-05-01').streak).toBe(0)
    expect(meterTaskStatus(history(13000, 15000), now, '2027-05-01').streak).toBe(1)
  })

  it('đọc và viết số', () => {
    expect([formatValue(950), formatValue(1234567)]).toEqual(['950', '1.234.567'])
    expect([parseValue('12.340'), parseValue(' 12 340 '), parseValue('12a'), parseValue('')]).toEqual([12340, 12340, null, null])
  })
})
