import { useState } from 'react'
import type { PushStatus } from '../hooks/usePushNotifications'
import type { UserSettings } from '../types/settings'
import { Switch } from './Switch'


interface NotificationSettingsProps {
  pushStatus: PushStatus
  isBusy: boolean
  errorMessage: string | null
  onEnable: () => void
  onDisable: () => void
  onSendTest: () => void
  onSendTestDigest: () => void

  settings: UserSettings | null
  onUpdateSettings: (changes: Partial<UserSettings>) => Promise<void> | void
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
        <DigestSettings
          settings={settings}
          canSendTest={pushStatus === 'on'}
          onSave={props.onUpdateSettings}
          onSendTest={props.onSendTestDigest}
        />
      )}
    </section>
  )
}


// ---------- Tóm tắt hằng ngày ----------

interface DigestSettingsProps {
  settings: UserSettings
  canSendTest: boolean
  onSave: (changes: Partial<UserSettings>) => Promise<void> | void
  onSendTest: () => void
}


/** "07:05" ↔ giờ + phút */
function toTimeText(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}


/**
 * Chỉnh rồi bấm "Lưu" mới gửi lên server (không lưu ngay mỗi lần đổi).
 */
function DigestSettings({ settings, canSendTest, onSave, onSendTest }: DigestSettingsProps) {
  const savedTime = toTimeText(settings.dailyDigestHour, settings.dailyDigestMinute)

  const [isEnabled, setIsEnabled] = useState(settings.dailyDigestEnabled)
  const [timeText, setTimeText] = useState(savedTime)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')

  const hasChanges = isEnabled !== settings.dailyDigestEnabled || timeText !== savedTime


  const save = async () => {
    const [hour, minute] = timeText.split(':').map(Number)

    setStatus('saving')
    await onSave({ dailyDigestEnabled: isEnabled, dailyDigestHour: hour, dailyDigestMinute: minute })
    setStatus('saved')
  }


  return (
    <div className="mt-2 flex flex-col gap-3 rounded-xl border border-slate-200 bg-gradient-to-br from-gold/10 to-orange-400/5 p-4 dark:border-night-700">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <span>
          <span className="block font-medium">Tóm tắt hằng ngày</span>
          <span className="block text-sm text-slate-500 dark:text-slate-400">"Hôm nay có 2 deadline, tuần này có 5"</span>
        </span>

        <Switch
          checked={isEnabled}
          onChange={(value) => {
            setIsEnabled(value)
            setStatus('idle')
          }}
          label="Bật tóm tắt hằng ngày"
        />
      </div>

      {isEnabled && (
        <label className="flex min-h-11 items-center justify-between gap-3">
          <span className="text-sm text-slate-600 dark:text-slate-300">Gửi lúc (giờ : phút)</span>

          <input
            type="time"
            value={timeText}
            step={60}
            onChange={(event) => {
              if (event.target.value) {
                setTimeText(event.target.value)
                setStatus('idle')
              }
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 font-semibold tabular-nums dark:border-night-700 dark:bg-night-950"
          />
        </label>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void save()}
          disabled={!hasChanges || status === 'saving'}
          className="h-10 rounded-lg bg-gold px-4 text-sm font-semibold text-night-950 transition-opacity disabled:opacity-40"
        >
          {status === 'saving' ? 'Đang lưu...' : 'Lưu'}
        </button>

        {canSendTest && (
          <button
            type="button"
            onClick={onSendTest}
            className="h-10 rounded-lg px-4 text-sm font-medium ring-1 ring-slate-300 hover:bg-slate-100 dark:ring-night-700 dark:hover:bg-night-800"
          >
            Gửi thử tóm tắt
          </button>
        )}

        {status === 'saved' && !hasChanges && (
          <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Đã lưu ✓</span>
        )}
      </div>
    </div>
  )
}
