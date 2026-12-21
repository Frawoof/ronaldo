import type { ReactNode } from 'react'


const httpsUrlPattern = /(https:\/\/[^\s<>"']+)/g


/**
 * Biến các link https trong đoạn chữ thành link bấm được.
 * Chỉ nhận https (không nhận "javascript:..." hay http), nên an toàn để hiện nội dung người dùng nhập.
 */
export function linkify(text: string): ReactNode[] {
  return text.split(httpsUrlPattern).map((part, index) =>
    index % 2 === 1 ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-sky-600 underline-offset-2 hover:underline dark:text-sky-400"
        onClick={(event) => event.stopPropagation()}
      >
        {part}
      </a>
    ) : (
      part
    ),
  )
}
