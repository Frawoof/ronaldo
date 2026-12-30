import { useState } from 'react'
import type { NoteFile, SubjectNote } from '../../types/note'
import { formatFileSize, isViewableImage, noteFileUrl } from '../../utils/noteFiles'
import { FileTypeBadge } from './FileTypeBadge'
import { ImageViewer } from './ImageViewer'


/** File đính kèm của note: ảnh hiện hình nhỏ, bấm để xem lớn; tài liệu thì bấm để tải về. */
export function NoteFiles({ note }: { note: SubjectNote }) {
  const [openImage, setOpenImage] = useState<NoteFile | null>(null)

  if (note.files.length === 0) {
    return null
  }

  const images = note.files.filter((file) => isViewableImage(file.name))
  const documents = note.files.filter((file) => !isViewableImage(file.name))

  return (
    <div className="mt-2 flex flex-wrap gap-2 text-sm leading-normal">
      {images.map((file) => (
        <button
          key={file.id}
          type="button"
          onClick={() => setOpenImage(file)}
          aria-label={`Xem ảnh ${file.name}`}
          title={file.name}
          className="size-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition-colors hover:border-gold dark:border-night-700 dark:bg-night-800"
        >
          <img src={noteFileUrl(note.id, file)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
        </button>
      ))}

      {documents.map((file) => (
        <a
          key={file.id}
          href={noteFileUrl(note.id, file)}
          download={file.name}
          draggable={false}
          title={`Tải về ${file.name}`}
          className="flex max-w-full items-center gap-2.5 self-end rounded-xl border border-slate-200 py-1.5 pl-1.5 pr-3 transition-colors hover:border-gold hover:bg-gold/10 dark:border-night-700"
        >
          <FileTypeBadge name={file.name} />

          <span className="min-w-0">
            <span className="block truncate font-medium">{file.name}</span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">{formatFileSize(file.sizeBytes)}</span>
          </span>
        </a>
      ))}

      {openImage && (
        <ImageViewer file={openImage} url={noteFileUrl(note.id, openImage)} onClose={() => setOpenImage(null)} />
      )}
    </div>
  )
}
