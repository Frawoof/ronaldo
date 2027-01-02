import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { SavePlanInput, WorkoutData } from '../../types/workout'
import { minutesToTime, timeToMinutes, toDateText, toDayNumber, weekdayOptions } from '../../utils/habits'
import { cyclePosition } from '../../utils/workouts'
import { ChipGroup } from '../ChipGroup'
import { CloseIcon, PlusIcon } from '../icons'


interface PlanDialogProps {
  data: WorkoutData
  today: string

  /** Trả về lời báo lỗi, hoặc null nếu lưu được */
  onSave: (input: SavePlanInput) => Promise<string | null>
  onClose: () => void
}


type ScheduleChoice = '2-1' | '3-1' | '4-2' | 'custom' | 'weekdays'

const scheduleOptions: { value: ScheduleChoice; label: string }[] = [
  { value: '2-1', label: 'Tập 2 nghỉ 1' },
  { value: '3-1', label: 'Tập 3 nghỉ 1' },
  { value: '4-2', label: 'Tập 4 nghỉ 2' },
  { value: 'custom', label: 'Tự chọn' },
  { value: 'weekdays', label: 'Theo thứ' },
]

interface WorkoutDraft {
  id: string | null
  name: string
  exercises: { name: string; sets: string; reps: string }[]
}

const inputClass =
  'h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base outline-none focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-950'


