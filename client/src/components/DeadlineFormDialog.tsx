import { addDays, setHours, setMinutes } from 'date-fns'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Deadline, DeadlineKind, Priority, Recurrence, SaveDeadlineInput } from '../types/deadline'
import type { SaveTagInput, Tag } from '../types/tag'
import { fromDateTimeInputValue, toDateTimeInputValue } from '../utils/dateUtils'
import {
  defaultReminderOffsets,
  kindOptions,
  priorityOptions,
  recurrenceOptions,
  reminderOptions,
} from '../utils/deadlineOptions'
import { ChecklistEditor, type ChecklistDraftItem } from './ChecklistEditor'
import { ChipGroup } from './ChipGroup'
import { CloseIcon } from './icons'
import { TagPicker } from './TagPicker'


interface DeadlineFormDialogProps {
  /** null = thêm mới, có giá trị = sửa deadline này. */
  editingDeadline: Deadline | null

  /** Thêm mới với các ô điền sẵn (từ ô gõ nhanh hoặc nội dung chia sẻ từ app khác) */
  draft?: SaveDeadlineInput | null
  tags: Tag[]
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
  onSubmit: (input: SaveDeadlineInput) => Promise<boolean>
  onClose: () => void

  /** Mở hộp thoại chia sẻ (chỉ có khi đang sửa) */
  onShare?: (deadline: Deadline) => void
}


interface FormValues {
  title: string
  dueAt: string
  note: string
  link: string
  priority: Priority
  kind: DeadlineKind
  tagId: string | null
  recurrence: Recurrence
  reminderOffsetsMinutes: number[]
  checklist: ChecklistDraftItem[]
}

type FormErrors = Partial<Record<'title' | 'dueAt' | 'link', string>>


