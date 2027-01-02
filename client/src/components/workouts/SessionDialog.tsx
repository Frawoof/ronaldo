import { Fragment, useState, type FormEvent } from 'react'
import { useAnimatedDialog } from '../../hooks/useAnimatedDialog'
import type { SaveSessionInput, Workout, WorkoutData } from '../../types/workout'
import { formatDate } from '../../utils/meters'
import { bestWeight, describeSets, findExtraExercises, findLastExercise, parseDecimal } from '../../utils/workouts'
import { ChipGroup } from '../ChipGroup'
import { CheckIcon, CloseIcon, PlusIcon } from '../icons'


interface SessionDialogProps {
  data: WorkoutData
  date: string

  /** Buổi tới lượt, dùng khi ngày này chưa ghi gì */
  suggestedWorkout: Workout | null

  /** Trả về lời báo lỗi, hoặc null nếu lưu được */
  onSave: (input: SaveSessionInput) => Promise<string | null>
  onDelete: () => Promise<string | null>
  onClose: () => void
}


type SetField = 'weight' | 'reps'

type SetDraft = Record<SetField, string>

/** Hiệp vừa gõ và các ô đã gõ trong hiệp đó: để gợi ý điền giống vậy cho các hiệp sau */
interface EditedSet {
  exerciseIndex: number
  setIndex: number
  fields: SetField[]
}

/** Bản đang gõ: số để dạng chữ, lúc lưu mới đổi */
interface SessionDraft {
  workoutId: string | null
  workoutName: string
  note: string
  exercises: { name: string; sets: SetDraft[] }[]
}

/** Tên sửa được tại chỗ: nhìn như chữ thường, bấm vào mới thấy khung */
const nameClass =
  '-ml-1.5 w-full rounded-lg border border-transparent bg-transparent px-1.5 outline-none hover:border-slate-300 focus:border-gold dark:hover:border-night-700'

const draftKey = (date: string) => `ronaldo.cache.workoutDraft.${date}`


/**
 * Ghi một buổi tập. Mức tạ điền sẵn theo lần tập trước, chỉ cần sửa chỗ nào khác.
 * Chữ đang gõ được lưu trên máy liên tục: giữa buổi lỡ tắt app thì mở lại vẫn còn.
 */
