import { useEffect, useState } from 'react'


/**
 * Thời điểm hiện tại, tự cập nhật mỗi phút để đếm ngược luôn đúng.
 */
export function useNow(refreshIntervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timerId = window.setInterval(() => setNow(new Date()), refreshIntervalMs)

    return () => window.clearInterval(timerId)
  }, [refreshIntervalMs])

  return now
}
