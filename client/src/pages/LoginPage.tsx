import { loginUrl } from '../api/authApi'
import { AppFooter } from '../components/AppFooter'
import { isInAppBrowser } from '../utils/inAppBrowser'


export function LoginPage() {
  const isBlockedBrowser = isInAppBrowser()

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="flex flex-1 flex-col items-center justify-center px-6 text-center">
        <img src="/favicon.svg" alt="" className="mb-6 size-24" />

        <h1 className="text-3xl font-bold">Ronaldo</h1>
        <p className="mt-2 max-w-sm text-slate-500 dark:text-slate-400">
          Theo dõi deadline, không bao giờ trễ hạn.
        </p>


        {isBlockedBrowser ? (
          // Google chặn đăng nhập trong trình duyệt của Zalo/Messenger → hướng dẫn mở ngoài
          <div className="mt-8 max-w-sm rounded-xl border border-gold/50 bg-gold/10 p-4 text-left">
            <p className="font-semibold">Mở bằng Chrome hoặc Safari để đăng nhập</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Google không cho đăng nhập trong trình duyệt của Zalo, Messenger hay Facebook. Bấm vào dấu ⋯ ở góc
              màn hình rồi chọn "Mở bằng trình duyệt".
            </p>
          </div>
        ) : (
          <a
            href={loginUrl}
            className="mt-8 flex h-12 items-center gap-3 rounded-full bg-white px-6 font-semibold text-slate-800 shadow ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <GoogleLogo />
            Đăng nhập bằng Google
          </a>
        )}
      </main>

      <AppFooter />
    </div>
  )
}


function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
