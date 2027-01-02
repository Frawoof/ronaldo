import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppFooter } from '../components/AppFooter'
import { AppHeader } from '../components/AppHeader'
import { DeadlineDetailDialog, type DetailAction } from '../components/DeadlineDetailDialog'
import { DeadlineFormDialog } from '../components/DeadlineFormDialog'
import type { CardEffect } from '../components/DeadlineCard'
import { DeadlineList } from '../components/DeadlineList'
import { DraggableAddButton } from '../components/DraggableAddButton'
import { ErrorBanner } from '../components/ErrorBanner'
import { FloatingLogo } from '../components/FloatingLogo'
import { FloatingMedia } from '../components/FloatingMedia'
import { FloatingNav } from '../components/FloatingNav'
import { FormTabs } from '../components/habits/FormTabs'
import { HabitsView } from '../components/habits/HabitsView'
import { NotesView } from '../components/notes/NotesView'
import { TrashedNoteList } from '../components/notes/TrashedNoteList'
import { WorkoutView } from '../components/workouts/WorkoutView'
import { OfflineBanner } from '../components/OfflineBanner'
import { QuickAddBar } from '../components/QuickAddBar'
import { SettingsDialog } from '../components/SettingsDialog'
import { ShareDialog } from '../components/ShareDialog'
import { SiuuuCelebration } from '../components/SiuuuCelebration'
import { SortSelect } from '../components/SortSelect'
import { StatsView } from '../components/StatsView'
import { TagFilterBar } from '../components/TagFilterBar'
import { TagPanel } from '../components/TagPanel'
import { UndoToast } from '../components/UndoToast'
import { useCustomMedia } from '../hooks/useCustomMedia'
import { useDeadlines } from '../hooks/useDeadlines'
import { useDrafts } from '../hooks/useDrafts'
import { useElementHeight } from '../hooks/useElementHeight'
import { useHabits } from '../hooks/useHabits'
import { useNotes } from '../hooks/useNotes'
import { useNow } from '../hooks/useNow'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { usePushNotifications } from '../hooks/usePushNotifications'
import { usePushReceivedListener } from '../hooks/usePushReceivedListener'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useSettings } from '../hooks/useSettings'
import { useSharedDeadlines } from '../hooks/useSharedDeadlines'
import { useTags } from '../hooks/useTags'
import { useWorkouts } from '../hooks/useWorkouts'
import type { Theme } from '../hooks/useTheme'
import type { Deadline, DeadlineView, SaveDeadlineInput, SortMode } from '../types/deadline'
import type { SubjectNote } from '../types/note'
import type { CurrentUser } from '../types/user'
import { celebrateNewItem } from '../utils/confetti'
import { confirmDeleteTag } from '../utils/confirmDeleteTag'
import { countPerTag, countPerView, filterDeadlines } from '../utils/deadlineFilters'
import { sortOptions } from '../utils/deadlineOptions'
import type { GradeDraft } from '../utils/gradeDraft'
import { habitStatus, isDayHabit, localDateText, toDayNumber } from '../utils/habits'
import { meterTaskStatus } from '../utils/meters'
import { noteHeading, pinnedNotesOf } from '../utils/noteFilters'
import { readSavedNoteSort } from '../utils/noteOptions'
import { buildDraftFromShare, clearPendingShare, readPendingShare } from '../utils/shareTarget'
import { playSiuuu, setCustomSoundUrl } from '../utils/siuuuSound'
import { viewLabels } from '../utils/viewLabels'
import { planDays } from '../utils/workouts'


interface DeadlinesPageProps {
  user: CurrentUser
  theme: Theme
  onToggleTheme: () => void
  onSignOut: (everywhere: boolean) => void
  onUnauthorized: () => void
}


const sortStorageKey = 'ronaldo.sortMode'

const sortModes: SortMode[] = ['due', 'priority', 'newest', 'title']


function readSavedSortMode(): SortMode {
  const saved = localStorage.getItem(sortStorageKey) as SortMode | null

  return saved && sortModes.includes(saved) ? saved : 'due'
}


