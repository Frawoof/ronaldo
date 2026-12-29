import { useState, type MouseEvent } from 'react'
import type { ReorderHandleProps } from '../../hooks/useReorder'
import type { SubjectNote } from '../../types/note'
import type { Tag } from '../../types/tag'
import { formatEditedAgo } from '../../utils/dateUtils'
import { linkify } from '../../utils/linkify'
import { noteHeading } from '../../utils/noteFilters'
import { GripIcon, PencilIcon, PinIcon, TrashIcon } from '../icons'
import { TagBadge } from '../TagBadge'


interface NoteCardProps {
  note: SubjectNote
  tag: Tag | null
  now: Date

  /** Hiện tên môn trên thẻ (khi tìm kiếm trong tất cả các môn) */
  showSubject: boolean

  /** Vừa thêm xong: nảy vào và sáng lên */
  isNew: boolean

  /** Có giá trị khi đang ở chế độ tự kéo thả */
  handleProps?: ReorderHandleProps
  isDragging?: boolean

  onEdit: () => void
  onTogglePin: () => void
  onDelete: () => Promise<boolean>
}


/** Đợi thẻ trượt đi xong mới xóa thật (khớp với .card-leave trong index.css) */
const leaveAnimationMs = 260

const actionClass =
  'grid size-10 place-items-center rounded-xl text-slate-400 transition-all duration-150 hover:scale-110 active:scale-95'


export function NoteCard(props: NoteCardProps) {
  const { note, tag, now, isNew, handleProps, isDragging = false } = props

  // Chỉ chạy hiệu ứng lúc thẻ mới hiện ra; kéo thả đổi chỗ thẻ thì không chạy lại
  const [isEntering, setIsEntering] = useState(true)
  const [isLeaving, setIsLeaving] = useState(false)

  const heading = noteHeading(note)


  const openUnlessInteractive = (event: MouseEvent<HTMLElement>) => {
    const isSelectingText = Boolean(window.getSelection()?.toString())

    if (!isSelectingText && !(event.target as HTMLElement).closest('button, a')) {
      props.onEdit()
    }
  }


  const handleDelete = async () => {
    setIsLeaving(true)
    await new Promise((resolve) => window.setTimeout(resolve, leaveAnimationMs))

    if (!(await props.onDelete())) {
      setIsLeaving(false)
    }
  }


  const effectClass = isLeaving ? 'card-leave' : isNew ? 'card-new' : isEntering ? 'card-enter' : ''

  return (
    <article
      onClick={openUnlessInteractive}
      onAnimationEnd={() => setIsEntering(false)}
      className={`${effectClass} flex cursor-pointer items-start gap-2 rounded-2xl border border-l-4 border-slate-200 bg-white p-4 shadow-sm transition-[box-shadow,background-color] duration-200 hover:bg-amber-50/60 hover:shadow-lg hover:shadow-gold/15 dark:border-night-800 dark:bg-night-900 dark:hover:bg-night-800 dark:hover:shadow-gold/10 ${
        isDragging ? 'shadow-2xl shadow-gold/30 ring-2 ring-gold/60' : ''
      }`}
      style={{ borderLeftColor: tag?.color ?? '#64748b' }}
    >
      {handleProps && (
        <button
          type="button"
          {...handleProps}
          aria-label={`Kéo để đổi chỗ "${heading}" (hoặc dùng phím mũi tên lên, xuống)`}
          title="Kéo để đổi chỗ"
          className={`-ml-2 grid h-10 w-8 shrink-0 touch-none place-items-center rounded-lg text-slate-400 hover:bg-gold/15 hover:text-gold-dark dark:hover:text-gold ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <GripIcon />
        </button>
      )}


      <div className="min-w-0 flex-1">
        {props.showSubject && (
          <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            {tag ? <TagBadge tag={tag} /> : 'Chung'}
          </p>
        )}

        {note.title && <h3 className="break-words text-xl font-semibold leading-snug">{note.title}</h3>}

        {note.content && (
          <p className={`whitespace-pre-line break-words text-[1.0625rem] leading-relaxed text-slate-700 dark:text-slate-200 ${note.title ? 'mt-1' : ''}`}>
            {linkify(note.content)}
          </p>
        )}

        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {formatEditedAgo(new Date(note.updatedAt), now)}
        </p>
      </div>


      <div className="-mr-2 -mt-1 flex shrink-0">
        <button
          type="button"
          onClick={props.onTogglePin}
          aria-pressed={note.isPinned}
          aria-label={note.isPinned ? `Bỏ ghim "${heading}"` : `Ghim "${heading}" lên đầu`}
          title={note.isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
          className={`${actionClass} ${note.isPinned ? 'text-gold-dark dark:text-gold' : ''} hover:bg-gold/15 hover:text-gold-dark dark:hover:text-gold`}
        >
          <PinIcon fill={note.isPinned ? 'currentColor' : 'none'} />
        </button>

        {/* Điện thoại: bấm vào thẻ là sửa, nên bớt nút bút chì cho chữ có chỗ */}
        <button
          type="button"
          onClick={props.onEdit}
          aria-label={`Sửa "${heading}"`}
          title="Sửa"
          className={`${actionClass} hidden hover:bg-sky-500/15 hover:text-sky-500 sm:grid`}
        >
          <PencilIcon />
        </button>

        <button
          type="button"
          onClick={() => void handleDelete()}
          aria-label={`Xóa "${heading}"`}
          title="Xóa"
          className={`${actionClass} hover:bg-red-500/15 hover:text-red-500`}
        >
          <TrashIcon />
        </button>
      </div>
    </article>
  )
}