export function DeadlineFormDialog({
  editingDeadline,
  draft = null,
  tags,
  onCreateTag,
  onSubmit,
  onClose,
  onShare,
}: DeadlineFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [values, setValues] = useState<FormValues>(() => getInitialValues(editingDeadline, draft))
  const [errors, setErrors] = useState<FormErrors>({})
  const [isSaving, setIsSaving] = useState(false)

  const isEditing = editingDeadline !== null

  // Sửa deadline đã có ghi chú / link / checklist thì mở sẵn phần chi tiết
  const [showDetails] = useState(
    () => Boolean(editingDeadline?.note || editingDeadline?.checklist.length || draft?.note),
  )


  // Dùng thẻ <dialog> có sẵn của trình duyệt: tự khóa nền, phím Esc tự đóng
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const updateField = <TField extends keyof FormValues>(field: TField, value: FormValues[TField]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }


  const toggleReminder = (minutes: number) => {
    const current = values.reminderOffsetsMinutes
    const next = current.includes(minutes) ? current.filter((value) => value !== minutes) : [...current, minutes]

    updateField('reminderOffsetsMinutes', next)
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
      priority: values.priority,
      kind: values.kind,
      tagId: values.tagId,
      recurrence: values.recurrence,
      reminderOffsetsMinutes: values.reminderOffsetsMinutes,
      checklist: values.checklist
        .filter((item) => item.title.trim())
        .map((item) => ({ id: item.id, title: item.title.trim(), isDone: item.isDone })),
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
      <form onSubmit={handleSubmit} noValidate className="flex max-h-[90dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-night-800">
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


        {/* Phần thân cuộn được khi form dài */}
        <div className="flex flex-col gap-5 overflow-y-auto px-5 py-4">
          <Field label="Tên deadline" error={errors.title}>
            <input
              type="text"
              value={values.title}
              onChange={(event) => updateField('title', event.target.value)}
              placeholder="Nộp báo cáo CSDL"
              aria-label="Tên deadline"
              maxLength={200}
              autoFocus
              className={inputClass}
            />
          </Field>

          <Field label="Loại">
            <ChipGroup
              ariaLabel="Loại deadline"
              options={kindOptions}
              isSelected={(value) => value === values.kind}
              onToggle={(value) => updateField('kind', value)}
            />
          </Field>

          <Field label="Hạn chót" error={errors.dueAt}>
            <input
              type="datetime-local"
              aria-label="Hạn chót"
              value={values.dueAt}
              onChange={(event) => updateField('dueAt', event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Link đính kèm" error={errors.link}>
            <input
              type="url"
              inputMode="url"
              aria-label="Link đính kèm"
              value={values.link}
              onChange={(event) => updateField('link', event.target.value)}
              placeholder="https://..."
              className={inputClass}
            />
          </Field>

          <Field label="Tag / môn học">
            <TagPicker
              tags={tags}
              selectedTagId={values.tagId}
              onSelect={(tagId) => updateField('tagId', tagId)}
              onCreateTag={onCreateTag}
            />
          </Field>

          <Field label="Mức ưu tiên">
            <ChipGroup
              ariaLabel="Mức ưu tiên"
              options={priorityOptions}
              isSelected={(value) => value === values.priority}
              onToggle={(value) => updateField('priority', value)}
            />
          </Field>

          <Field label="Nhắc trước">
            <ChipGroup
              ariaLabel="Nhắc trước"
              options={reminderOptions.map((option) => ({ value: option.minutes, label: option.label }))}
              isSelected={(minutes) => values.reminderOffsetsMinutes.includes(minutes)}
              onToggle={toggleReminder}
            />
          </Field>

          <Field label="Lặp lại">
            <ChipGroup
              ariaLabel="Lặp lại"
              options={recurrenceOptions}
              isSelected={(value) => value === values.recurrence}
              onToggle={(value) => updateField('recurrence', value)}
            />
          </Field>


          <details open={showDetails} className="group rounded-lg border border-slate-200 dark:border-night-800">
            <summary className="cursor-pointer select-none px-4 py-3 font-medium text-slate-600 dark:text-slate-300">
              Thêm chi tiết: các bước nhỏ, ghi chú
            </summary>

            <div className="flex flex-col gap-5 px-4 pb-4">
              <Field label="Các bước nhỏ">
                <ChecklistEditor items={values.checklist} onChange={(items) => updateField('checklist', items)} />
              </Field>

              <Field label="Ghi chú">
                <textarea
                  value={values.note}
                  onChange={(event) => updateField('note', event.target.value)}
                  rows={3}
                  aria-label="Ghi chú"
                  maxLength={4000}
                  className={inputClass}
                />
              </Field>

            </div>
          </details>
        </div>


        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-night-800">
          {editingDeadline && onShare && (
            <button
              type="button"
              onClick={() => onShare(editingDeadline)}
              className="mr-auto h-11 rounded-lg px-4 font-medium text-sky-600 hover:bg-sky-50 dark:text-sky-400 dark:hover:bg-sky-950"
            >
              Chia sẻ
            </button>
          )}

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
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {error && <span className="text-sm text-red-600 dark:text-red-400">{error}</span>}
    </div>
  )
}


function getInitialValues(deadline: Deadline | null, draft: SaveDeadlineInput | null): FormValues {
  if (deadline) {
    return {
      title: deadline.title,
      dueAt: toDateTimeInputValue(new Date(deadline.dueAt)),
      note: deadline.note ?? '',
      link: deadline.link ?? '',
      priority: deadline.priority,
      kind: deadline.kind,
      tagId: deadline.tagId,
      recurrence: deadline.recurrence,
      reminderOffsetsMinutes: deadline.reminderOffsetsMinutes,
      checklist: deadline.checklist.map((item) => ({ ...item, key: item.id })),
    }
  }

  if (draft) {
    return {
      title: draft.title,
      dueAt: toDateTimeInputValue(new Date(draft.dueAt)),
      note: draft.note ?? '',
      link: draft.link ?? '',
      priority: draft.priority,
      kind: draft.kind,
      tagId: draft.tagId,
      recurrence: draft.recurrence,
      reminderOffsetsMinutes: draft.reminderOffsetsMinutes,
      checklist: [],
    }
  }

  // Thêm mới: mặc định 23:59 ngày mai
  const tomorrowNight = setMinutes(setHours(addDays(new Date(), 1), 23), 59)

  return {
    title: '',
    dueAt: toDateTimeInputValue(tomorrowNight),
    note: '',
    link: '',
    priority: 'normal',
    kind: 'assignment',
    tagId: null,
    recurrence: 'none',
    reminderOffsetsMinutes: defaultReminderOffsets,
    checklist: [],
  }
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
