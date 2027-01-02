import { useEffect, useRef } from 'react'


interface RealtimeHandlers {
  onDeadlinesChanged: () => void
  onTagsChanged: () => void
  onNotesChanged: () => void
  onHabitsChanged: () => void
  onWorkoutsChanged: () => void

  /** Deadline người khác chia sẻ cho mình vừa đổi */
  onSharedChanged: () => void
}


/**
 * Giữ kết nối với server (GET /api/events). Khi dữ liệu đổi ở thiết bị khác,
 * server gửi "changed" → tải lại phần tương ứng.
 *
 * Trên điện thoại, kết nối bị ngắt khi app chạy nền, nên mỗi lần quay lại app
 * (hoặc kết nối lại, server gửi "ready") cũng tải lại cho chắc.
 */
export function useRealtimeSync(handlers: RealtimeHandlers) {
  // Giữ hàm mới nhất mà không phải mở lại kết nối mỗi lần render
  const handlersRef = useRef(handlers)

  useEffect(() => {
    handlersRef.current = handlers
  })


  useEffect(() => {
    const reloadEverything = () => {
      handlersRef.current.onDeadlinesChanged()
      handlersRef.current.onTagsChanged()
      handlersRef.current.onNotesChanged()
      handlersRef.current.onHabitsChanged()
      handlersRef.current.onWorkoutsChanged()
      handlersRef.current.onSharedChanged()
    }


    // EventSource tự kết nối lại khi rớt mạng
    const eventSource = new EventSource('/api/events')

    // Lần kết nối đầu tiên không cần tải lại (trang vừa tải dữ liệu rồi)
    let isFirstConnection = true

    eventSource.addEventListener('ready', () => {
      if (!isFirstConnection) {
        reloadEverything()
      }

      isFirstConnection = false
    })

    eventSource.addEventListener('changed', (event) => {
      if (event.data === 'tags') {
        // Xóa tag thì note của tag đó cũng đổi (chuyển sang nhóm "Chung")
        handlersRef.current.onTagsChanged()
        handlersRef.current.onNotesChanged()
      } else if (event.data === 'notes') {
        handlersRef.current.onNotesChanged()
      } else if (event.data === 'habits') {
        handlersRef.current.onHabitsChanged()
      } else if (event.data === 'workouts') {
        handlersRef.current.onWorkoutsChanged()
      } else if (event.data === 'shared') {
        handlersRef.current.onSharedChanged()
      } else {
        handlersRef.current.onDeadlinesChanged()
      }
    })


    // Quay lại app sau khi chuyển sang app khác / khóa màn hình
    const reloadWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        reloadEverything()
      }
    }

    document.addEventListener('visibilitychange', reloadWhenVisible)


    return () => {
      eventSource.close()
      document.removeEventListener('visibilitychange', reloadWhenVisible)
    }
  }, [])
}
