/// <reference lib="webworker" />

// Service worker của app: cache giao diện để mở nhanh / mở khi offline,
// nhận thông báo đẩy và xử lý hai nút trên thông báo.

import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

declare const self: ServiceWorkerGlobalScope


// ---------- Cache giao diện ----------

// Có bản mới thì dùng ngay, không đợi đóng hết tab
self.skipWaiting()
clientsClaim()

precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// Mở bất kỳ trang nào của app (kể cả offline) đều trả về index.html,
// trừ các đường dẫn do backend xử lý
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api/, /^\/login/, /^\/signin-google/, /^\/health/],
  }),
)


// ---------- Thông báo đẩy ----------

/** Khớp với PushMessage bên backend (Services/Push/PushMessage.cs). */
interface PushPayload {
  title: string
  body: string
  url?: string
  tag?: string | null
  deadlineId?: string | null

  /** Việc trong mục Phong độ, tick cho đúng ngày được nhắc */
  habitCheck?: { habitId: string; date: string } | null
}

interface NotificationData {
  url: string
  deadlineId: string | null
  habitCheck: { habitId: string; date: string } | null
}

const snoozeMinutes = 60


self.addEventListener('push', (event) => {
  const payload = (event.data?.json() ?? { title: 'Ronaldo', body: '' }) as PushPayload
  const hasDeadline = Boolean(payload.deadlineId)

  const data: NotificationData = {
    url: payload.url ?? '/',
    deadlineId: payload.deadlineId ?? null,
    habitCheck: payload.habitCheck ?? null,
  }

  // Trình duyệt chưa có kiểu cho "actions" nên khai báo thêm
  const options: NotificationOptions & { actions?: { action: string; title: string }[] } = {
    body: payload.body,
    tag: payload.tag ?? undefined,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data,
    actions: hasDeadline
      ? [
          { action: 'snooze', title: 'Nhắc lại sau 1 giờ' },
          { action: 'complete', title: 'Đã xong' },
        ]
      : data.habitCheck
        ? [{ action: 'check-habit', title: 'Đã xong' }]
        : [],
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      notifyOpenWindows(),
    ]),
  )
})


/** App đang mở thì báo cho nó phát tiếng SIUUU và tải lại dữ liệu. */
async function notifyOpenWindows(): Promise<void> {
  const openWindows = await self.clients.matchAll({ type: 'window' })

  for (const client of openWindows) {
    client.postMessage({ type: 'push-received' })
  }
}


self.addEventListener('notificationclick', (event) => {
  const notification = event.notification
  const data = notification.data as NotificationData

  notification.close()

  if (event.action === 'snooze' && data.deadlineId) {
    event.waitUntil(callApi(`/api/deadlines/${data.deadlineId}/snooze`, { minutes: snoozeMinutes }))
    return
  }

  if (event.action === 'complete' && data.deadlineId) {
    event.waitUntil(callApi(`/api/deadlines/${data.deadlineId}/complete`))
    return
  }

  if (event.action === 'check-habit' && data.habitCheck) {
    const { habitId, date } = data.habitCheck

    event.waitUntil(callApi(`/api/habits/${habitId}/checks/${date}`, undefined, 'PUT'))
    return
  }

  // Bấm vào thân thông báo → mở app (hoặc chuyển sang tab đang mở)
  event.waitUntil(openApp(data.url))
})


/** Gọi API kèm cookie đăng nhập và header chống CSRF giống app. */
async function callApi(path: string, body?: unknown, method: 'POST' | 'PUT' = 'POST'): Promise<void> {
  await fetch(path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-Requested-With': 'fetch',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}


async function openApp(url: string): Promise<void> {
  const openWindows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  const existingWindow = openWindows[0]

  if (existingWindow) {
    await existingWindow.focus()
    return
  }

  await self.clients.openWindow(url)
}
