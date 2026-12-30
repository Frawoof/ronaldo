import { useRef } from 'react'
import type { NoteFile } from '../../types/note'
import { acceptedFileTypes, formatFileSize } from '../../utils/noteFiles'
import { CloseIcon, PaperclipIcon } from '../icons'
import { FileTypeBadge } from './FileTypeBadge'


interface NoteFilePickerProps {
  /** File đã lưu trên server (trừ những file vừa bấm xóa) */
  savedFiles: NoteFile[]

  /** File vừa chọn, bấm Lưu mới tải lên */
  newFiles: File[]

  onAddFiles: (files: File[]) => void
  onRemoveSaved: (fileId: string) => void
  onRemoveNew: (index: number) => void
}


/** Phần đính kèm trong ô soạn note: nút chọn file và danh sách file, bỏ bớt được. */
export function NoteFilePicker({ savedFiles, newFiles, onAddFiles, onRemoveSaved, onRemoveNew }: NoteFilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="flex flex-col gap-2">
      {savedFiles.length + newFiles.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {savedFiles.map((file) => (
            <FileRow key={file.id} name={file.name} sizeBytes={file.sizeBytes} onRemove={() => onRemoveSaved(file.id)} />
          ))}

          {newFiles.map((file, index) => (
            <FileRow key={index} name={file.name} sizeBytes={file.size} isNew onRemove={() => onRemoveNew(index)} />
          ))}
        </ul>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:border-gold hover:bg-gold/5 hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
      >
        <PaperclipIcon width={18} height={18} />
        Đính kèm ảnh, Word, Excel, PDF...
        <span className="hidden lg:inline">(hoặc kéo thả vào đây)</span>
      </button>

      <input
        ref={inputRef}
        type="file"
        multiple
        hidden
        accept={acceptedFileTypes}
        aria-label="Chọn file đính kèm"
        onChange={(event) => {
          onAddFiles([...(event.target.files ?? [])])

          // Để chọn lại đúng file đó lần nữa vẫn nhận
          event.target.value = ''
        }}
      />
    </div>
  )
}


interface FileRowProps {
  name: string
  sizeBytes: number
  isNew?: boolean
  onRemove: () => void
}


function FileRow({ name, sizeBytes, isNew = false, onRemove }: FileRowProps) {
  return (
    <li className="flex items-center gap-2.5 rounded-xl bg-slate-100 p-1.5 text-sm dark:bg-night-800">
      <FileTypeBadge name={name} />

      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name}</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">
          {formatFileSize(sizeBytes)}
          {isNew && ' · chưa tải lên'}
        </span>
      </span>

      <button
        type="button"
        onClick={onRemove}
        aria-label={`Bỏ file ${name}`}
        title="Bỏ file"
        className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500"
      >
        <CloseIcon width={16} height={16} />
      </button>
    </li>
  )
}
