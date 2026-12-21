import { useState } from 'react'
import { isSoundEnabled, playSiuuu, setSoundEnabled } from '../utils/siuuuSound'


/** Bật/tắt tiếng SIUUU. Lưu riêng trên từng thiết bị. */
export function SoundSettings() {
  const [enabled, setEnabled] = useState(isSoundEnabled)

  const toggle = (value: boolean) => {
    setEnabled(value)
    setSoundEnabled(value)
  }


  return (
    <section className="flex flex-col gap-3">
      <h3 className="font-semibold">Âm thanh</h3>

      <label className="flex min-h-11 items-center justify-between gap-3">
        <span>
          <span className="block font-medium">Tiếng SIUUU</span>
          <span className="block text-sm text-slate-500 dark:text-slate-400">
            Khi hoàn thành deadline, và khi có thông báo lúc đang mở app
          </span>
        </span>

        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => toggle(event.target.checked)}
          className="size-6 shrink-0 accent-gold"
        />
      </label>

      <button
        type="button"
        onClick={() => playSiuuu(true)}
        className="h-10 self-start rounded-lg px-3 text-sm font-medium text-slate-600 ring-1 ring-slate-300 hover:bg-slate-100 dark:text-slate-300 dark:ring-night-700 dark:hover:bg-night-800"
      >
        Nghe thử
      </button>
    </section>
  )
}
