import type { PushStatus } from '../hooks/usePushNotifications'
import type { UserSettings } from '../types/settings'


interface NotificationSettingsProps {
  pushStatus: PushStatus
  isBusy: boolean
  errorMessage: string | null
  onEnable: () => void
  onDisable: () => void
  onSendTest: () => void

  settings: UserSettings | null
  onUpdateSettings: (changes: Partial<UserSettings>) => void
}


const statusMessages: Record<PushStatus, string> = {
  loading: 'Đang kiểm tra...',
  unsupported: 'Trình duyệt này không hỗ trợ thông báo. Thử Chrome, Edge hoặc Safari mới.',
  needsInstall: 'Trên iPhone/iPad: bấm nút Chia sẻ → "Thêm vào MH chính", rồi mở app từ màn hình chính để bật thông báo.',
  serverDisabled: 'Máy chủ chưa bật thông báo (thiếu khóa VAPID).',
  denied: 'Bạn đã chặn thông báo. Mở cài đặt trình duyệt → Quyền của trang này → cho phép Thông báo.',
  off: 'Đang tắt trên thiết bị này.',
  on: 'Đang bật trên thiết bị này.',
}

const digestHourOptions = Array.from({ length: 24 }, (_, hour) => hour)


export function NotificationSettings(props: NotificationSettingsProps) {
  const { pushStatus, isBusy, settings } = props

  const canToggle = pushStatus === 'on' || pushStatus === 'off'


  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">Thông báo nhắc deadline</h3>

      <p className="text-sm text-slate-500 dark:text-slate-400">{statusMessages[pushStatus]}</p>

      {canToggle && (
        <div className="flex flex-wrap gap-2">
          {pushStatus === 'off' ? (
            <button
              type="button"
              onClick={props.onEnable}
              disabled={isBusy}
              className="h-11 rounded-lg bg-gold px-4 font-semibold text-night-950 disabled:opacity-60"
            >
              {isBusy ? 'Đang bật...' : 'Bật thông báo'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={props.onSendTest}
                className="h-11 rounded-lg bg-gold px-4 font-semibold text-night-950"
              >
                Gửi thử
              </button>

              <button
                type="button"
                onClick={props.onDisable}
                disabled={isBusy}
                className="h-11 rounded-lg px-4 font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-60 dark:text-slate-300 dark:hover:bg-night-800"
              >
                Tắt trên thiết bị này
              </button>
            </>
          )}
        </div>
      )}

      {props.errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{props.errorMessage}</p>}


      {settings && (
        <div className="mt-2 flex flex-col gap-2 rounded-lg border border-slate-200 p-3 dark:border-night-700">
          <label className="flex min-h-11 items-center justify-between gap-3">
            <span>
              <span className="block font-medium">Tóm tắt buổi sáng</span>
              <span className="block text-sm text-slate-500 dark:text-slate-400">
                "Hôm nay có 2 deadline, tuần này có 5"
              </span>
            </span>

            <input
              type="checkbox"
              checked={settings.dailyDigestEnabled}
              onChange={(event) => props.onUpdateSettings({ dailyDigestEnabled: event.target.checked })}
              className="size-6 accent-gold"
            />
          </label>

          {settings.dailyDigestEnabled && (
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sm text-slate-600 dark:text-slate-300">Gửi lúc</span>

              <select
                value={settings.dailyDigestHour}
                onChange={(event) => props.onUpdateSettings({ dailyDigestHour: Number(event.target.value) })}
                className="h-10 rounded-lg border border-slate-300 bg-white px-2 dark:border-night-700 dark:bg-night-950"
              >
                {digestHourOptions.map((hour) => (
                  <option key={hour} value={hour}>
                    {String(hour).padStart(2, '0')}:00
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </section>
  )
}
