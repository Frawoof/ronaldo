import type { ReactNode } from 'react'


/** Dòng chữ giữa màn hình xem file: đang mở, hoặc không mở được. */
export function ViewerMessage({ children }: { children: ReactNode }) {
  return <p className="px-6 py-24 text-center text-slate-300">{children}</p>
}


export const cannotOpenMessage = 'Không mở được file này trong app. Bấm "Tải về" để mở bằng ứng dụng trên máy.'
