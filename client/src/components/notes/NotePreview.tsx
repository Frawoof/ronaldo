import type { ReactNode } from 'react'
import { useFileDrop } from '../../hooks/useFileDrop'
import { useLeaveAnimation } from '../../hooks/useLeaveAnimation'
import type { SubjectNote } from '../../types/note'
import { linkify } from '../../utils/linkify'
import { noteHeading } from '../../utils/noteFilters'
import { IconButton } from '../IconButton'
import { PencilIcon, PinIcon, TrashIcon } from '../icons'
import { NoteFiles } from './NoteFiles'


interface NotePreviewProps {
  note: SubjectNote

  /** Ô soạn note khi đang sửa; null = chỉ xem */
  editor: ReactNode | null

  onEdit: () => void
  onDelete: () => Promise<boolean>

  /** Thả file từ máy tính vào note */
  onAttachFiles: (files: File[]) => Promise<void>
}


/** Link dài chỉ chiếm một dòng cho đỡ rối; bấm hoặc copy vẫn ra link đầy đủ */
const oneLineLinkClasses = '[&_p_a]:inline-block [&_p_a]:max-w-full [&_p_a]:truncate [&_p_a]:align-bottom'


/** Một note trên thẻ môn: chữ to như khi mở ra, dài quá 3 dòng thì cắt bớt, sửa và xóa được ngay. */
export function NotePreview({ note, editor, onEdit, onDelete, onAttachFiles }: NotePreviewProps) {
  const { isLeaving, leaveThenDelete } = useLeaveAnimation(onDelete)
  const { isDropTarget, isHandlingDrop, dropProps } = useFileDrop(onAttachFiles)

  const heading = noteHeading(note)


  if (editor) {
    return <li className="py-3">{editor}</li>
  }


  return (
    <li
      className={`flex items-start gap-2 py-3 text-[1.0625rem] leading-relaxed ${isLeaving ? 'card-leave' : ''} ${
        isDropTarget ? 'rounded-xl bg-gold/10 ring-2 ring-gold' : ''
      }`}
      {...dropProps}
    >
      {note.isPinned && <PinIcon width={16} height={16} fill="currentColor" className="mt-1.5 shrink-0 text-gold" />}

      <div className={`min-w-0 flex-1 ${oneLineLinkClasses}`}>
        {note.title && <p className="line-clamp-3 break-words font-semibold">{linkify(note.title)}</p>}

        {note.content && (
          <p className="line-clamp-3 whitespace-pre-line break-words text-slate-700 dark:text-slate-200">
            {linkify(note.content)}
          </p>
        )}

        <NoteFiles note={note} />
        {isHandlingDrop && <p className="mt-2 text-sm text-gold-dark dark:text-gold">Đang tải file lên...</p>}
      </div>

      {/* Lề âm: nút to dễ bấm mà không làm dòng note cao thêm */}
      <div className="-my-2 -mr-2 flex shrink-0">
        <IconButton label={`Sửa "${heading}"`} onClick={onEdit} tone="edit">
          <PencilIcon />
        </IconButton>

        <IconButton label={`Xóa "${heading}"`} onClick={() => void leaveThenDelete()} tone="danger">
          <TrashIcon />
        </IconButton>
      </div>
    </li>
  )
}
