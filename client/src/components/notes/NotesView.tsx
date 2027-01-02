import { useMemo, useState, type ReactNode } from 'react'
import type { DraftStore } from '../../hooks/useDrafts'
import { useIgnoreStrayFileDrops } from '../../hooks/useFileDrop'
import type { NoteStore } from '../../hooks/useNotes'
import type { Deadline } from '../../types/deadline'
import type { NoteDraft, NoteSortMode, SaveNoteInput, SubjectNote } from '../../types/note'
import type { SaveGradesInput, SaveTagInput, Tag } from '../../types/tag'
import type { GradeDraft } from '../../utils/gradeDraft'
import { generalSubjectId, groupBySubject, matchesSearch, sortNotes } from '../../utils/noteFilters'
import { noteSortOptions, readSavedNoteSort, saveNoteSort } from '../../utils/noteOptions'
import { BackIcon, CloseIcon, PlusIcon, SearchIcon } from '../icons'
import { SortSelect } from '../SortSelect'
import { DeadlineNoteList } from './DeadlineNoteList'
import { GradePanel } from './GradePanel'
import { NoteCard } from './NoteCard'
import { NoteEditor } from './NoteEditor'
import { NoteList, type NoteDragProps } from './NoteList'
import { SubjectList } from './SubjectList'


interface NotesViewProps {
  store: NoteStore
  tags: Tag[]
  onCreateTag: (input: SaveTagInput) => Promise<Tag>
  onUpdateTag: (id: string, input: SaveTagInput) => Promise<Tag>

  /** Tự hỏi lại trước khi xóa */
  onDeleteTag: (id: string) => Promise<void>

  /** Bảng điểm đang sửa dở, theo id môn */
  gradeDrafts: DraftStore<GradeDraft>
  onSaveGrades: (tagId: string, input: SaveGradesInput) => Promise<unknown>

  /** Deadline của mình, để hiện cả ghi chú viết trong deadline */
  deadlines: Deadline[]
  now: Date

  /** Môn đang mở; null = đang ở danh sách môn */
  openSubjectId: string | null
  onOpenSubject: (subjectId: string | null) => void
  onOpenDeadline: (deadline: Deadline) => void

  /** Vừa xóa một note → trang hiện nút "Hoàn tác" */
  onNoteDeleted: (note: SubjectNote) => void
}


/**
 * Mục Ghi chú: danh sách môn → bấm vào một môn thì thấy mọi note của môn đó.
 * Gõ vào ô tìm kiếm thì tìm trong tất cả các môn (hoặc trong môn đang mở).
 */
