import { useEffect, useRef } from 'react'


/**
 * Service worker (sw.ts) gửi { type: 'push-received' } cho các tab đang mở
 * mỗi khi có thông báo đẩy tới.
 */
export function usePushReceivedListener(onPushReceived: () => void) {
  const handlerRef = useRef(onPushReceived)

  useEffect(() => {
    handlerRef.current = onPushReceived
  })


  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      return
    }

    const handleMessage = (event: MessageEvent) => {
      if ((event.data as { type?: string } | null)?.type === 'push-received') {
        handlerRef.current()
      }
    }

    navigator.serviceWorker.addEventListener('message', handleMessage)

    return () => navigator.serviceWorker.removeEventListener('message', handleMessage)
  }, [])
}
