import type { DeadlineView } from '../types/deadline'


const emptyMessages: Record<DeadlineView, { title: string; hint: string }> = {
  today: { title: 'Hôm nay rảnh rồi', hint: 'Không có deadline nào hết hạn trong hôm nay.' },
  week: { title: 'Tuần này nhẹ nhàng', hint: 'Không có deadline nào trong 7 ngày tới.' },
  all: { title: 'Chưa có deadline nào', hint: 'Bấm nút + để thêm deadline đầu tiên.' },
  trash: { title: 'Thùng rác trống', hint: 'Deadline và note bị xóa nằm ở đây 30 ngày trước khi mất hẳn.' },
  stats: { title: '', hint: '' },
  notes: { title: '', hint: '' },
  habits: { title: '', hint: '' },
  exams: { title: 'Không có bài kiểm tra nào', hint: 'Khi thêm deadline, chọn loại "Kiểm tra" để nó hiện ở đây.' },
}


export function EmptyState({ view }: { view: DeadlineView }) {
  const message = emptyMessages[view]

  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <img src="/favicon.svg" alt="" className="mb-4 size-16 opacity-60" />
      <p className="text-lg font-semibold">{message.title}</p>
      <p className="mt-1 text-slate-500 dark:text-slate-400">{message.hint}</p>
    </div>
  )
}
