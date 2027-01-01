// Kiểu dữ liệu khớp với MeterResponse bên backend.

export interface MeterReading {
  /** "yyyy-MM-dd" */
  date: string
  value: number
}


/** Một đồng hồ đếm, ví dụ số km của xe. Nhiều việc dùng chung một đồng hồ. */
export interface Meter {
  id: string
  name: string

  /** Ví dụ "km" */
  unit: string

  /** Cũ trước mới sau, luôn có ít nhất một số */
  readings: MeterReading[]

  /** Trung bình mỗi ngày tăng bao nhiêu; null = chưa đủ số để đoán */
  perDay: number | null
}


export interface CreateMeterInput {
  name: string
  unit: string
  date: string
  value: number
}
