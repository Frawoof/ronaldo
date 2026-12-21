// Kiểu dữ liệu khớp với DeadlineResponse / SaveDeadlineRequest bên backend.
// Mọi mốc thời gian là chuỗi ISO theo UTC.

export type Priority = 'low' | 'normal' | 'high'

export type Recurrence = 'none' | 'weekly' | 'monthly'


export interface ChecklistItem {
  id: string
  title: string
  isDone: boolean
}


export interface Deadline {
  id: string
  title: string
  dueAt: string
  note: string | null
  link: string | null
  priority: Priority
  tagId: string | null
  recurrence: Recurrence
  reminderOffsetsMinutes: number[]
  checklist: ChecklistItem[]
  completedAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}


export interface SaveDeadlineInput {
  title: string
  dueAt: string
  note: string | null
  link: string | null
  priority: Priority
  tagId: string | null
  recurrence: Recurrence
  reminderOffsetsMinutes: number[]

  /** id = null nghĩa là bước mới */
  checklist: { id: string | null; title: string; isDone: boolean }[]
}


/** Đánh dấu xong deadline lặp lại thì backend tạo luôn kỳ tiếp theo. */
export interface CompleteDeadlineResult {
  deadline: Deadline
  nextOccurrence: Deadline | null
}


/** Các tab xem danh sách. */
export type DeadlineView = 'today' | 'week' | 'all' | 'trash' | 'stats'


/** Mức độ gấp, dùng để tô màu thẻ deadline. */
export type Urgency = 'done' | 'overdue' | 'urgent' | 'soon' | 'normal'
