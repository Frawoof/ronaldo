import { useState, type FormEvent } from 'react'
import type { SaveGradesInput, Tag } from '../../types/tag'
import { describeGrades, formatScore, summarizeGrades, type GradeVerdict } from '../../utils/gradeCalculator'
import {
  newGradeItem,
  parseGradeDraft,
  starterGradeDraft,
  toGradeDraft,
  toSaveInput,
  type GradeDraft,
  type GradeDraftItem,
} from '../../utils/gradeDraft'
import { ChevronDownIcon, PlusIcon, TrashIcon } from '../icons'


interface GradePanelProps {
  tag: Tag

  /** Bản đang sửa dở; không có = đang hiện bảng đã lưu */
  draft: GradeDraft | undefined
  onChangeDraft: (draft: GradeDraft) => void
  onDiscardDraft: () => void

  /** Báo lỗi bằng cách throw */
  onSave: (input: SaveGradesInput) => Promise<unknown>
}


const maxItems = 20

const verdictClasses: Record<GradeVerdict['tone'], string> = {
  neutral: 'text-slate-700 dark:text-slate-200',
  good: 'text-emerald-700 dark:text-emerald-400',
  bad: 'text-red-600 dark:text-red-400',
}

const inputClass =
  'h-11 w-full min-w-0 rounded-xl border bg-white px-3 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 dark:bg-night-950'

const validBorder = 'border-slate-300 dark:border-night-700'
const invalidBorder = 'border-red-500'

/** Các cột thẳng hàng giữa dòng tiêu đề và từng dòng điểm */
const rowClass = 'grid grid-cols-[minmax(0,1fr)_4.25rem_4.25rem_2.25rem] items-center gap-2'


/**
 * Bảng điểm của môn: các cột điểm + phần trăm → cần thi bao nhiêu để đạt điểm mong muốn.
 * Gõ tới đâu tính tới đó, nên thử "nếu được 9 thì sao" mà không cần lưu.
 */
