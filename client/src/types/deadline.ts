// Kiểu dữ liệu khớp với DeadlineResponse / SaveDeadlineRequest bên backend.
// Mọi mốc thời gian là chuỗi ISO theo UTC.

export type Priority = 'low' | 'normal' | 'high'

export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly'

/** Bài phải nộp (bài tập, báo cáo, bài nhóm...) hoặc lịch kiểm tra / thi */
export type DeadlineKind = 'assignment' | 'exam'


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
  kind: DeadlineKind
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
  kind: DeadlineKind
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


/** Các mục trên menu. */
export type DeadlineView = 'all' | 'exams' | 'today' | 'week' | 'habits' | 'notes' | 'stats' | 'trash'


/** Cách sắp xếp danh sách */
export type SortMode = 'due' | 'priority' | 'newest' | 'title'


/** Mức độ gấp, dùng để tô màu thẻ deadline. */
export type Urgency = 'done' | 'overdue' | 'urgent' | 'soon' | 'normal'
