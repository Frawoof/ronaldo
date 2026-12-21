import type { CSSProperties } from 'react'
import type { Deadline, DeadlineView } from '../types/deadline'
import type { Tag } from '../types/tag'
import { DeadlineCard, type CardEffect } from './DeadlineCard'
import { EmptyState } from './EmptyState'


interface DeadlineListProps {
  deadlines: Deadline[]
  view: DeadlineView
  now: Date
  findTag: (tagId: string | null) => Tag | null

  /** Tên người chia sẻ, null nếu là deadline của mình */
  findSharedBy: (deadlineId: string) => string | null

  /** Hiệu ứng riêng cho từng thẻ (vừa thêm, vừa xong, đang xóa) */
  findEffect: (deadlineId: string) => CardEffect | null
  onToggleDone: (deadline: Deadline) => void
  onOpen: (deadline: Deadline) => void
  onToggleChecklistItem: (deadline: Deadline, itemId: string) => void
  onEdit: (deadline: Deadline) => void
  onMoveToTrash: (deadline: Deadline) => void
  onRestore: (deadline: Deadline) => void
  onDeletePermanently: (deadline: Deadline) => void
  onLeaveShared: (deadline: Deadline) => void
}


export function DeadlineList({ deadlines, view, findTag, findSharedBy, findEffect, ...handlers }: DeadlineListProps) {
  if (deadlines.length === 0) {
    return <EmptyState view={view} />
  }

  return (
    <ul className="flex flex-col gap-3">
      {deadlines.map((deadline, index) => (
        // Các thẻ hiện lần lượt từng cái một, tối đa 0.4 giây
        <li key={deadline.id} style={{ '--stagger': `${Math.min(index * 45, 400)}ms` } as CSSProperties}>
          <DeadlineCard
            deadline={deadline}
            tag={findTag(deadline.tagId)}
            sharedBy={findSharedBy(deadline.id)}
            effect={findEffect(deadline.id)}
            isInTrash={view === 'trash'}
            {...handlers}
          />
        </li>
      ))}
    </ul>
  )
}
