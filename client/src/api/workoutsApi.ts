import type { SavePlanInput, SaveSessionInput, WorkoutData } from '../types/workout'
import { request } from './httpClient'


// Thao tác nào cũng trả về toàn bộ dữ liệu mới
const basePath = '/api/workouts'


export function getWorkoutData(): Promise<WorkoutData> {
  return request<WorkoutData>('GET', basePath)
}


export function savePlan(input: SavePlanInput): Promise<WorkoutData> {
  return request<WorkoutData>('PUT', `${basePath}/plan`, input)
}


export function pausePlan(isPaused: boolean): Promise<WorkoutData> {
  return request<WorkoutData>('PUT', `${basePath}/plan/pause`, { isPaused })
}


export function setTodaySkipped(isSkipped: boolean): Promise<WorkoutData> {
  return request<WorkoutData>(isSkipped ? 'PUT' : 'DELETE', `${basePath}/skips/today`)
}


export function saveSession(date: string, input: SaveSessionInput): Promise<WorkoutData> {
  return request<WorkoutData>('PUT', `${basePath}/sessions/${date}`, input)
}


export function deleteSession(date: string): Promise<WorkoutData> {
  return request<WorkoutData>('DELETE', `${basePath}/sessions/${date}`)
}
