import { useCallback, useEffect, useState } from 'react'
import * as pushApi from '../api/pushApi'
import { isInstalledApp, isIos, isPushSupported } from '../utils/platform'


/**
 * - unsupported: trình duyệt không hỗ trợ
 * - needsInstall: iPhone/iPad phải "Thêm vào MH chính" rồi mở từ đó mới nhận được thông báo
 * - serverDisabled: server chưa cấu hình khóa VAPID
 * - denied: người dùng đã chặn thông báo trong cài đặt trình duyệt
 * - off / on: đã tắt / đang bật trên thiết bị này
 */
export type PushStatus = 'loading' | 'unsupported' | 'needsInstall' | 'serverDisabled' | 'denied' | 'off' | 'on'


export function usePushNotifications() {
  const [status, setStatus] = useState<PushStatus>('loading')
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  const detectStatus = useCallback(async () => {
    if (!isPushSupported()) {
      setStatus(isIos() && !isInstalledApp() ? 'needsInstall' : 'unsupported')
      return
    }

    const serverKey = await pushApi.getPushPublicKey().catch(() => null)
    setPublicKey(serverKey)

    if (!serverKey) {
      setStatus('serverDisabled')
      return
    }

    if (Notification.permission === 'denied') {
      setStatus('denied')
      return
    }

    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.getSubscription()

    if (subscription && Notification.permission === 'granted') {
      // Gửi lại cho server mỗi lần mở app, phòng khi server mất bản ghi
      await pushApi.savePushSubscription(subscription.toJSON()).catch(() => undefined)
      setStatus('on')
    } else {
      setStatus('off')
    }
  }, [])


  useEffect(() => {
    void detectStatus()
  }, [detectStatus])


  /** Phải gọi từ một cú bấm của người dùng, trình duyệt mới cho hỏi quyền. */
  const enable = async () => {
    if (!publicKey) return

    setIsBusy(true)
    setErrorMessage(null)

    try {
      const permission = await Notification.requestPermission()

      if (permission !== 'granted') {
        setStatus(permission === 'denied' ? 'denied' : 'off')
        return
      }

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlToBytes(publicKey),
      })

      await pushApi.savePushSubscription(subscription.toJSON())
      setStatus('on')
    } catch (error) {
      setErrorMessage((error as Error).message || 'Không bật được thông báo.')
    } finally {
      setIsBusy(false)
    }
  }


  const disable = async () => {
    setIsBusy(true)
    setErrorMessage(null)

    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()

      if (subscription) {
        await pushApi.removePushSubscription(subscription.endpoint)
        await subscription.unsubscribe()
      }

      setStatus('off')
    } catch (error) {
      setErrorMessage((error as Error).message || 'Không tắt được thông báo.')
    } finally {
      setIsBusy(false)
    }
  }


  const sendTest = (kind: 'notification' | 'digest' = 'notification') => sendTestOf(kind)


  const sendTestOf = async (kind: 'notification' | 'digest') => {
    setErrorMessage(null)

    try {
      const send = kind === 'digest' ? pushApi.sendTestDigest : pushApi.sendTestNotification
      const { deliveredCount, failures } = await send()

      if (deliveredCount === 0) {
        const reason = failures.length > 0 ? ` Lý do: ${failures.join(' | ')}` : ''
        setErrorMessage(`Chưa gửi được tới thiết bị nào.${reason}`)
      }
    } catch (error) {
      setErrorMessage((error as Error).message)
    }
  }


  return { status, isBusy, errorMessage, enable, disable, sendTest }
}


/** Khóa VAPID dạng base64url → mảng byte mà pushManager.subscribe cần. */
function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4)
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64)

  const bytes = new Uint8Array(new ArrayBuffer(binary.length))

  for (let index = 0; index < binary.length; index++) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}