/** Trạng thái hộp thoại: đóng, thêm mới, hoặc sửa một deadline. */
type FormState =
  | { mode: 'closed' }
  | { mode: 'create'; draft?: SaveDeadlineInput }
  | { mode: 'edit'; deadline: Deadline }


export function DeadlinesPage({ user, theme, onToggleTheme, onSignOut, onUnauthorized }: DeadlinesPageProps) {
  const now = useNow()
  const isOnline = useOnlineStatus()

  const deadlines = useDeadlines(onUnauthorized)
  const tagStore = useTags()
  const noteStore = useNotes(onUnauthorized)
  const habitStore = useHabits(onUnauthorized)
  const workoutStore = useWorkouts(onUnauthorized)
  const gradeDrafts = useDrafts<GradeDraft>()
  const push = usePushNotifications()
  const settingsStore = useSettings()
  const shared = useSharedDeadlines()

  // Mở app thì vào "Tất cả"
  const [currentView, setCurrentView] = useState<DeadlineView>('all')
  const [sortMode, setSortMode] = useState<SortMode>(readSavedSortMode)
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' })
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [lastTrashed, setLastTrashed] = useState<Deadline | null>(null)
  const [lastDeletedNote, setLastDeletedNote] = useState<SubjectNote | null>(null)

  // Môn đang mở trong mục Ghi chú; giữ ở đây để sang tab khác rồi quay lại vẫn đúng chỗ
  const [openSubjectId, setOpenSubjectId] = useState<string | null>(null)

  // Tăng lên để dựng lại mục Ghi chú, xóa chữ đang tìm dở
  const [notesViewKey, setNotesViewKey] = useState(0)
  const [celebrationId, setCelebrationId] = useState<number | null>(null)

  // Hiệu ứng đang chạy trên từng thẻ (theo id deadline)
  const [cardEffects, setCardEffects] = useState<Map<string, CardEffect>>(() => new Map())
  const [sharingDeadline, setSharingDeadline] = useState<Deadline | null>(null)
  const [detailDeadlineId, setDetailDeadlineId] = useState<string | null>(null)


  // Tiếng SIUUU riêng chọn trong Cài đặt
  const customSound = useCustomMedia('siuuuSound')

  useEffect(() => {
    setCustomSoundUrl(customSound.url)
  }, [customSound.url])


  // ---------- Đồng bộ với thiết bị khác ----------

  useRealtimeSync({
    onDeadlinesChanged: () => {
      void deadlines.reloadActive()

      if (currentView === 'trash') {
        void deadlines.loadTrash()
      }
    },
    onTagsChanged: () => void tagStore.reloadTags(),
    onNotesChanged: () => {
      void noteStore.reloadNotes()

      if (currentView === 'trash') {
        void noteStore.loadTrash()
      }
    },
    onHabitsChanged: () => void habitStore.reloadHabits(),
    onWorkoutsChanged: () => void workoutStore.reloadWorkouts(),
    onSharedChanged: () => void shared.reloadShared(),
  })


  // Có thông báo tới trong lúc đang mở app → SIUUU + tải lại cho chắc
  usePushReceivedListener(() => {
    if (document.visibilityState === 'visible') {
      playSiuuu()
    }

    void deadlines.reloadActive()
  })


  // ---------- Dữ liệu hiển thị ----------

  const isTrashView = currentView === 'trash'
  const isStatsView = currentView === 'stats'
  const isNotesView = currentView === 'notes'
  const isHabitsView = currentView === 'habits'

  // Thống kê, Ghi chú và Phong độ có giao diện riêng, các mục còn lại là danh sách deadline
  const isDeadlineListView = !isStatsView && !isNotesView && !isHabitsView

  // Tag đang lọc bị xóa (ở thiết bị khác) thì bỏ lọc
  const activeTagId = tagStore.findTag(selectedTagId) ? selectedTagId : null

  // Deadline người khác chia sẻ hiện chung với deadline của mình (trừ thùng rác)
  const ownAndSharedDeadlines = useMemo(
    () => [...deadlines.activeDeadlines, ...shared.sharedDeadlines.map((item) => item.deadline)],
    [deadlines.activeDeadlines, shared.sharedDeadlines],
  )

  const visibleDeadlines = useMemo(
    () =>
      filterDeadlines(
        isTrashView ? deadlines.trashedDeadlines : ownAndSharedDeadlines,
        currentView,
        now,
        activeTagId,
        sortMode,
      ),
    [isTrashView, deadlines.trashedDeadlines, ownAndSharedDeadlines, currentView, now, activeTagId, sortMode],
  )

  // Note trong thùng rác cũng lọc theo tag đang chọn, giống deadline
  const visibleTrashedNotes = isTrashView
    ? noteStore.trashedNotes.filter((note) => activeTagId === null || note.tagId === activeTagId)
    : []

  // Số việc của từng môn trong mục đang xem (thùng rác thì đếm mọi thứ đã xóa, kể cả note)
  const tagCounts = countPerTag(
    isTrashView
      ? [...deadlines.trashedDeadlines, ...noteStore.trashedNotes].map(({ tagId }) => ({ tagId }))
      : filterDeadlines(ownAndSharedDeadlines, currentView, now),
  )

  const { elementRef: tagPanelRef, height: tagPanelHeight } = useElementHeight()

  // Thùng rác chỉ có note thì bỏ qua danh sách deadline, khỏi hiện chữ "Thùng rác trống"
  const showsDeadlineList = isDeadlineListView && (visibleDeadlines.length > 0 || visibleTrashedNotes.length === 0)

  const trashedCount = deadlines.trashedDeadlines.length + noteStore.trashedNotes.length

  const today = localDateText(now)

  // Phong độ: số việc hôm nay phải làm mà chưa tick, cộng việc theo số đã tới mốc
  const pendingDayCount = habitStore.habits
    .filter(isDayHabit)
    .map((habit) => habitStatus(habit, today))
    .filter((status) => status.isForToday && !status.isDoneToday).length

  const dueMeterCount = habitStore.habits.filter((habit) => {
    const meter = habitStore.meters.find((item) => item.id === habit.meterId)

    return meter && meterTaskStatus(habit, meter, today).state !== 'ok'
  }).length

  const hasPendingWorkout = planDays(workoutStore.data, today, toDayNumber(today), 1)[0].kind === 'train'

  /** Xong hết việc hôm nay, hoặc xong buổi tập */
  const celebrate = () => {
    playSiuuu()
    setCelebrationId(Date.now())
  }

  // Số nhỏ trên từng mục menu
  const navCounts = {
    ...countPerView(ownAndSharedDeadlines, trashedCount, now),
    notes: noteStore.notes.length,
    habits: pendingDayCount + dueMeterCount + (hasPendingWorkout ? 1 : 0),
  }


  const changeSortMode = (mode: SortMode) => {
    setSortMode(mode)
    localStorage.setItem(sortStorageKey, mode)
  }


  // ---------- Nội dung chia sẻ từ app khác ----------

  // Mở app từ bảng Chia sẻ → mở form với nội dung đã điền sẵn, đúng một lần
  const { tags } = tagStore

  useEffect(() => {
    const pendingShare = readPendingShare()

    if (pendingShare) {
      clearPendingShare()
      setFormState({ mode: 'create', draft: buildDraftFromShare(pendingShare, new Date(), tags) })
    }
  }, [tags])


  // ---------- Đổi tab ----------

  const { loadTrash } = deadlines
  const { loadTrash: loadTrashedNotes } = noteStore

  // Tải thùng rác ngay từ đầu để có số đếm trên menu; vào tab Thùng rác thì tải lại
  useEffect(() => {
    void loadTrash()
    void loadTrashedNotes()
  }, [isTrashView, loadTrash, loadTrashedNotes])


  // Phím tắt trên máy tính: bấm N để thêm deadline
  useEffect(() => {
    const openFormOnShortcut = (event: KeyboardEvent) => {
      const isTyping =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement

      const isAnyDialogOpen =
        formState.mode !== 'closed' || isSettingsOpen || detailDeadlineId !== null || sharingDeadline !== null

      if (event.key.toLowerCase() === 'n' && !isTyping && !isAnyDialogOpen) {
        event.preventDefault()
        setFormState({ mode: 'create' })
      }
    }

    window.addEventListener('keydown', openFormOnShortcut)

    return () => window.removeEventListener('keydown', openFormOnShortcut)
  }, [formState.mode, isSettingsOpen, detailDeadlineId, sharingDeadline])


  // ---------- Xử lý thao tác ----------

  /**
   * Đánh dấu xong thì ăn mừng NGAY trong lúc bấm (trình duyệt chỉ cho phát tiếng
   * trong lúc người dùng đang thao tác), rồi mới gọi API.
   */
  /** Gắn hiệu ứng cho một thẻ trong một khoảng thời gian rồi tự gỡ. */
  const showCardEffect = (deadlineId: string, effect: CardEffect, durationMs: number) => {
    setCardEffects((current) => new Map(current).set(deadlineId, effect))

    window.setTimeout(() => {
      setCardEffects((current) => {
        if (current.get(deadlineId) !== effect) {
          return current
        }

        const next = new Map(current)
        next.delete(deadlineId)

        return next
      })
    }, durationMs)
  }


  /** Chạy hiệu ứng trượt đi trước, rồi mới gọi API xóa. */
  const runAfterLeaveAnimation = async (deadlineId: string, action: () => Promise<unknown>) => {
    showCardEffect(deadlineId, 'leaving', 2000)

    await new Promise((resolve) => window.setTimeout(resolve, 260))
    await action()

    setCardEffects((current) => {
      const next = new Map(current)
      next.delete(deadlineId)

      return next
    })
  }


  const handleToggleDone = async (deadline: Deadline) => {
    const isCompleting = !deadline.completedAt

    if (isCompleting) {
      playSiuuu()
      setCelebrationId(Date.now())
      showCardEffect(deadline.id, 'done', 600)
    }

    await deadlines.toggleDone(deadline)
  }


  /** Thêm deadline mới: thẻ mới nảy vào, sáng lên, kèm chùm pháo giấy nhỏ. */
  const createWithEffect = async (input: SaveDeadlineInput) => {
    const created = await deadlines.createDeadline(input)

    if (created) {
      showCardEffect(created.id, 'new', 2400)
      celebrateNewItem()
    }

    return created
  }


  const finishCelebration = useCallback(() => setCelebrationId(null), [])


  const handleSubmitForm = async (input: SaveDeadlineInput): Promise<boolean> => {
    const savedDeadline =
      formState.mode === 'edit'
        ? await deadlines.updateDeadline(formState.deadline.id, input)
        : await createWithEffect(input)

    return savedDeadline !== undefined
  }


  const handleMoveToTrash = async (deadline: Deadline) => {
    await runAfterLeaveAnimation(deadline.id, async () => {
      const trashed = await deadlines.moveToTrash(deadline.id)

      if (trashed) {
        setLastDeletedNote(null)
        setLastTrashed(trashed)
      }
    })
  }


  const deleteTagAndReload = async (tagId: string) => {
    await tagStore.deleteTag(tagId)

    if (selectedTagId === tagId) {
      setSelectedTagId(null)
    }

    // Deadline và note đang gắn tag này đã bị bỏ tag ở server → tải lại
    await Promise.all([deadlines.reloadActive(), noteStore.reloadNotes()])
  }


  /** Xóa tag ngay trên hàng lọc tag (có hỏi lại trước). */
  const handleDeleteTag = async (tagId: string) => {
    const tag = tagStore.findTag(tagId)

    if (!tag || !confirmDeleteTag(tag)) {
      return
    }

    try {
      await deleteTagAndReload(tagId)
    } catch (error) {
      window.alert(`Không xóa được tag: ${(error as Error).message}`)
    }
  }


  const handleUndoTrash = async () => {
    if (lastTrashed) {
      await deadlines.restore(lastTrashed.id)
      setLastTrashed(null)
    }
  }


  const handleUndoDeleteNote = async () => {
    if (lastDeletedNote) {
      await noteStore.restoreNote(lastDeletedNote.id)
      setLastDeletedNote(null)
    }
  }


  const handleDeletePermanently = async (deadline: Deadline) => {
    const isConfirmed = window.confirm(`Xóa vĩnh viễn "${deadline.title}"? Không thể khôi phục.`)

    if (isConfirmed) {
      await runAfterLeaveAnimation(deadline.id, () => deadlines.deletePermanently(deadline.id))
    }
  }


  const handleDeleteNotePermanently = async (note: SubjectNote): Promise<boolean> => {
    const isConfirmed = window.confirm(`Xóa vĩnh viễn note "${noteHeading(note)}"? Không thể khôi phục.`)

    return isConfirmed && (await noteStore.deletePermanently(note.id))
  }


  const dismissToast = useCallback(() => setLastTrashed(null), [])

  const dismissNoteToast = useCallback(() => setLastDeletedNote(null), [])


  // ---------- Hộp thoại chi tiết ----------

  // Luôn lấy bản mới nhất trong danh sách, để tích checklist / đánh dấu xong thì hộp thoại cập nhật theo
  const detailDeadline =
    detailDeadlineId === null
      ? null
      : ([...ownAndSharedDeadlines, ...deadlines.trashedDeadlines].find((item) => item.id === detailDeadlineId) ?? null)

  const detailSharedBy = detailDeadline ? (shared.ownerNameById.get(detailDeadline.id) ?? null) : null
  const isDetailInTrash = detailDeadline?.deletedAt != null

  const detailTag = detailDeadline ? tagStore.findTag(detailDeadline.tagId) : null

  const closeDetail = () => setDetailDeadlineId(null)


  /** Từ chi tiết deadline → sang mục Ghi chú, mở đúng môn đó. */
  const openSubjectNotes = (tagId: string) => {
    closeDetail()
    setNotesViewKey((current) => current + 1)
    setOpenSubjectId(tagId)
    setCurrentView('notes')
    window.scrollTo({ top: 0 })
  }

  /** Đóng hộp thoại chi tiết rồi mới làm việc khác (mở form sửa, chia sẻ...) */
  const closeDetailThen = (action: () => void) => () => {
    closeDetail()
    action()
  }


  /** Nút ở chân hộp thoại chi tiết: tùy deadline là của mình, được chia sẻ hay đang trong thùng rác */
  const buildDetailActions = (deadline: Deadline): DetailAction[] => {
    if (detailSharedBy) {
      return [{ label: 'Bỏ theo dõi', variant: 'danger', onClick: closeDetailThen(() => handleLeaveShared(deadline)) }]
    }

    if (isDetailInTrash) {
      return [
        { label: 'Xóa vĩnh viễn', variant: 'danger', onClick: closeDetailThen(() => void handleDeletePermanently(deadline)) },
        { label: 'Khôi phục', variant: 'primary', onClick: closeDetailThen(() => void deadlines.restore(deadline.id)) },
      ]
    }

    return [
      { label: 'Xóa', variant: 'danger', onClick: closeDetailThen(() => void handleMoveToTrash(deadline)) },
      { label: 'Chia sẻ', onClick: closeDetailThen(() => setSharingDeadline(deadline)) },
      { label: 'Sửa', onClick: closeDetailThen(() => setFormState({ mode: 'edit', deadline })) },
      {
        label: deadline.completedAt ? 'Đánh dấu chưa xong' : 'Đã xong ✓',
        variant: 'primary',
        onClick: () => void handleToggleDone(deadline),
      },
    ]
  }


  const handleLeaveShared = (deadline: Deadline) => {
    if (window.confirm(`Bỏ theo dõi "${deadline.title}"? Người chia sẻ có thể thêm bạn lại sau.`)) {
      void shared.leave(deadline.id)
    }
  }


  // ---------- Giao diện ----------

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Điện thoại: logo nổi ở góc. Máy tính: logo nằm trong thanh trên cùng */}
      <FloatingLogo variant="floating" onClick={() => setCurrentView('all')} />

      <FloatingNav currentView={currentView} onChangeView={setCurrentView} counts={navCounts} />


      {/* Thanh trên cùng trải hết chiều ngang; menu dọc ở bên trái; cột nội dung nằm giữa màn hình */}
      <AppHeader
        title={viewLabels[currentView]}
        user={user}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenTrash={() => setCurrentView('trash')}
        trashedCount={trashedCount}
        onSignOut={onSignOut}
        logo={<FloatingLogo variant="inline" onClick={() => setCurrentView('all')} />}
      />

      {/* Màn hình hẹp không đủ chỗ căn giữa thì cột nội dung nhích sang phải, không đè lên menu dọc.
          Đổi kích thước cột thì sửa cả utils/layout.ts (video góc màn hình dựa vào đó để tránh cột) */}
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col lg:ml-[max(10rem,calc(50%_-_24rem))]">
        <main className="flex-1 px-4 pb-16 pt-2 lg:px-6 lg:pb-10">
          {!isOnline && <OfflineBanner />}

          {deadlines.errorMessage && (
            <ErrorBanner message={deadlines.errorMessage} onDismiss={deadlines.clearError} />
          )}

          {noteStore.errorMessage && (
            <ErrorBanner message={noteStore.errorMessage} onDismiss={noteStore.clearError} />
          )}

          {habitStore.errorMessage && (
            <ErrorBanner message={habitStore.errorMessage} onDismiss={habitStore.clearError} />
          )}

          {isHabitsView && (
            <FormTabs
              hasPendingWorkout={hasPendingWorkout}
              habits={<HabitsView store={habitStore} today={today} onAllDone={celebrate} />}
              workouts={<WorkoutView store={workoutStore} today={today} onWorkoutDone={celebrate} />}
            />
          )}

          {isStatsView && <StatsView deadlines={deadlines.activeDeadlines} now={now} />}

          {isNotesView && (
            <NotesView
              key={notesViewKey}
              store={noteStore}
              tags={tagStore.tags}
              onCreateTag={tagStore.createTag}
              onUpdateTag={tagStore.updateTag}
              onDeleteTag={handleDeleteTag}
              gradeDrafts={gradeDrafts}
              onSaveGrades={tagStore.saveGrades}
              deadlines={deadlines.activeDeadlines}
              now={now}
              openSubjectId={openSubjectId}
              onOpenSubject={setOpenSubjectId}
              onOpenDeadline={(deadline) => setDetailDeadlineId(deadline.id)}
              onNoteDeleted={(note) => {
                setLastTrashed(null)
                setLastDeletedNote(note)
              }}
            />
          )}

          {!isTrashView && isDeadlineListView && (
            <QuickAddBar
              tags={tagStore.tags}
              now={now}
              onCreate={async (input) => (await createWithEffect(input)) !== undefined}
              onOpenFullForm={(draft) => setFormState({ mode: 'create', draft })}
            />
          )}

          {isDeadlineListView && (
            <TagFilterBar
              tags={tagStore.tags}
              selectedTagId={activeTagId}
              onSelect={setSelectedTagId}
              onDelete={handleDeleteTag}
            >
              {!isTrashView && <SortSelect options={sortOptions} value={sortMode} onChange={changeSortMode} />}
            </TagFilterBar>
          )}

          {visibleTrashedNotes.length > 0 && visibleDeadlines.length > 0 && <TrashHeading>Deadline đã xóa</TrashHeading>}

          {!showsDeadlineList ? null : deadlines.isLoading ? (
            <p className="py-16 text-center text-slate-500">Đang tải...</p>
          ) : (
            <DeadlineList
              key={currentView}
              deadlines={visibleDeadlines}
              view={currentView}
              now={now}
              findTag={tagStore.findTag}
              findSharedBy={(deadlineId) => shared.ownerNameById.get(deadlineId) ?? null}
              findEffect={(deadlineId) => cardEffects.get(deadlineId) ?? null}
              onOpen={(deadline) => setDetailDeadlineId(deadline.id)}
              onLeaveShared={handleLeaveShared}
              onToggleDone={handleToggleDone}
              onToggleChecklistItem={deadlines.toggleChecklistItem}
              onEdit={(deadline) => setFormState({ mode: 'edit', deadline })}
              onMoveToTrash={handleMoveToTrash}
              onRestore={(deadline) => deadlines.restore(deadline.id)}
              onDeletePermanently={handleDeletePermanently}
            />
          )}

          {visibleTrashedNotes.length > 0 && (
            <section className={visibleDeadlines.length > 0 ? 'mt-8' : ''}>
              <TrashHeading>Note đã xóa</TrashHeading>

              <TrashedNoteList
                notes={visibleTrashedNotes}
                now={now}
                findTag={tagStore.findTag}
                onRestore={(note) => noteStore.restoreNote(note.id)}
                onDeletePermanently={handleDeleteNotePermanently}
              />
            </section>
          )}
        </main>

        <AppFooter hasBottomNav />
      </div>


      {!isTrashView && isDeadlineListView && <DraggableAddButton onClick={() => setFormState({ mode: 'create' })} />}

      {isDeadlineListView && tagStore.tags.length > 0 && (
        <TagPanel
          ref={tagPanelRef}
          tags={tagStore.tags}
          selectedTagId={activeTagId}
          counts={tagCounts}
          onSelect={setSelectedTagId}
          onDelete={handleDeleteTag}
        />
      )}

      <FloatingMedia tagPanelHeight={tagPanelHeight} />


      {detailDeadline && (
        <DeadlineDetailDialog
          deadline={detailDeadline}
          tag={detailTag}
          now={now}
          pinnedNotes={pinnedNotesOf(detailTag, noteStore.notes, readSavedNoteSort())}
          onOpenSubjectNotes={(tag) => openSubjectNotes(tag.id)}
          sharedBy={detailSharedBy}
          isReadOnly={detailSharedBy !== null || isDetailInTrash}
          actions={buildDetailActions(detailDeadline)}
          onToggleChecklistItem={(itemId) => void deadlines.toggleChecklistItem(detailDeadline, itemId)}
          onClose={closeDetail}
        />
      )}

      {formState.mode !== 'closed' && (
        <DeadlineFormDialog
          editingDeadline={formState.mode === 'edit' ? formState.deadline : null}
          draft={formState.mode === 'create' ? formState.draft : null}
          tags={tagStore.tags}
          onCreateTag={tagStore.createTag}
          onSubmit={handleSubmitForm}
          onClose={() => setFormState({ mode: 'closed' })}
          onShare={(deadline) => {
            setFormState({ mode: 'closed' })
            setSharingDeadline(deadline)
          }}
        />
      )}

      {sharingDeadline && <ShareDialog deadline={sharingDeadline} onClose={() => setSharingDeadline(null)} />}

      {isSettingsOpen && (
        <SettingsDialog
          onClose={() => setIsSettingsOpen(false)}
          notificationProps={{
            pushStatus: push.status,
            isBusy: push.isBusy,
            errorMessage: push.errorMessage ?? settingsStore.errorMessage,
            onEnable: () => void push.enable(),
            onDisable: () => void push.disable(),
            onSendTest: () => void push.sendTest(),
            onSendTestDigest: () => void push.sendTest('digest'),
            settings: settingsStore.settings,
            onUpdateSettings: (changes) => settingsStore.updateSettings(changes),
          }}
          tagManagerProps={{
            tags: tagStore.tags,
            onUpdateTag: tagStore.updateTag,
            onDeleteTag: deleteTagAndReload,
          }}
        />
      )}

      {celebrationId !== null && (
        <SiuuuCelebration celebrationId={celebrationId} onFinished={finishCelebration} />
      )}

      {lastTrashed && (
        <UndoToast
          message={`Đã chuyển "${lastTrashed.title}" vào thùng rác`}
          onUndo={handleUndoTrash}
          onDismiss={dismissToast}
        />
      )}

      {lastDeletedNote && (
        <UndoToast
          message={`Đã chuyển note "${noteHeading(lastDeletedNote)}" vào thùng rác`}
          onUndo={() => void handleUndoDeleteNote()}
          onDismiss={dismissNoteToast}
        />
      )}
    </div>
  )
}


/** Tiêu đề từng phần trong Thùng rác */
function TrashHeading({ children }: { children: string }) {
  return <h2 className="mb-2 text-sm font-semibold text-slate-500 dark:text-slate-400">{children}</h2>
}
