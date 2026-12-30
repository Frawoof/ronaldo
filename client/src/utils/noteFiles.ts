import type { NoteFile } from '../types/note'


// Các giới hạn này khớp với NoteFileRules.cs bên backend (backend vẫn kiểm tra lại)
export const maxFileBytes = 10 * 1024 * 1024
export const maxFilesPerNote = 10

const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp']

const allowedExtensions = [
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'pdf', 'txt', 'csv', 'zip', 'rar', 'heic',
  ...imageExtensions,
]

/** Cho thuộc tính `accept` của ô chọn file */
export const acceptedFileTypes = ['image/*', ...allowedExtensions.map((extension) => `.${extension}`)].join(',')


export function fileExtension(name: string): string {
  return name.includes('.') ? name.split('.').pop()!.toLowerCase() : ''
}


/** Ảnh mà trình duyệt nào cũng hiện được. */
export function isViewableImage(name: string): boolean {
  return imageExtensions.includes(fileExtension(name))
}


/** Cách xem file ngay trong app; null = chỉ tải về được (PowerPoint, .doc và .xls đời cũ, zip...). */
export function viewerKind(name: string): 'image' | 'pdf' | 'word' | 'excel' | null {
  const extension = fileExtension(name)

  if (isViewableImage(name)) return 'image'
  if (extension === 'pdf') return 'pdf'
  if (extension === 'docx') return 'word'
  if (extension === 'xlsx' || extension === 'csv') return 'excel'

  return null
}


export function noteFileUrl(noteId: string, file: NoteFile): string {
  return `/api/notes/${noteId}/files/${file.id}`
}


/** 1536 → "2 KB", 2621440 → "2.5 MB" */
export function formatFileSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024)

  return megabytes >= 1 ? `${megabytes.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}


/** Chia các file vừa chọn thành file nhận được và lý do từ chối những file còn lại. */
export function checkFiles(files: File[], currentCount: number): { accepted: File[]; problems: string[] } {
  const accepted: File[] = []
  const problems: string[] = []

  for (const file of files) {
    if (!allowedExtensions.includes(fileExtension(file.name))) {
      problems.push(`Không nhận loại file này: ${file.name}`)
    } else if (file.size === 0) {
      problems.push(`File "${file.name}" trống.`)
    } else if (file.size > maxFileBytes) {
      problems.push(`File "${file.name}" nặng quá 10MB.`)
    } else if (currentCount + accepted.length >= maxFilesPerNote) {
      problems.push(`Mỗi note tối đa ${maxFilesPerNote} file, bỏ qua "${file.name}".`)
    } else {
      accepted.push(file)
    }
  }

  return { accepted, problems }
}
