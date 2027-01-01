import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { SaveHabitInput } from '../../types/habit'
import type { CreateMeterInput, Meter } from '../../types/meter'
import { tagColors } from '../../utils/deadlineOptions'
import { minutesToTime, timeToMinutes, weekdayOptions } from '../../utils/habits'
import { formatValue, parseValue } from '../../utils/meters'
import { ChipGroup } from '../ChipGroup'
import { CloseIcon } from '../icons'
import { MeterFields, type MeterFieldValues } from './MeterFields'


interface HabitFormDialogProps {
  initialValue: SaveHabitInput
  isEditing: boolean
  meters: Meter[]
  today: string

  /** Lỗi thì ném ra, form tự hiện */
  onCreateMeter: (input: CreateMeterInput) => Promise<Meter>

  /** Trả về true nếu lưu được */
  onSave: (input: SaveHabitInput) => Promise<boolean>
  onClose: () => void
}


type ScheduleChoice = 'daily' | 'weekdays' | 'interval' | 'meter'

const scheduleOptions: { value: ScheduleChoice; label: string }[] = [
  { value: 'daily', label: 'Hằng ngày' },
  { value: 'weekdays', label: 'Chọn thứ' },
  { value: 'interval', label: 'Mỗi mấy ngày' },
  { value: 'meter', label: 'Theo km' },
]

const everyDay = [0, 1, 2, 3, 4, 5, 6]

const icons = ['💪', '💊', '💧', '🏃', '📖', '🛏️', '🧺', '🧹', '🦷', '🪴', '😴', '⚽', '🛢️', '🏍️', '🔧']

const inputClass =
  'rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-950'


