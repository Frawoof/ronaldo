import type { ReactNode } from 'react'
import { useReorder, type ReorderHandleProps } from '../../hooks/useReorder'
import type { SubjectNote } from '../../types/note'


/** Phần kéo thả mà thẻ note cần; không có gì khi danh sách không cho kéo */
export interface NoteDragProps {
  handleProps?: ReorderHandleProps
  isDragging?: boolean
}


interface NoteListProps {
  notes: SubjectNote[]

  /** Có giá trị = cho kéo thả; nhận id theo thứ tự mới */
  onReorder?: (noteIds: string[]) => void
  renderNote: (note: SubjectNote, dragProps: NoteDragProps) => ReactNode
}


/** Danh sách note một cột; kéo thả đổi thứ tự được khi có `onReorder`. */
export function NoteList({ notes, onReorder, renderNote }: NoteListProps) {
  const reorder = useReorder(
    notes.map((note) => note.id),
    (noteIds) => onReorder?.(noteIds),
  )

  const canDrag = onReorder !== undefined && notes.length > 1

  return (
    <ul className="flex flex-col gap-3">
      {notes.map((note) => (
        <li key={note.id} {...reorder.itemProps(note.id)}>
          {renderNote(
            note,
            canDrag
              ? { handleProps: reorder.handleProps(note.id), isDragging: reorder.draggingId === note.id }
              : {},
          )}
        </li>
      ))}
    </ul>
  )
}
