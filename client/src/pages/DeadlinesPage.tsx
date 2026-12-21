import { useCallback, useEffect, useMemo, useState } from 'react'
import { AddDeadlineButton } from '../components/AddDeadlineButton'
import { AppHeader } from '../components/AppHeader'
import { DeadlineFormDialog } from '../components/DeadlineFormDialog'
import { DeadlineList } from '../components/DeadlineList'
import { ErrorBanner } from '../components/ErrorBanner'
import { OfflineBanner } from '../components/OfflineBanner'
import { RonaldoVideo } from '../components/RonaldoVideo'
import { SettingsDialog } from '../components/SettingsDialog'
import { TagFilterBar } from '../components/TagFilterBar'
import { UndoToast } from '../components/UndoToast'
import { ViewTabs } from '../components/ViewTabs'
import { useDeadlines } from '../hooks/useDeadlines'
import { useNow } from '../hooks/useNow'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { usePushNotifications } from '../hooks/usePushNotifications'
import { useRealtimeSync } from '../hooks/useRealtimeSync'
import { useSettings } from '../hooks/useSettings'
import { useTags } from '../hooks/useTags'
import type { Theme } from '../hooks/useTheme'
import type { Deadline, DeadlineView, SaveDeadlineInput } from '../types/deadline'
import type { CurrentUser } from '../types/user'
import { countDueToday, filterDeadlines } from '../utils/deadlineFilters'
import { viewLabels } from '../utils/viewLabels'


interface DeadlinesPageProps {
  user: CurrentUser
  theme: Theme
  onToggleTheme: () => void
  onSignOut: (everywhere: boolean) => void
  onUnauthorized: () => void
}


/** Trạng thái hộp thoại: đóng, thêm mới, hoặc sửa một deadline. */
type FormState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; deadline: Deadline }


export function DeadlinesPage({ user, theme, onToggleTheme, onSignOut, onUnauthorized }: DeadlinesPageProps) {
  const now = useNow()
  const isOnline = useOnlineStatus()

  const deadlines = useDeadlines(onUnauthorized)
  const tagStore = useTags()
  const push = usePushNotifications()
  const settingsStore = useSettings()

  const [currentView, setCurrentView] = useState<DeadlineView>('today')
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null)
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' })
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [lastTrashed, setLastTrashed] = useState<Deadline | null>(null)


  // ---------- Đồng bộ với thiết bị khác ----------

  useRealtimeSync({
    onDeadlinesChanged: () => {
      void deadlines.reloadActive()

      if (currentView === 'trash') {
        void deadlines.loadTrash()
      }
    },
    onTagsChanged: () => void tagStore.reloadTags(),
  })


  // ---------- Dữ liệu hiển thị ----------

  const isTrashView = currentView === 'trash'

  // Tag đang lọc bị xóa (ở thiết bị khác) thì bỏ lọc
  const activeTagId = tagStore.findTag(selectedTagId) ? selectedTagId : null

  const visibleDeadlines = useMemo(
    () =>
      filterDeadlines(
        isTrashView ? deadlines.trashedDeadlines : deadlines.activeDeadlines,
        currentView,
        now,
        activeTagId,
      ),
    [isTrashView, deadlines.trashedDeadlines, deadlines.activeDeadlines, currentView, now, activeTagId],
  )

  const todayCount = countDueToday(deadlines.activeDeadlines, now)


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

          <TagFilterBar tags={tagStore.tags} selectedTagId={activeTagId} onSelect={setSelectedTagId} />

          {deadlines.isLoading ? (
            <p className="py-16 text-center text-slate-500">Đang tải...</p>
          ) : (
            <DeadlineList
              deadlines={visibleDeadlines}
              view={currentView}
              now={now}
              findTag={tagStore.findTag}
              onToggleDone={deadlines.toggleDone}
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

      {!isTrashView && <AddDeadlineButton onClick={() => setFormState({ mode: 'create' })} />}

      <RonaldoVideo />


      {formState.mode !== 'closed' && (
        <DeadlineFormDialog
          editingDeadline={formState.mode === 'edit' ? formState.deadline : null}
          tags={tagStore.tags}
          onCreateTag={tagStore.createTag}
          onSubmit={handleSubmitForm}
          onClose={() => setFormState({ mode: 'closed' })}
        />
      )}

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
