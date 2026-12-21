import { useRef, useState, type DragEvent } from 'react'
import { useCustomMedia, type CustomMedia } from '../hooks/useCustomMedia'
import { matchesAccept } from '../utils/fileTypes'
import { deleteMedia, saveMedia, type MediaKey } from '../utils/mediaStore'
import { isSoundEnabled, playSiuuu, setSoundEnabled } from '../utils/siuuuSound'
import { readVideoSize, saveVideoSize, videoSizeOptions, type VideoSize } from '../utils/videoSize'
import { ChipGroup } from './ChipGroup'
import { Switch } from './Switch'


const maxVideoBytes = 60 * 1024 * 1024
const maxSoundBytes = 5 * 1024 * 1024


/**
 * Chọn video góc màn hình và tiếng SIUUU từ máy. File lưu ngay trên thiết bị này.
 */
export function MediaSettings() {
  const customVideo = useCustomMedia('cornerVideo')
  const customSound = useCustomMedia('siuuuSound')

  const [soundEnabled, setSoundEnabledState] = useState(isSoundEnabled)
  const [videoSize, setVideoSize] = useState<VideoSize>(readVideoSize)


  return (
    <section className="flex flex-col gap-5">
      <h3 className="font-semibold">Video & âm thanh</h3>

      <MediaPicker
        title="Video góc màn hình"
        hint="MP4, WebM hoặc GIF, tối đa 60MB. Khung tự theo tỉ lệ video (dọc, ngang, vuông). Có tiếng thì bấm biểu tượng loa trên video để bật."
        accept="video/*,image/gif"
        acceptLabel="video hoặc GIF"
        mediaKey="cornerVideo"
        maxBytes={maxVideoBytes}
        media={customVideo}
        defaultLabel="Đang dùng video mặc định"
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-medium">Cỡ video</span>

        <ChipGroup
          ariaLabel="Cỡ video"
          options={videoSizeOptions}
          isSelected={(value) => value === videoSize}
          onToggle={(value) => {
            setVideoSize(value)
            saveVideoSize(value)
          }}
        />
      </div>


      <div className="flex flex-col gap-3">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <span>
            <span className="block font-medium">Tiếng SIUUU</span>
            <span className="block text-sm text-slate-500 dark:text-slate-400">
              Khi hoàn thành deadline, và khi có thông báo lúc đang mở app
            </span>
          </span>

          <Switch
            checked={soundEnabled}
            onChange={(value) => {
              setSoundEnabledState(value)
              setSoundEnabled(value)
            }}
            label="Bật tiếng SIUUU"
          />
        </div>

        <MediaPicker
          title="File âm thanh"
          hint="MP3, M4A, WAV..., tối đa 5MB. Không chọn thì dùng tiếng chuông có sẵn."
          accept="audio/*"
          acceptLabel="âm thanh"
          mediaKey="siuuuSound"
          maxBytes={maxSoundBytes}
          media={customSound}
          defaultLabel="Đang dùng tiếng mặc định"
          extraButton={{ label: 'Nghe thử', onClick: () => playSiuuu(true) }}
        />
      </div>
    </section>
  )
}


interface MediaPickerProps {
  title: string
  hint: string
  accept: string

  /** Tên loại file cho câu báo lỗi, ví dụ "video hoặc GIF" */
  acceptLabel: string

  mediaKey: MediaKey
  maxBytes: number
  media: CustomMedia
  defaultLabel: string
  extraButton?: { label: string; onClick: () => void }
}


function MediaPicker(props: MediaPickerProps) {
  const { title, hint, accept, acceptLabel, mediaKey, maxBytes, media, defaultLabel, extraButton } = props

  const inputRef = useRef<HTMLInputElement>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)


  /** Dùng chung cho bấm "Chọn file…" và kéo thả */
  const acceptFile = async (file: File) => {
    if (!matchesAccept(file, accept)) {
      setErrorMessage(`"${file.name}" không phải file ${acceptLabel}.`)
      return
    }

    if (file.size > maxBytes) {
      setErrorMessage(`File quá lớn (${formatSize(file.size)}). Tối đa ${formatSize(maxBytes)}.`)
      return
    }

    try {
      setErrorMessage(null)
      await saveMedia(mediaKey, file)
    } catch {
      setErrorMessage('Không lưu được file trên máy này (bộ nhớ trình duyệt có thể đã đầy).')
    }
  }


  // ---------- Kéo thả ----------

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    // Phải chặn mặc định thì trình duyệt mới cho thả vào đây (không mở file sang tab mới)
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsDragOver(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    // Rê qua phần tử con bên trong cũng sinh dragleave: chỉ tắt khi thật sự rời vùng
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false)
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragOver(false)

    const file = event.dataTransfer.files[0]

    if (file) {
      void acceptFile(file)
    }
  }


  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col gap-2 rounded-xl border-2 border-dashed p-3 transition-colors duration-150 ${
        isDragOver
          ? 'border-gold bg-gold/10'
          : 'border-slate-300 dark:border-night-700'
      }`}
    >
      <p className="font-medium">{title}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">{hint}</p>

      <p className="truncate text-sm">
        {media.url ? `📁 ${media.fileName ?? 'File đã chọn'} (${formatSize(media.sizeBytes)})` : defaultLabel}
      </p>

      {/* Vùng thả file */}
      <div
        className={`grid place-items-center rounded-lg py-4 text-center text-sm transition-colors duration-150 ${
          isDragOver
            ? 'bg-gold/20 font-semibold text-gold-dark dark:text-gold'
            : 'bg-slate-100 text-slate-500 dark:bg-night-800 dark:text-slate-400'
        }`}
      >
        {isDragOver ? '⬇️ Thả vào đây' : `Kéo thả file ${acceptLabel} vào đây`}
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''

            if (file) {
              void acceptFile(file)
            }
          }}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="h-10 rounded-lg bg-gold px-3 text-sm font-semibold text-night-950"
        >
          Chọn file…
        </button>

        {extraButton && (
          <button
            type="button"
            onClick={extraButton.onClick}
            className="h-10 rounded-lg px-3 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-100 dark:ring-night-700 dark:hover:bg-night-800"
          >
            {extraButton.label}
          </button>
        )}

        {media.url && (
          <button
            type="button"
            onClick={() => void deleteMedia(mediaKey)}
            className="h-10 rounded-lg px-3 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950"
          >
            Dùng mặc định
          </button>
        )}
      </div>

      {errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}
    </div>
  )
}


function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)}MB` : `${Math.round(bytes / 1024)}KB`
}
