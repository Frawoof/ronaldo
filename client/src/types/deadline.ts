// Kiểu dữ liệu khớp với DeadlineResponse / SaveDeadlineRequest bên backend.
// Mọi mốc thời gian là chuỗi ISO theo UTC.

export interface Deadline {
  id: string
  title: string
  dueAt: string
  note: string | null
  link: string | null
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
}


/** Các tab xem danh sách. */
export type DeadlineView = 'today' | 'week' | 'all' | 'trash'


/** Mức độ gấp, dùng để tô màu thẻ deadline. */
export type Urgency = 'done' | 'overdue' | 'urgent' | 'soon' | 'normal'
