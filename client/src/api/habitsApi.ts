import type { Habit, SaveHabitInput } from '../types/habit'
import { request } from './httpClient'


const basePath = '/api/habits'


export function getHabits(): Promise<Habit[]> {
  return request<Habit[]>('GET', basePath)
}


export function createHabit(input: SaveHabitInput): Promise<Habit> {
  return request<Habit>('POST', basePath, input)
}


export function updateHabit(id: string, input: SaveHabitInput): Promise<Habit> {
  return request<Habit>('PUT', `${basePath}/${id}`, input)
}


export function pauseHabit(id: string, isPaused: boolean): Promise<Habit> {
  return request<Habit>('PUT', `${basePath}/${id}/pause`, { isPaused })
}


export function setHabitCheck(id: string, date: string, isChecked: boolean): Promise<Habit> {
  return request<Habit>(isChecked ? 'PUT' : 'DELETE', `${basePath}/${id}/checks/${date}`)
}


export function deleteHabit(id: string): Promise<void> {
  return request<void>('DELETE', `${basePath}/${id}`)
}
