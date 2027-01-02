import type { Meter } from '../../types/meter'
import { ChipGroup } from '../ChipGroup'


/** Chữ đang gõ trong phần "Theo km" của form; đổi sang số lúc lưu */
export interface MeterFieldValues {
  /** "new" = thêm xe / máy mới */
  meterId: string
  newName: string
  newUnit: string
  currentValue: string
  everyAmount: string
  everyMonths: string
  startValue: string
}


interface MeterFieldsProps {
  meters: Meter[]
  values: MeterFieldValues
  onChange: (change: Partial<MeterFieldValues>) => void
  inputClass: string
}


/** Phần form của việc theo số: chọn xe, bao nhiêu km một lần, lần làm gần nhất. */
export function MeterFields({ meters, values, onChange, inputClass }: MeterFieldsProps) {
  const isNew = values.meterId === 'new'
  const unit = (isNew ? values.newUnit : meters.find((meter) => meter.id === values.meterId)?.unit) || 'km'

  const numberInput = (label: string, key: keyof MeterFieldValues, placeholder: string, width: string) => (
    <input
      type="text"
      inputMode="numeric"
      value={values[key]}
      onChange={(event) => onChange({ [key]: event.target.value })}
      aria-label={label}
      placeholder={placeholder}
      maxLength={12}
      className={`${width} ${inputClass}`}
    />
  )

  return (
    <div className="flex flex-col gap-3">
      {meters.length > 0 && (
        <ChipGroup
          ariaLabel="Xe hoặc máy"
          options={[...meters.map((meter) => ({ value: meter.id, label: meter.name })), { value: 'new', label: '+ Xe / máy mới' }]}
          isSelected={(id) => id === values.meterId}
          onToggle={(id) => onChange({ meterId: id })}
        />
      )}

      {isNew && (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-3 dark:border-night-700">
          <input
            type="text"
            value={values.newName}
            onChange={(event) => onChange({ newName: event.target.value })}
            placeholder="Tên xe, ví dụ: Xe Wave"
            aria-label="Tên xe hoặc máy"
            maxLength={60}
            className={inputClass}
          />

          <div className="flex flex-wrap items-center gap-2">
            Đang ở số {numberInput('Số hiện tại', 'currentValue', '12.340', 'w-28')}
            <input
              type="text"
              value={values.newUnit}
              onChange={(event) => onChange({ newUnit: event.target.value })}
              aria-label="Đơn vị"
              autoCapitalize="none"
              maxLength={12}
              className={`w-20 ${inputClass}`}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        Cứ {numberInput('Bao nhiêu một lần', 'everyAmount', '2.000', 'w-24')} {unit} một lần
      </div>

      <div className="flex flex-wrap items-center gap-2">
        hoặc {numberInput('Số tháng', 'everyMonths', 'không', 'w-20')} tháng, cái nào tới trước
      </div>

      <div className="flex flex-wrap items-center gap-2">
        Lần gần nhất làm lúc {numberInput('Số lúc làm gần nhất', 'startValue', 'không nhớ', 'w-28')} {unit}
      </div>
    </div>
  )
}
