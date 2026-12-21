/**
 * File có khớp với chuỗi "accept" của ô chọn file không, ví dụ "video/*,image/gif".
 * Cần khi kéo thả: trình duyệt không tự lọc loại file như lúc bấm "Chọn file…".
 */
export function matchesAccept(file: File, accept: string): boolean {
  const mimeType = file.type.toLowerCase()

  return accept
    .split(',')
    .map((rule) => rule.trim().toLowerCase())
    .some((rule) => (rule.endsWith('/*') ? mimeType.startsWith(rule.slice(0, -1)) : mimeType === rule))
}
