// Google chặn đăng nhập trong trình duyệt nhúng của Zalo, Messenger, Facebook, Instagram...
// (lỗi "disallowed_useragent"), nên phải phát hiện để nhắc người dùng mở bằng Chrome/Safari.

const inAppBrowserPatterns = [
  /Zalo/i,
  /FBAN|FBAV|FB_IAB/i, // Facebook, Messenger
  /Instagram/i,
  /Line\//i,
  /TikTok|musical_ly|BytedanceWebview/i,
]


export function isInAppBrowser(userAgent: string = navigator.userAgent): boolean {
  return inAppBrowserPatterns.some((pattern) => pattern.test(userAgent))
}
