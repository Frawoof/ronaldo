/** Hiện khi mất mạng: đang xem dữ liệu đã lưu trên máy. */
export function OfflineBanner() {
  return (
    <div
      role="status"
      className="mb-4 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-600 dark:border-night-700 dark:bg-night-800 dark:text-slate-300"
    >
      Bạn đang offline, đang xem dữ liệu lưu trên máy. Thêm/sửa sẽ hoạt động lại khi có mạng.
    </div>
  )
}
