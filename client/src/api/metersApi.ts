import type { Habit } from '../types/habit'
import type { CreateMeterInput, Meter } from '../types/meter'
import { request } from './httpClient'


const basePath = '/api/meters'


export function getMeters(): Promise<Meter[]> {
  return request<Meter[]>('GET', basePath)
}


export function createMeter(input: CreateMeterInput): Promise<Meter> {
  return request<Meter>('POST', basePath, input)
}


export function saveReading(id: string, date: string, value: number): Promise<Meter> {
  return request<Meter>('PUT', `${basePath}/${id}/readings/${date}`, { value })
}


export function deleteReading(id: string, date: string): Promise<Meter> {
  return request<Meter>('DELETE', `${basePath}/${id}/readings/${date}`)
}


export function deleteMeter(id: string): Promise<void> {
  return request<void>('DELETE', `${basePath}/${id}`)
}


/** Ghi một lần làm xong, kèm số trên đồng hồ lúc đó. */
export function checkHabitAtValue(habitId: string, date: string, value: number): Promise<Habit> {
  return request<Habit>('PUT', `/api/habits/${habitId}/meter-checks/${date}`, { value })
}


export function deleteMeterCheck(habitId: string, date: string): Promise<Habit> {
  return request<Habit>('DELETE', `/api/habits/${habitId}/meter-checks/${date}`)
}
