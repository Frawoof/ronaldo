/** Ra bản mới thì đổi số ở đây */
const appVersion = 'V7.0.2'


/**
 * Dòng phiên bản ở cuối trang. Trang ngắn thì nằm sát đáy màn hình, trang dài thì nằm sau nội dung.
 * Trên điện thoại chừa chỗ cho thanh menu dưới đáy (`hasBottomNav`).
 */
export function AppFooter({ hasBottomNav = false }: { hasBottomNav?: boolean }) {
  return (
    <footer
      className={`px-4 pt-4 text-center text-xs text-slate-500 dark:text-slate-400 ${
        hasBottomNav ? 'pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6' : 'pb-6'
      }`}
    >
      Version {appVersion}
    </footer>
  )
}