export function NotesView(props: NotesViewProps) {
  const { store, tags, gradeDrafts, deadlines, now, openSubjectId, onOpenSubject } = props

  const [query, setQuery] = useState('')
  const [sortMode, setSortMode] = useState<NoteSortMode>(readSavedNoteSort)
  const [newNoteId, setNewNoteId] = useState<string | null>(null)

  useIgnoreStrayFileDrops()


  const subjects = useMemo(() => groupBySubject(tags, store.notes, deadlines), [tags, store.notes, deadlines])

  // Môn đang mở bị xóa (ở thiết bị khác) thì quay về danh sách môn
  const openSubject = subjects.find((subject) => subject.id === openSubjectId) ?? null

  // Nhóm "Chung" không phải một môn nên không có bảng điểm
  const openTag = openSubject?.tag ?? null

  const isSearching = query.trim() !== ''
  const searchedSubjects = openSubject ? [openSubject] : subjects

  const visibleNotes = sortNotes(
    searchedSubjects.flatMap((subject) =>
      subject.notes.filter((note) => !isSearching || 
        matchesSearch(query, note.title, note.content, subject.tag?.name, ...note.files.map((file) => file.name)),
      ),
    ),
    // Thứ tự kéo thả chỉ có nghĩa trong một môn
    sortMode === 'manual' && !openSubject ? 'recent' : sortMode,
  )

  const visibleDeadlines = searchedSubjects.flatMap((subject) =>
    subject.deadlinesWithNote.filter(
      (deadline) => !isSearching || matchesSearch(query, deadline.title, deadline.note, subject.tag?.name),
    ),
  )

  const pinnedNotes = visibleNotes.filter((note) => note.isPinned)
  const otherNotes = visibleNotes.filter((note) => !note.isPinned)


  // ---------- Thao tác ----------

  const openSubjectAndClearSearch = (subjectId: string | null) => {
    setQuery('')
    onOpenSubject(subjectId)
    window.scrollTo({ top: 0 })
  }


  const changeSortMode = (mode: NoteSortMode) => {
    setSortMode(mode)
    saveNoteSort(mode)
  }


  const newDraftKey = openSubject && `new:${openSubject.id}`
  const newDraft = newDraftKey ? store.drafts[newDraftKey] : undefined

  const startNewNote = () => {
    if (openSubject && newDraftKey) {
      store.setDraft(newDraftKey, {
        title: '',
        content: '',
        tagId: openSubject.tag?.id ?? null,
        newFiles: [],
        removedFileIds: [],
      })
    }
  }


  const saveNewNote = async (): Promise<boolean> => {
    if (!newDraft || !newDraftKey) return false

    const created = await store.createNote(toSaveInput(newDraft))

    if (!created) return false

    const failedFiles = await store.uploadFiles(created.id, newDraft.newFiles)

    store.closeDraft(newDraftKey)
    setNewNoteId(created.id)

    // Note đã lưu nhưng còn file chưa tải được: mở lại note đó để thử tiếp, không phải chọn lại file
    if (failedFiles.length > 0) {
      store.setDraft(created.id, { ...newDraft, newFiles: failedFiles })
    }

    return true
  }


  const startEditingNote = (note: SubjectNote) => {
    store.setDraft(note.id, {
      title: note.title,
      content: note.content,
      tagId: note.tagId,
      newFiles: [],
      removedFileIds: [],
    })
  }


  const saveEditedNote = async (note: SubjectNote): Promise<boolean> => {
    const draft = store.drafts[note.id]
    const keptFiles = note.files.filter((file) => !draft.removedFileIds.includes(file.id))
    const updated = await store.updateNote(note.id, toSaveInput(draft, keptFiles[0]?.name))

    if (!updated || !(await store.removeFiles(note.id, draft.removedFileIds))) return false

    const failedFiles = await store.uploadFiles(note.id, draft.newFiles)

    if (failedFiles.length > 0) {
      store.setDraft(note.id, { ...draft, newFiles: failedFiles, removedFileIds: [] })

      return false
    }

    store.closeDraft(note.id)

    return true
  }


  const deleteNote = async (note: SubjectNote): Promise<boolean> => {
    const isDeleted = await store.deleteNote(note.id)

    if (isDeleted) {
      props.onNoteDeleted(note)
    }

    return isDeleted
  }


  // ---------- Giao diện ----------

  /** Ô soạn của note đang sửa; note không đang sửa thì trả về null */
  const renderNoteEditor = (note: SubjectNote) => {
    const draft = store.drafts[note.id]

    if (!draft) return null

    return (
      <NoteEditor
        draft={draft}
        onChangeDraft={(nextDraft) => store.setDraft(note.id, nextDraft)}
        savedFiles={note.files}
        onPrepareFiles={store.prepareFiles}
        onSave={() => saveEditedNote(note)}
        onCancel={() => store.closeDraft(note.id)}
        tags={tags}
        onCreateTag={props.onCreateTag}
      />
    )
  }


  const renderNote = (note: SubjectNote, dragProps: NoteDragProps) =>
    renderNoteEditor(note) ?? (
      <NoteCard
        note={note}
        tag={tags.find((tag) => tag.id === note.tagId) ?? null}
        now={now}
        showSubject={!openSubject}
        isNew={note.id === newNoteId}
        onEdit={() => startEditingNote(note)}
        onTogglePin={() => void store.setPinned(note.id, !note.isPinned)}
        onDelete={() => deleteNote(note)}
        onAttachFiles={(files) => store.attachFiles(note, files)}
        {...dragProps}
      />
    )


  const canReorder = openSubject !== null && sortMode === 'manual' && !isSearching

  // Lưu thứ tự của cả môn: phần ghim trước, phần còn lại sau
  const reorderPinned = (ids: string[]) => void store.reorderNotes([...ids, ...otherNotes.map((note) => note.id)])
  const reorderOthers = (ids: string[]) => void store.reorderNotes([...pinnedNotes.map((note) => note.id), ...ids])

  const showsNoteLists = openSubject !== null || isSearching
  const hasNothing = visibleNotes.length === 0 && visibleDeadlines.length === 0


  return (
    <div className="flex flex-col gap-4">
      {openSubject && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => openSubjectAndClearSearch(null)}
            aria-label="Về danh sách môn"
            title="Về danh sách môn"
            className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-slate-500 hover:bg-gold/15 hover:text-gold-dark dark:text-slate-400 dark:hover:text-gold"
          >
            <BackIcon />
          </button>

          <h2 className="flex min-w-0 items-baseline gap-2 text-xl font-bold leading-snug">
            <span className="size-3 shrink-0 rounded-full bg-slate-500" style={{ backgroundColor: openSubject.tag?.color }} />
            <span className="min-w-0 break-words">{openSubject.tag?.name ?? 'Chung'}</span>
          </h2>
        </div>
      )}


      {openTag && !isSearching && (
        <GradePanel
          key={openTag.id}
          tag={openTag}
          draft={gradeDrafts.drafts[openTag.id]}
          onChangeDraft={(draft) => gradeDrafts.setDraft(openTag.id, draft)}
          onDiscardDraft={() => gradeDrafts.closeDraft(openTag.id)}
          onSave={(input) => props.onSaveGrades(openTag.id, input)}
        />
      )}


      <div className="flex items-center gap-2 sm:gap-3">
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder={openSubject ? 'Tìm trong môn này' : 'Tìm trong tất cả note'}
        />

        {showsNoteLists && <SortSelect options={noteSortOptions} value={sortMode} onChange={changeSortMode} />}
      </div>


      {!showsNoteLists && (
        <SubjectList
          subjects={subjects}
          onOpenSubject={openSubjectAndClearSearch}
          onCreateTag={props.onCreateTag}
          onUpdateTag={props.onUpdateTag}
          onDeleteTag={props.onDeleteTag}
          renderNoteEditor={renderNoteEditor}
          onEditNote={startEditingNote}
          onDeleteNote={deleteNote}
          onAttachFiles={store.attachFiles}
        />
      )}


      {openSubject &&
        !isSearching &&
        (newDraft && newDraftKey ? (
          <NoteEditor
            draft={newDraft}
            onChangeDraft={(draft) => store.setDraft(newDraftKey, draft)}
            savedFiles={[]}
            onPrepareFiles={store.prepareFiles}
            onSave={saveNewNote}
            onCancel={() => store.closeDraft(newDraftKey)}
            tags={tags}
            onCreateTag={props.onCreateTag}
          />
        ) : (
          <button
            type="button"
            onClick={startNewNote}
            className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-gold font-semibold text-night-950 transition-all duration-150 hover:bg-gold-dark hover:shadow-lg hover:shadow-gold/30"
          >
            <PlusIcon />
            Thêm note
          </button>
        ))}


      {showsNoteLists && (
        <>
          {pinnedNotes.length > 0 && (
            <NoteSection title="Đã ghim">
              <NoteList notes={pinnedNotes} onReorder={canReorder ? reorderPinned : undefined} renderNote={renderNote} />
            </NoteSection>
          )}

          {otherNotes.length > 0 && (
            <NoteSection title={pinnedNotes.length > 0 ? 'Các note khác' : null}>
              <NoteList notes={otherNotes} onReorder={canReorder ? reorderOthers : undefined} renderNote={renderNote} />
            </NoteSection>
          )}

          {visibleDeadlines.length > 0 && (
            <NoteSection title="Ghi chú trong các deadline">
              <DeadlineNoteList deadlines={visibleDeadlines} onOpenDeadline={props.onOpenDeadline} />
            </NoteSection>
          )}

          {hasNothing && !newDraft && (
            <p className="py-12 text-center text-slate-500 dark:text-slate-400">
              {store.isLoading ? 'Đang tải...' : isSearching ? 'Không tìm thấy note nào.' : emptySubjectHint(openSubject?.id)}
            </p>
          )}
        </>
      )}
    </div>
  )
}


