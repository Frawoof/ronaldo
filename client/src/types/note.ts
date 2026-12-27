// Kiểu dữ liệu khớp với NoteResponse / SaveNoteRequest bên backend.


/** Một note nhỏ của môn học, ví dụ "Tính điểm: B × C". */
export interface SubjectNote {
  id: string

  /** Môn (tag) của note; null = nhóm "Chung" */
  tagId: string | null

  title: string
  content: string
  isPinned: boolean

  /** Thứ tự khi tự kéo thả: số nhỏ đứng trước */
  sortOrder: number

  /** Có giá trị = đang nằm trong thùng rác */
  deletedAt: string | null

  createdAt: string

  /** Lần cuối sửa chữ hoặc đổi môn (ghim, kéo thả không tính) */
  updatedAt: string
}


export interface SaveNoteInput {
  title: string
  content: string
  tagId: string | null
}


/** Cách sắp xếp note trong một môn. Note ghim luôn đứng đầu. */
export type NoteSortMode = 'recent' | 'title' | 'manual'