/** Lập hoặc sửa lịch tập: tập mấy nghỉ mấy, và các buổi xoay vòng kèm bài tập. */
export function PlanDialog({ data, today, onSave, onClose }: PlanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const phase = data.plan?.phases.at(-1)
  const usesWeekdays = (phase?.weekdays.length ?? 0) > 0

  const [choice, setChoice] = useState<ScheduleChoice>(() => {
    if (!phase) return '2-1'
    if (usesWeekdays) return 'weekdays'

    const preset = `${phase.trainDays}-${phase.restDays}`

    return scheduleOptions.some((option) => option.value === preset) ? (preset as ScheduleChoice) : 'custom'
  })

  const [trainText, setTrainText] = useState(String(phase && !usesWeekdays ? phase.trainDays : 5))
  const [restText, setRestText] = useState(String(phase && !usesWeekdays ? phase.restDays : 2))
  const [weekdays, setWeekdays] = useState(usesWeekdays ? phase!.weekdays : [1, 3, 5])
  const [position, setPosition] = useState(phase && !usesWeekdays ? cyclePosition(phase, toDayNumber(today)) : 0)
  const [reminderMinutes, setReminderMinutes] = useState(data.plan ? data.plan.reminderMinutes : 17 * 60)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [workouts, setWorkouts] = useState<WorkoutDraft[]>(() =>
    data.workouts.length > 0
      ? data.workouts.map((workout) => ({
          ...workout,
          exercises: workout.exercises.map((exercise) => ({ ...exercise, sets: String(exercise.sets) })),
        }))
      : [{ id: null, name: 'Buổi A', exercises: [{ name: '', sets: '3', reps: '8-12' }] }],
  )

  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])


  const [trainDays, restDays] = choice === 'custom' ? [Number(trainText), Number(restText)] : choice.split('-').map(Number)
  const isCycleValid = Number.isInteger(trainDays) && trainDays >= 1 && trainDays <= 14 && Number.isInteger(restDays) && restDays >= 0 && restDays <= 14
  const cycleLength = isCycleValid ? trainDays + restDays : 1
  const safePosition = Math.min(position, cycleLength - 1)


  const updateWorkout = (index: number, change: Partial<WorkoutDraft>) => {
    setWorkouts((current) => current.map((workout, item) => (item === index ? { ...workout, ...change } : workout)))
  }


  const moveUp = (index: number) => {
    setWorkouts((current) => {
      const next = [...current]
      ;[next[index - 1], next[index]] = [next[index], next[index - 1]]

      return next
    })
  }


  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    if (choice === 'weekdays' && weekdays.length === 0) return setErrorMessage('Chọn ít nhất một thứ trong tuần.')
    if (choice !== 'weekdays' && !isCycleValid) return setErrorMessage('Số ngày tập từ 1 đến 14, số ngày nghỉ từ 0 đến 14.')
    if (workouts.some((workout) => !workout.name.trim())) return setErrorMessage('Mỗi buổi tập cần có tên.')

    // Dòng bài tập để trống tên thì bỏ qua
    const cleaned = workouts.map((workout) => ({
      id: workout.id,
      name: workout.name.trim(),
      exercises: workout.exercises
        .filter((exercise) => exercise.name.trim())
        .map((exercise) => ({ name: exercise.name.trim(), sets: Number(exercise.sets), reps: exercise.reps.trim() })),
    }))

    const wrong = cleaned.flatMap((workout) => workout.exercises).find((exercise) => !(Number.isInteger(exercise.sets) && exercise.sets >= 1 && exercise.sets <= 20))

    if (wrong) return setErrorMessage(`${wrong.name}: số hiệp phải từ 1 đến 20.`)

    setErrorMessage(null)
    setIsSaving(true)

    const problem = await onSave({
      weekdays: choice === 'weekdays' ? weekdays : [],
      trainDays: choice === 'weekdays' ? 0 : trainDays,
      restDays: choice === 'weekdays' ? 0 : restDays,
      cycleStart: toDateText(toDayNumber(today) - safePosition),
      reminderMinutes,
      workouts: cleaned,
    })

    setIsSaving(false)

    if (problem) setErrorMessage(problem)
    else onClose()
  }


  const labelClass = 'text-sm font-medium text-slate-600 dark:text-slate-300'

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto max-h-none w-[calc(100%-1rem)] max-w-lg rounded-2xl bg-white p-0 text-left text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <form onSubmit={(event) => void handleSubmit(event)} noValidate className="flex max-h-[94dvh] flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-night-800">
          <h2 className="text-lg font-bold">Lịch tập</h2>

          <button type="button" onClick={onClose} aria-label="Đóng" className="grid size-11 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800">
            <CloseIcon />
          </button>
        </div>


        <div className="flex flex-col gap-6 overflow-y-auto px-4 py-4">
          <div className="flex flex-col gap-3">
            <span className={labelClass}>Tập mấy nghỉ mấy</span>
            <ChipGroup ariaLabel="Tập mấy nghỉ mấy" options={scheduleOptions} isSelected={(value) => value === choice} onToggle={setChoice} />

            {choice === 'custom' && (
              <div className="flex items-center gap-2">
                Tập
                <input type="text" inputMode="numeric" value={trainText} onChange={(event) => setTrainText(event.target.value)} aria-label="Số ngày tập" maxLength={2} className={`w-14 text-center ${inputClass}`} />
                ngày, nghỉ
                <input type="text" inputMode="numeric" value={restText} onChange={(event) => setRestText(event.target.value)} aria-label="Số ngày nghỉ" maxLength={2} className={`w-14 text-center ${inputClass}`} />
                ngày
              </div>
            )}

            {choice === 'weekdays' ? (
              <ChipGroup
                ariaLabel="Các thứ tập"
                options={weekdayOptions}
                isSelected={(day) => weekdays.includes(day)}
                onToggle={(day) => setWeekdays((current) => (current.includes(day) ? current.filter((item) => item !== day) : [...current, day]))}
              />
            ) : (
              isCycleValid && (
                <>
                  <span className={labelClass}>Hôm nay là</span>
                  <ChipGroup
                    ariaLabel="Hôm nay là"
                    options={Array.from({ length: cycleLength }, (_, index) => ({
                      value: index,
                      label: index < trainDays ? `Ngày tập ${index + 1}` : `Ngày nghỉ ${index - trainDays + 1}`,
                    }))}
                    isSelected={(index) => index === safePosition}
                    onToggle={setPosition}
                  />
                </>
              )
            )}
          </div>


          <div className="flex flex-col gap-3">
            <div>
              <span className={labelClass}>Các buổi tập</span>
              <p className="text-xs text-slate-500 dark:text-slate-400">Xoay vòng theo thứ tự này, không phụ thuộc số ngày tập. Mức tạ thì nhập lúc tập.</p>
            </div>

            {workouts.map((workout, index) => (
              <section key={index} aria-label={`Buổi ${index + 1}`} className="flex flex-col gap-2 rounded-xl border border-slate-200 p-3 dark:border-night-700">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={workout.name}
                    onChange={(event) => updateWorkout(index, { name: event.target.value })}
                    placeholder="Ví dụ: Ngực - vai"
                    aria-label={`Tên buổi ${index + 1}`}
                    maxLength={60}
                    className={`flex-1 font-semibold ${inputClass}`}
                  />

                  <button type="button" disabled={index === 0} onClick={() => moveUp(index)} aria-label={`Đưa buổi ${index + 1} lên trước`} title="Đưa lên trước" className="grid size-10 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 disabled:invisible dark:hover:bg-night-800">
                    ↑
                  </button>

                  <button type="button" disabled={workouts.length === 1} onClick={() => setWorkouts((current) => current.filter((_, item) => item !== index))} aria-label={`Bỏ buổi ${index + 1}`} className="grid size-10 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500 disabled:invisible">
                    <CloseIcon width={16} height={16} />
                  </button>
                </div>

                {workout.exercises.map((exercise, exerciseIndex) => {
                  const change = (value: Partial<typeof exercise>) =>
                    updateWorkout(index, { exercises: workout.exercises.map((item, position) => (position === exerciseIndex ? { ...item, ...value } : item)) })
                  const label = `Buổi ${index + 1}, bài ${exerciseIndex + 1}`

                  return (
                    <div key={exerciseIndex} className="grid grid-cols-[1fr_2.75rem_auto_4rem_2rem] items-center gap-1.5 text-sm">
                      <input type="text" value={exercise.name} onChange={(event) => change({ name: event.target.value })} placeholder="Tên bài tập" aria-label={`${label}, tên`} maxLength={60} className={inputClass} />
                      <input type="text" inputMode="numeric" value={exercise.sets} onChange={(event) => change({ sets: event.target.value })} aria-label={`${label}, số hiệp`} title="Số hiệp" maxLength={2} className={`px-1 text-center ${inputClass}`} />
                      ×
                      <input type="text" value={exercise.reps} onChange={(event) => change({ reps: event.target.value })} placeholder="8-12" aria-label={`${label}, số lần`} title="Số lần mỗi hiệp" maxLength={20} className={`px-1 text-center ${inputClass}`} />

                      <button type="button" onClick={() => updateWorkout(index, { exercises: workout.exercises.filter((_, position) => position !== exerciseIndex) })} aria-label={`Bỏ ${label.toLowerCase()}`} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-red-500/15 hover:text-red-500">
                        <CloseIcon width={14} height={14} />
                      </button>
                    </div>
                  )
                })}

                <button type="button" onClick={() => updateWorkout(index, { exercises: [...workout.exercises, { name: '', sets: '3', reps: '8-12' }] })} className="flex h-9 items-center gap-1 self-start rounded-lg px-2 text-sm font-medium text-sky-600 hover:underline dark:text-sky-400">
                  <PlusIcon width={16} height={16} />
                  Thêm bài tập
                </button>
              </section>
            ))}

            <button
              type="button"
              disabled={workouts.length >= 14}
              onClick={() => setWorkouts((current) => [...current, { id: null, name: `Buổi ${String.fromCharCode(65 + current.length)}`, exercises: [{ name: '', sets: '3', reps: '8-12' }] }])}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-dashed border-slate-400 font-medium text-slate-500 hover:border-gold hover:text-gold-dark dark:border-night-700 dark:text-slate-400 dark:hover:text-gold"
            >
              <PlusIcon />
              Thêm buổi
            </button>
          </div>


          <div className="flex flex-wrap items-center gap-3">
            <ChipGroup
              ariaLabel="Nhắc"
              options={[{ value: 'on', label: 'Nhắc ngày tập lúc' }, { value: 'off', label: 'Không nhắc' }]}
              isSelected={(value) => (value === 'on') === (reminderMinutes !== null)}
              onToggle={(value) => setReminderMinutes(value === 'on' ? (reminderMinutes ?? 17 * 60) : null)}
            />

            {reminderMinutes !== null && (
              <input type="time" value={minutesToTime(reminderMinutes)} onChange={(event) => setReminderMinutes(timeToMinutes(event.target.value) ?? reminderMinutes)} aria-label="Giờ nhắc tập" className={inputClass} />
            )}
          </div>

          {errorMessage && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}
        </div>


        <div className="border-t border-slate-200 px-4 py-3 dark:border-night-800">
          <button type="submit" disabled={isSaving} className="h-12 w-full rounded-xl bg-gold font-semibold text-night-950 hover:bg-gold-dark disabled:opacity-50">
            {isSaving ? 'Đang lưu...' : 'Lưu lịch tập'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
