import { fileExtension } from './noteFiles'


/** Ảnh nhẹ hơn mức này thì để nguyên */
const smallEnoughBytes = 500 * 1024

const maxSide = 2000
const jpegQuality = 0.85


/**
 * Thu nhỏ ảnh chụp trước khi tải lên: ảnh điện thoại 5MB còn vài trăm KB mà vẫn đọc rõ chữ.
 * Ảnh .heic của iPhone đổi luôn sang .jpg nếu trình duyệt đọc được. Không thu nhỏ được thì trả về file gốc.
 */
export async function shrinkImage(file: File): Promise<File> {
  const extension = fileExtension(file.name)
  const isHeic = extension === 'heic'
  const isPhoto = ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(extension)

  if (!isPhoto || (!isHeic && file.size <= smallEnoughBytes)) {
    return file
  }

  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)

    const context = canvas.getContext('2d')!

    // JPEG không có nền trong suốt: lót trắng để không thành nền đen
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', jpegQuality))

    if (!blob || (!isHeic && blob.size >= file.size)) {
      return file
    }

    return new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' })
  } catch {
    return file
  }
}
