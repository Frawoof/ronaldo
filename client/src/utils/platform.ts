// Nhận biết thiết bị / cách mở app, phục vụ thông báo đẩy.


export function isIos(): boolean {
  const isIphoneOrIpad = /iPad|iPhone|iPod/.test(navigator.userAgent)

  // iPad đời mới báo mình là "Macintosh" nhưng có màn hình cảm ứng
  const isIpadAsMac = navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1

  return isIphoneOrIpad || isIpadAsMac
}


/** App đang chạy dạng đã cài (mở từ màn hình chính), không phải tab trình duyệt. */
export function isInstalledApp(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true

  return iosStandalone || window.matchMedia('(display-mode: standalone)').matches
}


export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}


/** Múi giờ của máy, ví dụ "Asia/Ho_Chi_Minh". */
export function getDeviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}
