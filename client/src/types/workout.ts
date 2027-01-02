// Kiểu dữ liệu khớp với WorkoutContracts.cs bên backend. Ngày là chuỗi "yyyy-MM-dd".

export interface WorkoutPhase {
  from: string

  /** Tập theo thứ cố định (0 = Chủ nhật); rỗng = theo chu kỳ tập / nghỉ */
  weekdays: number[]
  trainDays: number
  restDays: number

  /** Một ngày là "ngày tập thứ nhất" của chu kỳ */
  cycleStart: string
}


export interface WorkoutPlan {
  /** Các lịch đã dùng, cũ trước mới sau. Đổi lịch không làm đổi những ngày đã qua. */
  phases: WorkoutPhase[]
  skippedDates: string[]
  pauses: { from: string; resumedOn: string | null }[]
  reminderMinutes: number | null
}


export interface WorkoutExercise {
  name: string
  sets: number

  /** Số lần mỗi hiệp, dạng chữ để ghi được "8-12" */
  reps: string
}


/** Một buổi tập trong lịch, ví dụ "Ngực - vai" */
export interface Workout {
  id: string
  name: string
  exercises: WorkoutExercise[]
}


export interface SessionSet {
  /** kg; null = không dùng tạ */
  weight: number | null
  reps: number | null
}


export interface SessionExercise {
  name: string
  sets: SessionSet[]
}


export interface SaveSessionInput {
  workoutId: string | null
  workoutName: string
  note: string
  exercises: SessionExercise[]
}


/** Một buổi đã tập, mỗi ngày một buổi */
export interface WorkoutSession extends SaveSessionInput {
  date: string
}


export interface WorkoutData {
  plan: WorkoutPlan | null
  workouts: Workout[]

  /** Cũ trước mới sau */
  sessions: WorkoutSession[]
}


export interface SavePlanInput {
  weekdays: number[]
  trainDays: number
  restDays: number
  cycleStart: string
  reminderMinutes: number | null
  workouts: { id: string | null; name: string; exercises: WorkoutExercise[] }[]
}
