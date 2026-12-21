import type { Deadline, DeadlineView } from '../types/deadline'
import { DeadlineCard } from './DeadlineCard'
import { EmptyState } from './EmptyState'


interface DeadlineListProps {
  deadlines: Deadline[]
  view: DeadlineView
  now: Date
  onToggleDone: (deadline: Deadline) => void
  onEdit: (deadline: Deadline) => void
  onMoveToTrash: (deadline: Deadline) => void
  onRestore: (deadline: Deadline) => void
  onDeletePermanently: (deadline: Deadline) => void
}


export function DeadlineList({ deadlines, view, ...handlers }: DeadlineListProps) {
  if (deadlines.length === 0) {
    return <EmptyState view={view} />
  }

  return (
    <ul className="flex flex-col gap-3">
      {deadlines.map((deadline) => (
        <li key={deadline.id}>
          <DeadlineCard deadline={deadline} isInTrash={view === 'trash'} {...handlers} />
        </li>
      ))}
    </ul>
  )
}
