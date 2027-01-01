import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { Meter } from '../../types/meter'
import { formatDate, formatValue, parseValue } from '../../utils/meters'
import { CloseIcon } from '../icons'


interface MeterValueDialogProps {
  title: string
  meter: Meter
  today: string
  submitLabel: string

  /** Trả về lời báo lỗi, hoặc null nếu lưu được */
  onSave: (date: string, value: number) => Promise<string | null>

  /** Có giá trị thì hiện các số đã ghi để xóa số gõ nhầm */
  onDeleteReading?: (date: string) => void
  onClose: () => void
}


/** Nhập số trên đồng hồ: dùng khi cập nhật số km, và khi ghi một lần làm xong. */
export function MeterValueDialog(props: MeterValueDialogProps) {
  const { title, meter, today, submitLabel, onSave, onDeleteReading, onClose } = props

  const dialogRef = useRef<HTMLDialogElement>(null)
  const [text, setText] = useState('')
  const [date, setDate] = useState(today)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const latest = meter.readings[meter.readings.length - 1]

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const value = parseValue(text)

    if (value === null) return setErrorMessage(`Nhập số ${meter.unit} trên đồng hồ, ví dụ ${formatValue(latest.value)}.`)

    setIsSaving(true)
    const problem = await onSave(date, value)
    setIsSaving(false)

    if (problem) setErrorMessage(problem)
    else onClose()
  }


  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto p-5">
        <div className="flex items-start gap-3">
          <h2 className="min-w-0 flex-1 break-words text-lg font-bold">{title}</h2>

          <button type="button" onClick={onClose} aria-label="Đóng" className="-mr-2 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800">
            <CloseIcon />
          </button>
        </div>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Số trên đồng hồ ({meter.unit})
          <input
            type="text"
            inputMode="numeric"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={formatValue(latest.value)}
            autoFocus
            maxLength={12}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-2xl font-bold tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-950"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Ngày
          <input
            type="date"
            value={date}
            max={today}
            onChange={(event) => event.target.value && setDate(event.target.value)}
            className="w-fit rounded-lg border border-slate-300 bg-white px-3 py-2 text-base outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
          />
        </label>

        {errorMessage && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}

        <button type="submit" disabled={isSaving} className="h-11 rounded-xl bg-gold font-semibold text-night-950 hover:bg-gold-dark disabled:opacity-50">
          {isSaving ? 'Đang lưu...' : submitLabel}
        </button>

        {onDeleteReading && (
          <div>
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Các số đã ghi</p>

            <ul className="mt-1 divide-y divide-slate-200 text-sm dark:divide-night-700">
              {[...meter.readings].reverse().slice(0, 6).map((reading) => (
                <li key={reading.date} className="flex h-10 items-center gap-3">
                  <span className="flex-1 text-slate-500 dark:text-slate-400">{formatDate(reading.date)}</span>
                  <span className="font-semibold tabular-nums">{formatValue(reading.value)}</span>

                  <button
                    type="button"
                    disabled={meter.readings.length === 1}
                    onClick={() => onDeleteReading(reading.date)}
                    aria-label={`Xóa số ngày ${formatDate(reading.date)}`}
                    className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500 disabled:invisible"
                  >
                    <CloseIcon width={14} height={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </dialog>
  )
}