/** Phần chữ gửi lên server. Note chỉ có file thì lấy tên file đầu tiên làm tiêu đề. */
function toSaveInput(draft: NoteDraft, savedFileName?: string): SaveNoteInput {
  const { title, content, tagId, newFiles } = draft
  const hasText = Boolean(title.trim() || content.trim())
  const fileName = savedFileName ?? newFiles[0]?.name ?? ''

  return { title: hasText ? title : fileName.slice(0, 120), content, tagId }
}


function emptySubjectHint(subjectId: string | undefined): string {
  return subjectId === generalSubjectId
    ? 'Chưa có note nào. Note không thuộc môn nào sẽ nằm ở đây.'
    : 'Chưa có note nào. Ghi lại cách tính điểm, phòng học, thông tin thầy cô...'
}


function NoteSection({ title, children }: { title: string | null; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title && <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400">{title}</h3>}
      {children}
    </section>
  )
}


interface SearchBoxProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}


function SearchBox({ value, onChange, placeholder }: SearchBoxProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />

      {/* type="text" để tự vẽ nút xóa, không bị thêm nút × của trình duyệt */}
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        autoCapitalize="none"
        className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-11 pr-11 text-base outline-none transition-colors hover:border-gold/50 focus:border-gold focus:ring-2 focus:ring-gold/30 dark:border-night-700 dark:bg-night-900"
      />

      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Xóa chữ đang tìm"
          className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          <CloseIcon width={16} height={16} />
        </button>
      )}
    </div>
  )
}
