import { addDays, setHours, setMinutes } from 'date-fns'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import type { SaveDeadlineInput } from '../types/deadline'
import type { Tag } from '../types/tag'
import { formatDueDate } from '../utils/dateUtils'
import { defaultReminderOffsets, recurrenceOptions } from '../utils/deadlineOptions'
import { capitalizeFirst } from '../utils/autoCapitalize'
import { parseQuickAdd } from '../utils/quickAddParser'
import { TagBadge } from './TagBadge'


interface QuickAddBarProps {
  tags: Tag[]
  now: Date
  onCreate: (input: SaveDeadlineInput) => Promise<boolean>
  onOpenFullForm: (draft: SaveDeadlineInput) => void
}


/**
 * Ô gõ nhanh một dòng, ví dụ "nộp báo cáo thứ 6 9h #csdl gấp".
 * Gõ tới đâu hiện xem trước tới đó; Enter để tạo luôn.
 */
export function QuickAddBar({ tags, now, onCreate, onOpenFullForm }: QuickAddBarProps) {
  const [text, setText] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [nudgeId, setNudgeId] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  // "mai nộp báo cáo" bỏ chữ "mai" đi thì tên còn lại cũng phải viết hoa
  const parsed = useMemo(() => {
    const result = parseQuickAdd(text, now, tags)

    return { ...result, title: capitalizeFirst(result.title) }
  }, [text, now, tags])

  // Không nhận ra ngày giờ thì mặc định 23:59 ngày mai
  const dueAt = parsed.dueAt ?? setMinutes(setHours(addDays(now, 1), 23), 59)
  const tag = tags.find((item) => item.id === parsed.tagId) ?? null
  const recurrenceLabel = recurrenceOptions.find((option) => option.value === parsed.recurrence)?.label

  const canSubmit = parsed.title.length > 0 && !isSaving


  const buildInput = (): SaveDeadlineInput => ({
    title: parsed.title,
    dueAt: dueAt.toISOString(),
    note: null,
    link: parsed.link,
    priority: parsed.priority,
    kind: parsed.kind,
    tagId: parsed.tagId,
    recurrence: parsed.recurrence,
    reminderOffsetsMinutes: defaultReminderOffsets,
    checklist: [],
  })


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    // Chưa gõ gì: đưa con trỏ vào ô nhập và rung nhẹ để gợi ý, thay vì làm mờ nút
    if (parsed.title.length === 0) {
      inputRef.current?.focus()
      setNudgeId((id) => id + 1)
      return
    }

    if (!canSubmit) return

    setIsSaving(true)
    const isCreated = await onCreate(buildInput())
    setIsSaving(false)

    if (isCreated) {
      setText('')
    }
  }


  return (
    <form onSubmit={handleSubmit} className="mb-4">
      <div className="flex gap-2">
        <input
          key={nudgeId}
          ref={inputRef}
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder='Gõ nhanh: "nộp báo cáo thứ 6 9h #csdl gấp"'
          aria-label="Gõ nhanh deadline"
          enterKeyHint="done"
          maxLength={300}
          autoFocus={nudgeId > 0}
          className={`${nudgeId > 0 ? 'nudge' : ''} min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-base outline-none transition-colors hover:border-gold/50 focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-900`}
        />

        <button
          type="submit"
          disabled={isSaving}
          className="h-12 shrink-0 rounded-xl bg-gold px-4 font-semibold text-night-950 transition-all duration-150 hover:bg-gold-dark hover:shadow-lg hover:shadow-gold/30 active:scale-95 disabled:cursor-wait disabled:opacity-70"
        >
          Thêm
        </button>
      </div>


      {text.trim() && (
        <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-sm">
          <span className={parsed.dueAt ? 'font-medium text-gold-dark dark:text-gold' : 'text-slate-500 dark:text-slate-400'}>
            {parsed.dueAt ? formatDueDate(dueAt) : `Chưa có hạn → mặc định ${formatDueDate(dueAt)}`}
          </span>

          {tag && <TagBadge tag={tag} />}

          {parsed.kind === 'exam' && <span className="font-medium text-rose-600 dark:text-rose-400">📝 Kiểm tra</span>}

          {parsed.priority === 'high' && <span className="font-medium text-red-600 dark:text-red-400">Ưu tiên cao</span>}

          {parsed.recurrence !== 'none' && <span className="text-slate-500 dark:text-slate-400">↻ {recurrenceLabel}</span>}

          {parsed.link && (
            <span className="max-w-48 truncate text-sky-600 dark:text-sky-400">🔗 {new URL(parsed.link).hostname}</span>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenFullForm(buildInput())
              setText('')
            }}
            className="ml-auto font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            Chi tiết…
          </button>
        </div>
      )}
    </form>
  )
}
