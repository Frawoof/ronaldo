import { useState } from 'react'


/** Đợi thẻ trượt đi xong mới xóa thật (khớp với .card-leave trong index.css) */
const leaveAnimationMs = 260


/** Xóa có hiệu ứng: thẻ trượt đi trước rồi mới xóa. Xóa lỗi (`onDelete` trả về false) thì thẻ hiện lại. */
export function useLeaveAnimation(onDelete: () => Promise<boolean>) {
  const [isLeaving, setIsLeaving] = useState(false)


  const leaveThenDelete = async () => {
    setIsLeaving(true)
    await new Promise((resolve) => window.setTimeout(resolve, leaveAnimationMs))

    if (!(await onDelete())) {
      setIsLeaving(false)
    }
  }


  return { isLeaving, leaveThenDelete }
}
