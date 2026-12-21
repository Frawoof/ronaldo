import { useEffect, useState } from 'react'
import { loadMedia, mediaChangedEvent, type MediaKey } from '../utils/mediaStore'


export interface CustomMedia {
  /** Địa chỉ blob: để gán vào <video>/<img>/<audio>; null = chưa chọn file riêng */
  url: string | null
  isImage: boolean
  fileName: string | null
  sizeBytes: number
}

const emptyMedia: CustomMedia = { url: null, isImage: false, fileName: null, sizeBytes: 0 }


/**
 * File người dùng đã chọn trong Cài đặt (lưu trên máy). Tự cập nhật khi đổi file.
 */
export function useCustomMedia(key: MediaKey): CustomMedia {
  const [media, setMedia] = useState<CustomMedia>(emptyMedia)


  useEffect(() => {
    let currentUrl: string | null = null
    let isCancelled = false

    const load = async () => {
      const blob = await loadMedia(key)

      if (isCancelled) return

      if (currentUrl) URL.revokeObjectURL(currentUrl)
      currentUrl = blob ? URL.createObjectURL(blob) : null

      setMedia(
        blob
          ? {
              url: currentUrl,
              isImage: blob.type.startsWith('image/'),
              fileName: blob instanceof File ? blob.name : null,
              sizeBytes: blob.size,
            }
          : emptyMedia,
      )
    }

    const reloadIfMine = (event: Event) => {
      if ((event as CustomEvent<MediaKey>).detail === key) {
        void load()
      }
    }

    void load()
    window.addEventListener(mediaChangedEvent, reloadIfMine)

    return () => {
      isCancelled = true
      window.removeEventListener(mediaChangedEvent, reloadIfMine)

      if (currentUrl) URL.revokeObjectURL(currentUrl)
    }
  }, [key])


  return media
}
