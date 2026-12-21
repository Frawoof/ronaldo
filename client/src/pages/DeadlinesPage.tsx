import { useCallback, useEffect, useMemo, useState } from 'react'
import { AddDeadlineButton } from '../components/AddDeadlineButton'
import { AppHeader } from '../components/AppHeader'
import { DeadlineFormDialog } from '../components/DeadlineFormDialog'
import { DeadlineList } from '../components/DeadlineList'
import { ErrorBanner } from '../components/ErrorBanner'
import { OfflineBanner } from '../components/OfflineBanner'
import { QuickAddBar } from '../components/QuickAddBar'
import { RonaldoVideo } from '../components/RonaldoVideo'
import { SettingsDialog } from '../components/SettingsDialog'
import { ShareDialog } from '../components/ShareDialog'
import { SiuuuCelebration } from '../components/SiuuuCelebration'
import { StatsView } from '../components/StatsView'
import { TagFilterBar } from '../components/TagFilterBar'
import { UndoToast } from '../components/UndoToast'
import { ViewTabs } from '../components/ViewTabs'
import { useDeadlines } from '../hooks/useDeadlines'
import { useNow } from '../hooks/useNow'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { usePushNotifications } from '../hooks/usePushNotifications'
import { usePushReceivedListener } from '../hooks/usePushReceivedListener'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useSettings } from '../hooks/useSettings'
import { useSharedDeadlines } from '../hooks/useSharedDeadlines'
import { useTags } from '../hooks/useTags'
import type { Theme } from '../hooks/useTheme'
import type { Deadline, DeadlineView, SaveDeadlineInput } from '../types/deadline'
import type { CurrentUser } from '../types/user'
import { countDueToday, filterDeadlines } from '../utils/deadlineFilters'
import { buildDraftFromShare, clearPendingShare, readPendingShare } from '../utils/shareTarget'
import { playSiuuu } from '../utils/siuuuSound'
import { viewLabels } from '../utils/viewLabels'


interface DeadlinesPageProps {
  user: CurrentUser
  theme: Theme
  onToggleTheme: () => void
  onSignOut: (everywhere: boolean) => void
  onUnauthorized: () => void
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
  const push = usePushNotifications()
  const settingsStore = useSettings()
  const shared = useSharedDeadlines()

  const [currentView, setCurrentView] = useState<DeadlineView>('today')
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' })
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [lastTrashed, setLastTrashed] = useState<Deadline | null>(null)
  const [celebrationId, setCelebrationId] = useState<number | null>(null)
  const [sharingDeadline, setSharingDeadline] = useState<Deadline | null>(null)


  // ---------- Đồng bộ với thiết bị khác ----------

  useRealtimeSync({
    onDeadlinesChanged: () => {
      void deadlines.reloadActive()

      if (currentView === 'trash') {
        void deadlines.loadTrash()
      }
    },
    onTagsChanged: () => void tagStore.reloadTags(),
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
      ),
    [isTrashView, deadlines.trashedDeadlines, ownAndSharedDeadlines, currentView, now, activeTagId],
  )

  const todayCount = countDueToday(ownAndSharedDeadlines, now)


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

  useEffect(() => {
    if (isTrashView) {
      void loadTrash()
    }
  }, [isTrashView, loadTrash])


  // Phím tắt trên máy tính: bấm N để thêm deadline
  useEffect(() => {
    const openFormOnShortcut = (event: KeyboardEvent) => {
      const isTyping =
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement

      const isAnyDialogOpen = formState.mode !== 'closed' || isSettingsOpen

      if (event.key.toLowerCase() === 'n' && !isTyping && !isAnyDialogOpen) {
        event.preventDefault()
        setFormState({ mode: 'create' })
      }
    }

    window.addEventListener('keydown', openFormOnShortcut)

    return () => window.removeEventListener('keydown', openFormOnShortcut)
  }, [formState.mode, isSettingsOpen])


  // ---------- Xử lý thao tác ----------

  /**
   * Đánh dấu xong thì ăn mừng NGAY trong lúc bấm (trình duyệt chỉ cho phát tiếng
   * trong lúc người dùng đang thao tác), rồi mới gọi API.
   */
  const handleToggleDone = async (deadline: Deadline) => {
    const isCompleting = !deadline.completedAt

    if (isCompleting) {
      playSiuuu()
      setCelebrationId(Date.now())
    }

    await deadlines.toggleDone(deadline)
  }


  const finishCelebration = useCallback(() => setCelebrationId(null), [])