export function SessionDialog({ data, date, suggestedWorkout, onSave, onDelete, onClose }: SessionDialogProps) {
  const dialogRef = useAnimatedDialog()
  const savedSession = data.sessions.find((session) => session.date === date)

  const [draft, setDraft] = useState<SessionDraft>(() => readDraft(date) ?? buildDraft(data, date, suggestedWorkout))
  const [newName, setNewName] = useState('')
  const [editedSet, setEditedSet] = useState<EditedSet | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const update = (change: Partial<SessionDraft>) => {
    const next = { ...draft, ...change }

    setDraft(next)
    localStorage.setItem(draftKey(date), JSON.stringify(next))
  }


  const updateSets = (exerciseIndex: number, change: (sets: SetDraft[]) => SetDraft[]) => {
    update({
      exercises: draft.exercises.map((exercise, index) =>
        index === exerciseIndex ? { ...exercise, sets: change(exercise.sets) } : exercise,
      ),
    })
  }


  const editSet = (exerciseIndex: number, setIndex: number, field: SetField, value: string) => {
    updateSets(exerciseIndex, (sets) => sets.map((set, index) => (index === setIndex ? { ...set, [field]: value } : set)))

    setEditedSet((current) => {
      const isSameSet = current?.exerciseIndex === exerciseIndex && current.setIndex === setIndex
      const fields = isSameSet ? current.fields : []

      return { exerciseIndex, setIndex, fields: fields.includes(field) ? fields : [...fields, field] }
    })
  }


  /** Điền ô này của hiệp vừa gõ xuống mọi hiệp sau; ô còn lại giữ nguyên. */
  const copyToNextSets = (exerciseIndex: number, setIndex: number, field: SetField) => {
    updateSets(exerciseIndex, (sets) =>
      sets.map((set, index) => (index > setIndex ? { ...set, [field]: sets[setIndex][field] } : set)),
    )
  }


  /** Các ô vừa gõ mà hiệp sau còn khác: mới cần nút điền */
  const fieldsToCopy = (exerciseIndex: number, setIndex: number): SetField[] => {
    if (editedSet?.exerciseIndex !== exerciseIndex || editedSet.setIndex !== setIndex) return []

    const { sets } = draft.exercises[exerciseIndex]

    return (['weight', 'reps'] as const).filter((field) => {
      const value = sets[setIndex][field]

      return (
        editedSet.fields.includes(field) &&
        typeof parseDecimal(value) === 'number' &&
        sets.slice(setIndex + 1).some((set) => set[field] !== value)
      )
    })
  }


  const addExercise = (name: string) => {
    if (!name) return

    update({ exercises: [...draft.exercises, { name, sets: prefillSets(data, name, date, 3) }] })
  }


  const addTypedExercise = () => {
    addExercise(newName.trim())
    setNewName('')
  }


  const extraNames = savedSession
    ? []
    : findExtraExercises(data, draft.workoutId, draft.exercises.map((exercise) => exercise.name), date)


  const clearDraftAndClose = () => {
    localStorage.removeItem(draftKey(date))
    onClose()
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (!draft.workoutName.trim()) return setErrorMessage('Buổi tập cần có tên.')
    if (draft.exercises.some((exercise) => !exercise.name.trim())) return setErrorMessage('Mỗi bài tập cần có tên.')

    const exercises = draft.exercises.map((exercise) => ({
      name: exercise.name,
      sets: exercise.sets.map((set) => ({ weight: parseDecimal(set.weight), reps: parseDecimal(set.reps) })),
    }))

    const wrong = exercises.find((exercise) =>
      exercise.sets.some((set) => set.weight === undefined || set.reps === undefined || !Number.isInteger(set.reps ?? 0)),
    )

    if (wrong) return setErrorMessage(`${wrong.name}: mức tạ hoặc số lần chưa đúng.`)

    setIsSaving(true)

    const problem = await onSave({
      workoutId: draft.workoutId,
      workoutName: draft.workoutName,
      note: draft.note,

      // Hiệp để trống cả hai ô là hiệp không tập
      exercises: exercises
        .map((exercise) => ({
          name: exercise.name,
          sets: exercise.sets
            .map((set) => ({ weight: set.weight ?? null, reps: set.reps ?? null }))
            .filter((set) => set.weight !== null || set.reps !== null),
        }))
        .filter((exercise) => exercise.sets.length > 0),
    })

    setIsSaving(false)

    if (problem) setErrorMessage(problem)
    else clearDraftAndClose()
  }


  const handleDelete = async () => {
    if (!window.confirm(`Xóa buổi tập ngày ${formatDate(date)}?`)) return

    const problem = await onDelete()

    if (problem) setErrorMessage(problem)
    else clearDraftAndClose()
  }


  const numberClass =
    'h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-center text-lg font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-950'

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto max-h-none w-[calc(100%-1rem)] max-w-lg rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex max-h-[94dvh] flex-col">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-night-800">
          <div className="min-w-0 flex-1">
            <input
              type="text"
              value={draft.workoutName}
              onChange={(event) => update({ workoutName: event.target.value })}
              aria-label="Tên buổi tập"
              maxLength={60}
              className={`text-lg font-bold ${nameClass}`}
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">{formatDate(date)}</p>
          </div>

          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-11 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800">
            <CloseIcon />
          </button>
        </div>


        <div className="flex flex-col gap-5 overflow-y-auto px-4 py-4">
          {data.workouts.length > 1 && !savedSession && (
            <ChipGroup
              ariaLabel="Buổi tập"
              options={data.workouts.map((workout) => ({ value: workout.id, label: workout.name }))}
              isSelected={(id) => id === draft.workoutId}
              onToggle={(id) => {
                setEditedSet(null)
                update(buildDraft(data, date, data.workouts.find((workout) => workout.id === id) ?? null))
              }}
            />
          )}

          {draft.exercises.map((exercise, exerciseIndex) => {
            const last = findLastExercise(data, exercise.name, date)
            const best = bestWeight(data, exercise.name, date)

            return (
              <section key={exerciseIndex} aria-label={exercise.name} className="card-enter flex flex-col gap-2">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={exercise.name}
                      onChange={(event) =>
                        update({
                          exercises: draft.exercises.map((item, index) =>
                            index === exerciseIndex ? { ...item, name: event.target.value } : item,
                          ),
                        })
                      }
                      aria-label={`Tên bài ${exerciseIndex + 1}`}
                      maxLength={60}
                      className={`font-semibold ${nameClass}`}
                    />
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {last ? `Lần trước (${formatDate(last.date).slice(0, 5)}): ${describeSets(last.sets)}` : 'Chưa tập bài này lần nào'}
                      {best !== null && ` · nặng nhất ${best}kg`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditedSet(null)
                      update({ exercises: draft.exercises.filter((_, index) => index !== exerciseIndex) })
                    }}
                    aria-label={`Bỏ bài ${exercise.name}`}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500"
                  >
                    <CloseIcon width={16} height={16} />
                  </button>
                </div>

                {exercise.sets.map((set, setIndex) => (
                  <Fragment key={setIndex}>
                    <div className="card-enter grid grid-cols-[auto_1fr_auto_1fr_auto_2.25rem] items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                      <span className="whitespace-nowrap tabular-nums">Hiệp {setIndex + 1}</span>

                      <input
                        type="text"
                        inputMode="decimal"
                        value={set.weight}
                        onChange={(event) => editSet(exerciseIndex, setIndex, 'weight', event.target.value)}
                        aria-label={`${exercise.name}, hiệp ${setIndex + 1}, mức tạ`}
                        placeholder="–"
                        maxLength={7}
                        className={`${numberClass} text-slate-900 dark:text-slate-100`}
                      />
                      kg ×
                      <input
                        type="text"
                        inputMode="numeric"
                        value={set.reps}
                        onChange={(event) => editSet(exerciseIndex, setIndex, 'reps', event.target.value)}
                        aria-label={`${exercise.name}, hiệp ${setIndex + 1}, số lần`}
                        placeholder="–"
                        maxLength={4}
                        className={`${numberClass} text-slate-900 dark:text-slate-100`}
                      />
                      lần

                      <button
                        type="button"
                        onClick={() => {
                          setEditedSet(null)
                          updateSets(exerciseIndex, (sets) => sets.filter((_, index) => index !== setIndex))
                        }}
                        aria-label={`Bỏ hiệp ${setIndex + 1} của ${exercise.name}`}
                        className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500"
                      >
                        <CloseIcon width={14} height={14} />
                      </button>
                    </div>

                    {fieldsToCopy(exerciseIndex, setIndex).length > 0 && (
                      <div className="card-enter flex flex-wrap justify-center gap-2">
                        {fieldsToCopy(exerciseIndex, setIndex).map((field) => (
                          <button
                            key={field}
                            type="button"
                            onClick={() => copyToNextSets(exerciseIndex, setIndex, field)}
                            aria-label={`${describeField(field, set[field])} cho các hiệp sau`}
                            className="flex h-9 items-center gap-1.5 rounded-full border border-gold/60 bg-gold/10 px-3 text-sm font-medium text-gold-dark hover:bg-gold/25 dark:text-gold"
                          >
                            <CheckIcon width={14} height={14} strokeWidth={3} />
                            {describeField(field, set[field])} <span className="hidden sm:inline">cho các</span> hiệp sau
                          </button>
                        ))}
                      </div>
                    )}
                  </Fragment>
                ))}

                <button
                  type="button"
                  onClick={() => updateSets(exerciseIndex, (sets) => [...sets, sets.at(-1) ?? { weight: '', reps: '' }])}
                  className="flex h-9 items-center gap-1 self-start rounded-lg px-2 text-sm font-medium text-sky-600 hover:underline dark:text-sky-400"
                >
                  <PlusIcon width={16} height={16} />
                  Thêm hiệp
                </button>
              </section>
            )
          })}


          {extraNames.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-slate-500 dark:text-slate-400">Lần trước có tập thêm:</span>
              {extraNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => addExercise(name)}
                  aria-label={`Thêm lại bài ${name}`}
                  className="flex min-h-9 items-center gap-1 rounded-full border border-slate-300 px-3 text-left text-sm font-medium hover:border-gold dark:border-night-700"
                >
                  <PlusIcon width={14} height={14} className="shrink-0" />
                  {name}
                </button>
              ))}
            </div>
          )}

          <div className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addTypedExercise()
                }
              }}
              placeholder="Thêm bài khác"
              aria-label="Tên bài thêm"
              maxLength={60}
              className="h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
            />
            <button type="button" onClick={addTypedExercise} className="h-11 rounded-lg border border-slate-300 px-4 font-medium hover:border-gold dark:border-night-700">
              Thêm
            </button>
          </div>

          <textarea
            value={draft.note}
            onChange={(event) => update({ note: event.target.value })}
            placeholder="Ghi chú: cảm giác, chỗ đau, lần sau tăng tạ..."
            aria-label="Ghi chú buổi tập"
            rows={3}
            maxLength={1000}
            // shrink-0: danh sách dài thì cuộn, không ép dẹp ô này
            className="shrink-0 resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
          />

          {errorMessage && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}
        </div>


        <div className="flex gap-2 border-t border-slate-200 px-4 py-3 dark:border-night-800">
          {savedSession && (
            <button type="button" onClick={() => void handleDelete()} className="h-12 rounded-xl px-4 font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400">
              Xóa
            </button>
          )}

          <button type="submit" disabled={isSaving} className="h-12 flex-1 rounded-xl bg-gold font-semibold text-night-950 hover:bg-gold-dark disabled:opacity-50">
            {isSaving ? 'Đang lưu...' : savedSession ? 'Lưu thay đổi' : 'Xong buổi tập'}
          </button>
        </div>
      </form>
    </dialog>
  )
}


