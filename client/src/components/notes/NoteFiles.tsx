import { useState } from 'react'
import type { NoteFile, SubjectNote } from '../../types/note'
import { formatFileSize, isViewableImage, noteFileUrl, viewerKind } from '../../utils/noteFiles'
import { FileTypeBadge } from './FileTypeBadge'
import { FileViewer } from './FileViewer'


const documentClasses =
  'flex max-w-full items-center gap-2.5 self-end rounded-xl border border-slate-200 py-1.5 pl-1.5 pr-3 text-left transition-colors hover:border-gold hover:bg-gold/10 dark:border-night-700'


/** File đính kèm của note: ảnh hiện hình nhỏ. Bấm vào ảnh, PDF, Word, Excel thì xem trong app; loại khác thì tải về. */
export function NoteFiles({ note }: { note: SubjectNote }) {
  const [openFile, setOpenFile] = useState<NoteFile | null>(null)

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
          onClick={() => setOpenFile(file)}
          aria-label={`Xem ảnh ${file.name}`}
          title={file.name}
          className="size-20 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition-colors hover:border-gold dark:border-night-700 dark:bg-night-800"
        >
          <img src={noteFileUrl(note.id, file)} alt="" loading="lazy" draggable={false} className="size-full object-cover" />
        </button>
      ))}

      {documents.map((file) =>
        viewerKind(file.name) ? (
          <button key={file.id} type="button" onClick={() => setOpenFile(file)} title={`Xem ${file.name}`} className={documentClasses}>
            <DocumentLabel file={file} />
          </button>
        ) : (
          <a
            key={file.id}
            href={noteFileUrl(note.id, file)}
            download={file.name}
            draggable={false}
            title={`Tải về ${file.name}`}
            className={documentClasses}
          >
            <DocumentLabel file={file} />
          </a>
        ),
      )}

      {openFile && (
        <FileViewer file={openFile} url={noteFileUrl(note.id, openFile)} onClose={() => setOpenFile(null)} />
      )}
    </div>
  )
}


function DocumentLabel({ file }: { file: NoteFile }) {
  return (
    <>
      <FileTypeBadge name={file.name} />

      <span className="min-w-0">
        <span className="block truncate font-medium">{file.name}</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">{formatFileSize(file.sizeBytes)}</span>
      </span>
    </>
  )
}
