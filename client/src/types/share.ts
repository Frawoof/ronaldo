import type { Deadline } from './deadline'


/** Người mình đã chia sẻ deadline cho. */
export interface ShareRecipient {
  userId: string
  email: string
  name: string
}


/** Deadline người khác chia sẻ cho mình (chỉ xem). */
export interface SharedDeadline {
  deadline: Deadline
  ownerName: string
}