function describeField(field: SetField, value: string): string {
  return field === 'weight' ? `${value.trim()}kg` : `${value.trim()} lần`
}


function buildDraft(data: WorkoutData, date: string, workout: Workout | null): SessionDraft {
  const saved = data.sessions.find((session) => session.date === date)

  if (saved) {
    return {
      workoutId: saved.workoutId,
      workoutName: saved.workoutName,
      note: saved.note,
      exercises: saved.exercises.map((exercise) => ({
        name: exercise.name,
        sets: exercise.sets.map((set) => ({ weight: String(set.weight ?? ''), reps: String(set.reps ?? '') })),
      })),
    }
  }

  return {
    workoutId: workout?.id ?? null,
    workoutName: workout?.name ?? 'Buổi tập',
    note: '',
    exercises: (workout?.exercises ?? []).map((exercise) => ({
      name: exercise.name,
      sets: prefillSets(data, exercise.name, date, exercise.sets, exercise.reps),
    })),
  }
}


/** Điền sẵn như lần tập trước; chưa tập bao giờ thì chỉ điền số lần dự định ("8-12" lấy 8). */
function prefillSets(data: WorkoutData, name: string, date: string, count: number, reps = ''): SetDraft[] {
  const lastSets = findLastExercise(data, name, date)?.sets

  // Lần trước tập nhiều hiệp hơn lịch thì điền đủ số hiệp đó
  return Array.from({ length: Math.max(count, lastSets?.length ?? 0) }, (_, index) => {
    const last = lastSets?.[Math.min(index, lastSets.length - 1)]

    return last
      ? { weight: String(last.weight ?? ''), reps: String(last.reps ?? '') }
      : { weight: '', reps: /\d+/.exec(reps)?.[0] ?? '' }
  })
}


function readDraft(date: string): SessionDraft | null {
  try {
    return JSON.parse(localStorage.getItem(draftKey(date)) ?? 'null') as SessionDraft | null
  } catch {
    return null
  }
}
