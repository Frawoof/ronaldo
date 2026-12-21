import { ApiError, request } from './httpClient'


/**
 * Khóa công khai VAPID của server. null = server chưa bật thông báo đẩy.
 */
export async function getPushPublicKey(): Promise<string | null> {
  try {
    const response = await request<{ publicKey: string }>('GET', '/api/push/public-key')
    return response.publicKey
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }

    throw error
  }
}


/** Gửi đúng dữ liệu của PushSubscription.toJSON() lên server. */
export function savePushSubscription(subscription: PushSubscriptionJSON): Promise<void> {
  return request<void>('POST', '/api/push/subscriptions', subscription)
}


export function removePushSubscription(endpoint: string): Promise<void> {
  return request<void>('POST', '/api/push/subscriptions/remove', { endpoint })
}


export interface TestNotificationResult {
  deliveredCount: number

  /** Lý do lỗi của từng thiết bị không nhận được */
  failures: string[]
}


export function sendTestNotification(): Promise<TestNotificationResult> {
  return request<TestNotificationResult>('POST', '/api/push/test')
}


/** Gửi ngay bản tóm tắt (giống bản tự động hằng ngày). */
export function sendTestDigest(): Promise<TestNotificationResult> {
  return request<TestNotificationResult>('POST', '/api/push/test-digest')
}
