import { useCallback, useEffect, useMemo, useState } from 'react'
import { AppHeader } from '../components/AppHeader'
import { DeadlineDetailDialog, type DetailAction } from '../components/DeadlineDetailDialog'
import { DeadlineFormDialog } from '../components/DeadlineFormDialog'
import { DeadlineList } from '../components/DeadlineList'
import { DraggableAddButton } from '../components/DraggableAddButton'
import { ErrorBanner } from '../components/ErrorBanner'
import { FloatingLogo } from '../components/FloatingLogo'
import { FloatingMedia } from '../components/FloatingMedia'
import { FloatingNav } from '../components/FloatingNav'
import { OfflineBanner } from '../components/OfflineBanner'
import { QuickAddBar } from '../components/QuickAddBar'
import { SettingsDialog } from '../components/SettingsDialog'
import { ShareDialog } from '../components/ShareDialog'
import { SiuuuCelebration } from '../components/SiuuuCelebration'
import { SortSelect } from '../components/SortSelect'
import { StatsView } from '../components/StatsView'
import { TagFilterBar } from '../components/TagFilterBar'
import { UndoToast } from '../components/UndoToast'
import { useCustomMedia } from '../hooks/useCustomMedia'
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
import type { Deadline, DeadlineView, SaveDeadlineInput, SortMode } from '../types/deadline'
import type { CurrentUser } from '../types/user'
import { countPerView, filterDeadlines } from '../utils/deadlineFilters'
import { buildDraftFromShare, clearPendingShare, readPendingShare } from '../utils/shareTarget'
import { playSiuuu, setCustomSoundUrl } from '../utils/siuuuSound'
import { viewLabels } from '../utils/viewLabels'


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
  const [celebrationId, setCelebrationId] = useState<number | null>(null)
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
        sortMode,
      ),
    [isTrashView, deadlines.trashedDeadlines, ownAndSharedDeadlines, currentView, now, activeTagId, sortMode],
  )

  // Số nhỏ trên từng mục menu
  const navCounts = countPerView(ownAndSharedDeadlines, deadlines.trashedDeadlines.length, now)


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

  // Tải thùng rác ngay từ đầu để có số đếm trên menu; vào tab Thùng rác thì tải lại
  useEffect(() => {
    void loadTrash()
  }, [isTrashView, loadTrash])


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


  // ---------- Hộp thoại chi tiết ----------

  // Luôn lấy bản mới nhất trong danh sách, để tích checklist / đánh dấu xong thì hộp thoại cập nhật theo
  const detailDeadline =
    detailDeadlineId === null
      ? null
      : ([...ownAndSharedDeadlines, ...deadlines.trashedDeadlines].find((item) => item.id === detailDeadlineId) ?? null)

  const detailSharedBy = detailDeadline ? (shared.ownerNameById.get(detailDeadline.id) ?? null) : null
  const isDetailInTrash = detailDeadline?.deletedAt != null

  const closeDetail = () => setDetailDeadlineId(null)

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
    <div className="min-h-dvh">
      <FloatingLogo onClick={() => setCurrentView('today')} />

      <FloatingNav currentView={currentView} onChangeView={setCurrentView} counts={navCounts} />


      {/* Chừa chỗ bên trái cho menu nổi trên máy tính */}
      <div className="lg:pl-32">
        <div className="mx-auto max-w-3xl">
          <AppHeader
            title={viewLabels[currentView]}
            user={user}
            theme={theme}
            onToggleTheme={onToggleTheme}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onSignOut={onSignOut}
          />

          <main className="px-4 pb-40 pt-2 lg:px-6 lg:pb-16">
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
              // Điện thoại: ô sắp xếp nằm hàng riêng phía trên, để hàng tag có đủ chỗ
              <div className="mb-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-start sm:gap-3">
                <div className="min-w-0 flex-1">
                  <TagFilterBar tags={tagStore.tags} selectedTagId={activeTagId} onSelect={setSelectedTagId} />
                </div>

                {!isTrashView && (
                  <div className="self-end sm:self-auto">
                    <SortSelect value={sortMode} onChange={changeSortMode} />
                  </div>
                )}
              </div>
            )}

            {isStatsView ? null : deadlines.isLoading ? (
              <p className="py-16 text-center text-slate-500">Đang tải...</p>
            ) : (
              <DeadlineList
                key={currentView}
                deadlines={visibleDeadlines}
                view={currentView}
                now={now}
                findTag={tagStore.findTag}
                findSharedBy={(deadlineId) => shared.ownerNameById.get(deadlineId) ?? null}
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
          </main>
        </div>
      </div>


      {!isTrashView && !isStatsView && <DraggableAddButton onClick={() => setFormState({ mode: 'create' })} />}

      <FloatingMedia />


      {detailDeadline && (
        <DeadlineDetailDialog
          deadline={detailDeadline}
          tag={tagStore.findTag(detailDeadline.tagId)}
          now={now}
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
