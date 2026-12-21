import type { Deadline, DeadlineView } from '../types/deadline'
import type { Tag } from '../types/tag'
import { DeadlineCard } from './DeadlineCard'
import { EmptyState } from './EmptyState'


interface DeadlineListProps {
  deadlines: Deadline[]
  view: DeadlineView
  now: Date
  findTag: (tagId: string | null) => Tag | null

  /** Tên người chia sẻ, null nếu là deadline của mình */
  findSharedBy: (deadlineId: string) => string | null
  onToggleDone: (deadline: Deadline) => void
  onOpen: (deadline: Deadline) => void
  onToggleChecklistItem: (deadline: Deadline, itemId: string) => void
  onEdit: (deadline: Deadline) => void
  onMoveToTrash: (deadline: Deadline) => void
  onRestore: (deadline: Deadline) => void
  onDeletePermanently: (deadline: Deadline) => void
  onLeaveShared: (deadline: Deadline) => void
}


export function DeadlineList({ deadlines, view, findTag, findSharedBy, ...handlers }: DeadlineListProps) {
  if (deadlines.length === 0) {
    return <EmptyState view={view} />
  }

  return (
    <ul className="flex flex-col gap-3">
      {deadlines.map((deadline) => (
        <li key={deadline.id}>
          <DeadlineCard
            deadline={deadline}
            tag={findTag(deadline.tagId)}
            sharedBy={findSharedBy(deadline.id)}
            isInTrash={view === 'trash'}
            {...handlers}
          />
        </li>
      ))}
    </ul>
  )
}
