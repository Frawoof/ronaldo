// Lưu bản sao dữ liệu gần nhất trên máy, để mở app khi mất mạng vẫn xem được.
// Chỉ để XEM: thêm/sửa khi offline sẽ báo lỗi và cần thử lại khi có mạng.

const cachePrefix = 'ronaldo.cache.'


export function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(cachePrefix + key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}


export function writeCache<T>(key: string, value: T): void {
  try {
    localStorage.setItem(cachePrefix + key, JSON.stringify(value))
  } catch {
    // Bộ nhớ đầy hoặc trình duyệt chặn: bỏ qua, app vẫn chạy bình thường
  }
}


/** Gọi khi đăng xuất, để người sau trên cùng máy không thấy dữ liệu cũ. */
export function clearAllCaches(): void {
  Object.keys(localStorage)
    .filter((key) => key.startsWith(cachePrefix))
    .forEach((key) => localStorage.removeItem(key))
}