  const handleSubmitForm = async (input: SaveDeadlineInput): Promise<boolean> => {
    const savedDeadline =
      formState.mode === 'edit'
        ? await deadlines.updateDeadline(formState.deadline.id, input)
        : await deadlines.createDeadline(input)

    return savedDeadline !== undefined
  }


  const handleMoveToTrash = async (deadline: Deadline) => {
    const trashed = await deadlines.moveToTrash(deadline.id)

    if (trashed) {
      setLastTrashed(trashed)
    }
  }


  const handleUndoTrash = async () => {
    if (lastTrashed) {
      await deadlines.restore(lastTrashed.id)
      setLastTrashed(null)
    }
  }


  const handleDeletePermanently = async (deadline: Deadline) => {
    const isConfirmed = window.confirm(`Xóa vĩnh viễn "${deadline.title}"? Không thể khôi phục.`)

    if (isConfirmed) {
      await deadlines.deletePermanently(deadline.id)
    }
  }


  const dismissToast = useCallback(() => setLastTrashed(null), [])


  // ---------- Giao diện ----------

  return (
    <div className="min-h-dvh lg:flex">
      {/* Cột trái trên máy tính */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 p-4 lg:block dark:border-night-800">
        <div className="mb-6 flex items-center gap-3 px-2">
          <img src="/favicon.svg" alt="" className="size-9" />
          <span className="text-lg font-bold">Ronaldo</span>
        </div>

        <ViewTabs layout="side" currentView={currentView} onChangeView={setCurrentView} todayCount={todayCount} />
      </aside>


      <div className="min-w-0 flex-1">
        <AppHeader
          title={viewLabels[currentView]}
          user={user}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onSignOut={onSignOut}
        />

        <main className="mx-auto max-w-3xl px-4 pb-40 pt-4 lg:px-8 lg:pb-16">
          {!isOnline && <OfflineBanner />}

          {deadlines.errorMessage && (
            <ErrorBanner message={deadlines.errorMessage} onDismiss={deadlines.clearError} />
          )}

          {isStatsView && <StatsView deadlines={deadlines.activeDeadlines} now={now} />}

          {!isTrashView && !isStatsView && (
            <QuickAddBar
              tags={tagStore.tags}
              now={now}
              onCreate={async (input) => (await deadlines.createDeadline(input)) !== undefined}
              onOpenFullForm={(draft) => setFormState({ mode: 'create', draft })}
            />
          )}

          {!isStatsView && (
            <TagFilterBar tags={tagStore.tags} selectedTagId={activeTagId} onSelect={setSelectedTagId} />
          )}

          {isStatsView ? null : deadlines.isLoading ? (
            <p className="py-16 text-center text-slate-500">Đang tải...</p>
          ) : (
            <DeadlineList
              deadlines={visibleDeadlines}
              view={currentView}
              now={now}
              findTag={tagStore.findTag}
              findSharedBy={(deadlineId) => shared.ownerNameById.get(deadlineId) ?? null}
              onLeaveShared={(deadline) => {
                if (window.confirm(`Bỏ theo dõi "${deadline.title}"? Người chia sẻ có thể thêm bạn lại sau.`)) {
                  void shared.leave(deadline.id)
                }
              }}
              onToggleDone={handleToggleDone}
              onToggleChecklistItem={deadlines.toggleChecklistItem}
              onEdit={(deadline) => setFormState({ mode: 'edit', deadline })}
              onMoveToTrash={handleMoveToTrash}
              onRestore={(deadline) => deadlines.restore(deadline.id)}
              onDeletePermanently={handleDeletePermanently}
            />
          )}
        </main>
      </div>


      {/* Thanh dưới đáy trên điện thoại */}
      <ViewTabs layout="bottom" currentView={currentView} onChangeView={setCurrentView} todayCount={todayCount} />

      {!isTrashView && !isStatsView && <AddDeadlineButton onClick={() => setFormState({ mode: 'create' })} />}

      <RonaldoVideo />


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
            settings: settingsStore.settings,
            onUpdateSettings: (changes) => void settingsStore.updateSettings(changes),
          }}
          tagManagerProps={{
            tags: tagStore.tags,
            onUpdateTag: tagStore.updateTag,
            onDeleteTag: async (id) => {
              await tagStore.deleteTag(id)

              // Deadline đang gắn tag này đã bị bỏ tag ở server → tải lại
              await deadlines.reloadActive()
            },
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
    </div>
  )
}