export function GradePanel({ tag, draft, onChangeDraft, onDiscardDraft, onSave }: GradePanelProps) {
  const [isExpanded, setIsExpanded] = useState(draft !== undefined)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Cột vừa bấm "Thêm cột" thì đặt con trỏ vào luôn
  const [addedItemId, setAddedItemId] = useState<string | null>(null)


  if (tag.grades.length === 0 && !draft) {
    return (
      <button
        type="button"
        onClick={() => {
          setIsExpanded(true)
          onChangeDraft(starterGradeDraft())
        }}
        className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-400 font-medium text-slate-500 transition-colors hover:border-gold hover:bg-gold/5 hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
      >
        <PlusIcon />
        Tính điểm môn này
      </button>
    )
  }


  const shownDraft = draft ?? toGradeDraft(tag)
  const parsed = parseGradeDraft(shownDraft)

  const summary = summarizeGrades(parsed.items, parsed.targetScore)
  const verdict = describeGrades(parsed.items, parsed.targetScore)

  const errorMessages = saveError ? [...parsed.messages, saveError] : parsed.messages
  const borderOf = (field: string) => (parsed.invalidFields.has(field) ? invalidBorder : validBorder)


  const changeDraft = (changes: Partial<GradeDraft>) => {
    setSaveError(null)
    onChangeDraft({ ...shownDraft, ...changes })
  }


  const changeItem = (id: string, changes: Partial<GradeDraftItem>) => {
    changeDraft({ items: shownDraft.items.map((item) => (item.id === id ? { ...item, ...changes } : item)) })
  }


  const addItem = () => {
    const item = newGradeItem()

    setAddedItemId(item.id)
    changeDraft({ items: [...shownDraft.items, item] })
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (!draft || isSaving || parsed.messages.length > 0) return

    setIsSaving(true)
    setSaveError(null)

    try {
      await onSave(toSaveInput(parsed))
      onDiscardDraft()
    } catch (error) {
      // Giữ nguyên bản đang gõ để bấm Lưu lại được
      setSaveError((error as Error).message)
    }

    setIsSaving(false)
  }


  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-night-800 dark:bg-night-900">
      <button
        type="button"
        onClick={() => setIsExpanded((current) => !current)}
        aria-expanded={isExpanded}
        className="flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-night-800"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Bảng điểm</span>

          <span className={`mt-0.5 block text-pretty break-words ${verdictClasses[verdict.tone]}`}>
            {parsed.items.length > 0 ? verdict.text : 'Chưa có cột điểm nào.'}
          </span>
        </span>

        <ChevronDownIcon
          className={`mt-0.5 shrink-0 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}
        />
      </button>


      {isExpanded && (
        <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-3 px-4 pb-4 pt-1">
          <div className="flex flex-col gap-2">
            <div className={`${rowClass} text-xs font-medium text-slate-500 dark:text-slate-400`}>
              <span>Cột điểm</span>
              <span>Phần %</span>
              <span>Điểm</span>
            </div>

            {shownDraft.items.map((item) => (
              <div key={item.id} className={rowClass}>
                <input
                  type="text"
                  value={item.name}
                  onChange={(event) => changeItem(item.id, { name: event.target.value })}
                  placeholder="Tên cột"
                  aria-label="Tên cột điểm"
                  maxLength={60}
                  autoFocus={item.id === addedItemId}
                  className={`${inputClass} ${borderOf(`${item.id}.name`)}`}
                />

                <input
                  type="text"
                  inputMode="decimal"
                  value={item.weight}
                  onChange={(event) => changeItem(item.id, { weight: event.target.value })}
                  placeholder="%"
                  aria-label={`Phần trăm của ${item.name || 'cột mới'}`}
                  aria-invalid={parsed.invalidFields.has(`${item.id}.weight`)}
                  maxLength={6}
                  className={`${inputClass} ${borderOf(`${item.id}.weight`)}`}
                />

                <input
                  type="text"
                  inputMode="decimal"
                  value={item.score}
                  onChange={(event) => changeItem(item.id, { score: event.target.value })}
                  placeholder="–"
                  aria-label={`Điểm ${item.name || 'cột mới'}`}
                  aria-invalid={parsed.invalidFields.has(`${item.id}.score`)}
                  maxLength={5}
                  className={`${inputClass} font-semibold ${borderOf(`${item.id}.score`)}`}
                />

                <button
                  type="button"
                  onClick={() => changeDraft({ items: shownDraft.items.filter((other) => other.id !== item.id) })}
                  aria-label={`Xóa cột ${item.name || 'mới'}`}
                  title="Xóa cột"
                  className="grid h-11 w-9 place-items-center rounded-xl text-slate-400 hover:bg-red-500/15 hover:text-red-500"
                >
                  <TrashIcon width={18} height={18} />
                </button>
              </div>
            ))}

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={addItem}
                disabled={shownDraft.items.length >= maxItems}
                className="-ml-2 flex h-10 items-center gap-1.5 rounded-lg px-2 font-medium text-sky-600 hover:underline disabled:opacity-50 dark:text-sky-400"
              >
                <PlusIcon width={18} height={18} />
                Thêm cột
              </button>

              <span className={`text-sm ${summary.hasFullWeight ? 'text-slate-500 dark:text-slate-400' : 'font-medium text-orange-600 dark:text-orange-400'}`}>
                Tổng {summary.totalWeight}%
              </span>
            </div>
          </div>


          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200 pt-3 dark:border-night-800">
            <label className="flex items-center gap-2">
              Muốn cả môn được

              <input
                type="text"
                inputMode="decimal"
                value={shownDraft.target}
                onChange={(event) => changeDraft({ target: event.target.value })}
                placeholder="8.0"
                aria-invalid={parsed.invalidFields.has('target')}
                maxLength={5}
                className={`${inputClass} max-w-17 font-semibold ${borderOf('target')}`}
              />
            </label>

            {summary.currentAverage !== null && summary.remainingItems.length > 0 && (
              <span className="text-slate-500 dark:text-slate-400">
                Trung bình hiện tại:{' '}
                <strong className="font-semibold text-slate-900 dark:text-slate-100">{formatScore(summary.currentAverage)}</strong>
              </span>
            )}
          </div>


          {errorMessages.length > 0 && (
            <ul role="alert" className="flex flex-col gap-1 text-sm text-red-600 dark:text-red-400">
              {errorMessages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}


          {draft && (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setSaveError(null)
                  onDiscardDraft()
                }}
                className="h-10 rounded-xl px-4 font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-night-800"
              >
                Hủy
              </button>

              <button
                type="submit"
                disabled={isSaving || parsed.messages.length > 0}
                className="h-10 rounded-xl bg-gold px-5 font-semibold text-night-950 transition-all hover:bg-gold-dark hover:shadow-lg hover:shadow-gold/30 disabled:opacity-50"
              >
                {isSaving ? 'Đang lưu...' : 'Lưu bảng điểm'}
              </button>
            </div>
          )}
        </form>
      )}
    </section>
  )
}