export function HabitFormDialog(props: HabitFormDialogProps) {
  const { initialValue, isEditing, meters, today, onCreateMeter, onSave, onClose } = props
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [values, setValues] = useState(initialValue)
  const [intervalText, setIntervalText] = useState(String(initialValue.intervalDays || 2))
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [choice, setChoice] = useState<ScheduleChoice>(() => {
    if (initialValue.schedule !== 'weekdays') return initialValue.schedule

    return initialValue.weekdays.length === 7 ? 'daily' : 'weekdays'
  })

  const [meterFields, setMeterFields] = useState<MeterFieldValues>({
    meterId: initialValue.meterId ?? meters[0]?.id ?? 'new',
    newName: '',
    newUnit: 'km',
    currentValue: '',
    everyAmount: initialValue.everyAmount ? formatValue(initialValue.everyAmount) : '',
    everyMonths: initialValue.everyMonths ? String(initialValue.everyMonths) : '',
    startValue: isEditing && initialValue.schedule === 'meter' ? formatValue(initialValue.startValue) : '',
  })

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const update = (change: Partial<SaveHabitInput>) => setValues((current) => ({ ...current, ...change }))


  /** Kiểm tra phần "Theo km" và tạo đồng hồ mới nếu cần. Trả về chữ = lời báo lỗi. */
  const readMeterFields = async (): Promise<Partial<SaveHabitInput> | string> => {
    const everyAmount = parseValue(meterFields.everyAmount)
    const everyMonths = meterFields.everyMonths.trim() === '' ? null : parseValue(meterFields.everyMonths)
    const startValue = meterFields.startValue.trim() === '' ? null : parseValue(meterFields.startValue)

    if (!everyAmount) return 'Nhập bao nhiêu km thì làm một lần.'
    if (meterFields.everyMonths.trim() !== '' && !(everyMonths && everyMonths <= 120)) return 'Số tháng phải từ 1 đến 120, hoặc để trống.'
    if (meterFields.startValue.trim() !== '' && startValue === null) return 'Số lúc làm gần nhất chưa đúng. Không nhớ thì để trống.'

    let meter = meters.find((item) => item.id === meterFields.meterId)

    if (!meter) {
      const value = parseValue(meterFields.currentValue)

      if (!meterFields.newName.trim()) return 'Nhập tên xe hoặc máy.'
      if (value === null) return 'Nhập số đang hiện trên đồng hồ.'
      if (startValue !== null && startValue > value) return 'Số lúc làm gần nhất không thể lớn hơn số hiện tại.'

      try {
        meter = await onCreateMeter({ name: meterFields.newName.trim(), unit: meterFields.newUnit.trim() || 'km', date: today, value })
      } catch (error) {
        return (error as Error).message
      }

      // Lưu việc bị lỗi thì lần bấm sau dùng lại đồng hồ này, không tạo thêm
      setMeterFields((current) => ({ ...current, meterId: meter!.id }))
    }

    const currentValue = meter.readings[meter.readings.length - 1].value

    if (startValue !== null && startValue > currentValue) return `Số lúc làm gần nhất không thể lớn hơn số hiện tại (${formatValue(currentValue)}).`

    return {
      meterId: meter.id,
      everyAmount,
      everyMonths,

      // Không nhớ lần trước thì bắt đầu đếm từ bây giờ
      startValue: startValue ?? currentValue,
      startDate: startValue === null ? today : values.startDate,
    }
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const intervalDays = Number(intervalText)
    const weekdays = choice === 'daily' ? everyDay : values.weekdays

    if (!values.name.trim()) return setErrorMessage('Nhập tên việc trước đã.')
    if (choice === 'weekdays' && weekdays.length === 0) return setErrorMessage('Chọn ít nhất một thứ trong tuần.')

    if (choice === 'interval' && !(Number.isInteger(intervalDays) && intervalDays >= 2 && intervalDays <= 365)) {
      return setErrorMessage('Số ngày phải từ 2 đến 365.')
    }

    setErrorMessage(null)
    setIsSaving(true)

    const meterInput = choice === 'meter' ? await readMeterFields() : { meterId: null, everyAmount: 0, everyMonths: null, startValue: 0 }

    if (typeof meterInput === 'string') {
      setIsSaving(false)

      return setErrorMessage(meterInput)
    }

    const isSaved = await onSave({
      ...values,
      name: values.name.trim(),
      schedule: choice === 'daily' ? 'weekdays' : choice,
      weekdays: choice === 'daily' || choice === 'weekdays' ? weekdays : [],
      intervalDays: choice === 'interval' ? intervalDays : 0,
      ...meterInput,
    })

    setIsSaving(false)

    if (isSaved) onClose()
    else setErrorMessage('Chưa lưu được. Kiểm tra mạng rồi thử lại.')
  }


  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-night-800">
          <h2 className="text-lg font-bold">{isEditing ? 'Sửa việc' : 'Thêm việc'}</h2>

          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-11 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800">
            <CloseIcon />
          </button>
        </div>


        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
          <FormRow label="Tên việc">
            <input
              type="text"
              value={values.name}
              onChange={(event) => update({ name: event.target.value })}
              placeholder="Uống creatine"
              aria-label="Tên việc"
              maxLength={100}
              autoFocus
              className={`w-full ${inputClass}`}
            />
          </FormRow>

          <FormRow label="Biểu tượng">
            <ChipGroup
              ariaLabel="Biểu tượng"
              options={icons.map((icon) => ({ value: icon, label: icon }))}
              isSelected={(icon) => icon === values.icon}
              onToggle={(icon) => update({ icon: icon === values.icon ? '' : icon })}
            />
          </FormRow>

          <FormRow label="Màu">
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Màu">
              {tagColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={color === values.color}
                  aria-label={color}
                  onClick={() => update({ color })}
                  className={`size-8 rounded-full ${color === values.color ? 'ring-2 ring-slate-500 ring-offset-2 ring-offset-white dark:ring-offset-night-900' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </FormRow>

          <FormRow label="Lịch">
            <ChipGroup ariaLabel="Lịch" options={scheduleOptions} isSelected={(value) => value === choice} onToggle={setChoice} />

            {choice === 'weekdays' && (
              <ChipGroup
                ariaLabel="Các thứ trong tuần"
                options={weekdayOptions}
                isSelected={(day) => values.weekdays.includes(day)}
                onToggle={(day) =>
                  update({
                    weekdays: values.weekdays.includes(day) ? values.weekdays.filter((item) => item !== day) : [...values.weekdays, day],
                  })
                }
              />
            )}

            {choice === 'interval' && (
              <label className="flex items-center gap-2">
                Cứ
                <input
                  type="text"
                  inputMode="numeric"
                  value={intervalText}
                  onChange={(event) => setIntervalText(event.target.value)}
                  aria-label="Số ngày"
                  maxLength={3}
                  className={`w-16 text-center ${inputClass}`}
                />
                ngày một lần, tính từ lần làm gần nhất
              </label>
            )}

            {choice === 'meter' && (
              <MeterFields
                meters={meters}
                values={meterFields}
                onChange={(change) => setMeterFields((current) => ({ ...current, ...change }))}
                inputClass={inputClass}
              />
            )}

            {isEditing && choice !== 'meter' && <p className="text-xs text-slate-500 dark:text-slate-400">Đổi lịch thì chuỗi được tính lại theo lịch mới.</p>}
          </FormRow>

          {/* Không nhớ lần làm trước thì không cần hỏi ngày */}
          {(choice !== 'meter' || meterFields.startValue.trim() !== '') && (
            <FormRow label={choice === 'meter' ? 'Ngày làm gần nhất' : 'Bắt đầu từ'}>
              <input
                type="date"
                value={values.startDate}
                onChange={(event) => event.target.value && update({ startDate: event.target.value })}
                aria-label={choice === 'meter' ? 'Ngày làm gần nhất' : 'Bắt đầu từ'}
                max={choice === 'meter' ? today : undefined}
                className={`w-fit ${inputClass}`}
              />
            </FormRow>
          )}

          <FormRow label="Nhắc">
            <div className="flex flex-wrap items-center gap-3">
              <ChipGroup
                ariaLabel="Nhắc"
                options={[{ value: 'on', label: 'Nhắc lúc' }, { value: 'off', label: 'Không nhắc' }]}
                isSelected={(value) => (value === 'on') === (values.reminderMinutes !== null)}
                onToggle={(value) => update({ reminderMinutes: value === 'on' ? (values.reminderMinutes ?? 8 * 60) : null })}
              />

              {values.reminderMinutes !== null && (
                <input
                  type="time"
                  value={minutesToTime(values.reminderMinutes)}
                  onChange={(event) => update({ reminderMinutes: timeToMinutes(event.target.value) ?? values.reminderMinutes })}
                  aria-label="Giờ nhắc"
                  className={inputClass}
                />
              )}
            </div>

            {values.reminderMinutes !== null && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {choice === 'meter'
                  ? 'Nhắc khi tới mốc, và khi 2 tuần chưa cập nhật số. '
                  : 'Chỉ nhắc ngày tới hạn. Tối vẫn chưa tick thì nhắc thêm một lần. '}
                Cần bật thông báo trong Cài đặt.
              </p>
            )}
          </FormRow>

          {errorMessage && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}
        </div>


        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-night-800">
          <button type="button" onClick={onClose} className="h-11 rounded-lg px-4 font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-night-800">
            Hủy
          </button>

          <button type="submit" disabled={isSaving} className="h-11 rounded-lg bg-gold px-5 font-semibold text-night-950 hover:bg-gold-dark disabled:opacity-50">
            {isSaving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </form>
    </dialog>
  )
}


function FormRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
    </div>
  )
}
