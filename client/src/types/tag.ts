export interface Tag {
  id: string
  name: string

  /** "#rrggbb" */
  color: string

  /** Bảng điểm của môn; rỗng = chưa dùng */
  grades: GradeItem[]

  /** Điểm cả môn muốn đạt (hệ 10) */
  targetScore: number | null
}


/** Một cột điểm, ví dụ "Giữa kỳ" chiếm 40%. */
export interface GradeItem {
  id: string
  name: string

  /** Phần trăm trong điểm cả môn */
  weight: number

  /** Điểm hệ 10; null = chưa có điểm */
  score: number | null
}


export interface SaveGradesInput {
  grades: GradeItem[]
  targetScore: number | null
}


export interface SaveTagInput {
  name: string
  color: string
}
