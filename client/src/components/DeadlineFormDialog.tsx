import { addDays, setHours, setMinutes } from 'date-fns'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Deadline, SaveDeadlineInput } from '../types/deadline'
import { fromDateTimeInputValue, toDateTimeInputValue } from '../utils/dateUtils'
import { CloseIcon } from './icons'


interface DeadlineFormDialogProps {
  /** null = thêm mới, có giá trị = sửa deadline này. */
  editingDeadline: Deadline | null
  onSubmit: (input: SaveDeadlineInput) => Promise<boolean>
  onClose: () => void
}


interface FormValues {
  title: string
  dueAt: string
  note: string
  link: string
}

type FormErrors = Partial<Record<keyof FormValues, string>>


export function DeadlineFormDialog({ editingDeadline, onSubmit, onClose }: DeadlineFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [values, setValues] = useState<FormValues>(() => getInitialValues(editingDeadline))
  const [errors, setErrors] = useState<FormErrors>({})
  const [isSaving, setIsSaving] = useState(false)

  const isEditing = editingDeadline !== null


  // Dùng thẻ <dialog> có sẵn của trình duyệt: tự khóa nền, phím Esc tự đóng
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const updateField = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const validationErrors = validate(values)
    setErrors(validationErrors)

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setIsSaving(true)

    const isSaved = await onSubmit({
      title: values.title.trim(),
      dueAt: fromDateTimeInputValue(values.dueAt),
      note: values.note.trim() || null,
      link: values.link.trim() || null,
    })

    setIsSaving(false)

    if (isSaved) {
      onClose()
    }
  }


  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{isEditing ? 'Sửa deadline' : 'Thêm deadline'}</h2>

          <button
            type="button"
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800"
            aria-label="Đóng"
          >
            <CloseIcon />
          </button>
        </div>


        <Field label="Tên deadline" error={errors.title}>
          <input
            type="text"
            value={values.title}
            onChange={(event) => updateField('title', event.target.value)}
            placeholder="Nộp báo cáo CSDL"
            maxLength={200}
            autoFocus
            className={inputClass}
          />
        </Field>

        <Field label="Hạn chót" error={errors.dueAt}>
          <input
            type="datetime-local"
            value={values.dueAt}
            onChange={(event) => updateField('dueAt', event.target.value)}
            className={inputClass}
          />
        </Field>

        <Field label="Ghi chú (không bắt buộc)" error={errors.note}>
          <textarea
            value={values.note}
            onChange={(event) => updateField('note', event.target.value)}
            rows={3}
            maxLength={4000}
            className={inputClass}
          />
        </Field>

        <Field label="Link đính kèm (không bắt buộc)" error={errors.link}>
          <input
            type="url"
            inputMode="url"
            value={values.link}
            onChange={(event) => updateField('link', event.target.value)}
            placeholder="https://..."
            className={inputClass}
          />
        </Field>


        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-lg px-4 font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-night-800"
          >
            Hủy
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="h-11 rounded-lg bg-gold px-5 font-semibold text-night-950 hover:bg-gold-dark disabled:opacity-60"
          >
            {isSaving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </form>
    </dialog>
  )
}


// ---------- Phần phụ trợ ----------

const inputClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-950'


function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
    </label>
  )
}


function getInitialValues(deadline: Deadline | null): FormValues {
  if (deadline) {
    return {
      title: deadline.title,
      dueAt: toDateTimeInputValue(new Date(deadline.dueAt)),
      note: deadline.note ?? '',
      link: deadline.link ?? '',
    }
  }

  // Thêm mới: mặc định 23:59 ngày mai
  const tomorrowNight = setMinutes(setHours(addDays(new Date(), 1), 23), 59)

  return { title: '', dueAt: toDateTimeInputValue(tomorrowNight), note: '', link: '' }
}


/** Kiểm tra trước ở trình duyệt; backend vẫn kiểm tra lại lần nữa. */
function validate(values: FormValues): FormErrors {
  const errors: FormErrors = {}

  if (!values.title.trim()) {
    errors.title = 'Nhập tên deadline.'
  }

  if (!values.dueAt || Number.isNaN(new Date(values.dueAt).getTime())) {
    errors.dueAt = 'Chọn hạn chót.'
  }

  const link = values.link.trim()

  if (link && !link.startsWith('https://')) {
    errors.link = 'Link phải bắt đầu bằng https://'
  }

  return errors
}
