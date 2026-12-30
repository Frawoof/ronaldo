import { renderAsync } from 'docx-preview'
import { useEffect, useRef, useState } from 'react'
import { cannotOpenMessage, ViewerMessage } from './ViewerMessage'


/**
 * Nội dung file .docx. Vẽ trong shadow DOM: kiểu chữ của file và của app không ảnh hưởng nhau.
 * Khổ giấy rộng hơn màn hình (điện thoại) thì thu nhỏ cho vừa.
 */
export default function WordPages({ url, zoom }: { url: string; zoom: number }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [fitZoom, setFitZoom] = useState(1)

  useEffect(() => {
    const host = hostRef.current!
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
    const content = document.createElement('div')
    let isCancelled = false

    const load = async () => {
      const response = await fetch(url)

      if (!response.ok) throw new Error(`Tải file lỗi ${response.status}`)

      await renderAsync(await response.blob(), content, undefined, { inWrapper: false, renderAltChunks: false })

      if (isCancelled) return

      secureLinks(content)
      root.replaceChildren(createPageStyle(), content)
      setStatus('ready')

      const pageWidth = Math.max(...[...content.querySelectorAll('section')].map((page) => page.offsetWidth), 1)
      setFitZoom(Math.min(1, (host.parentElement!.clientWidth - 16) / pageWidth))
    }

    load().catch(() => !isCancelled && setStatus('failed'))

    return () => {
      isCancelled = true
    }
  }, [url])


  return (
    <div data-backdrop className="min-h-full">
      {status === 'loading' && <ViewerMessage>Đang mở file...</ViewerMessage>}
      {status === 'failed' && <ViewerMessage>{cannotOpenMessage}</ViewerMessage>}

      <div ref={hostRef} className="mx-auto w-fit pb-6 text-black" style={{ zoom: fitZoom * zoom }} />
    </div>
  )
}


function createPageStyle(): HTMLStyleElement {
  const style = document.createElement('style')
  style.textContent = 'section { background: white; color: black; margin: 0 auto 12px; overflow: hidden; box-sizing: border-box; }'

  return style
}


/** Link trong file do người khác soạn: chỉ giữ link web và mở ở tab mới. Link tới mục trong file thì bỏ. */
function secureLinks(content: HTMLElement) {
  for (const link of content.querySelectorAll('a')) {
    if (/^https?:\/\//i.test(link.getAttribute('href') ?? '')) {
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
    } else {
      link.removeAttribute('href')
    }
  }
}
