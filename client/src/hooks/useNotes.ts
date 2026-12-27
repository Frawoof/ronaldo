import { useCallback, useEffect, useState } from 'react'
import { UnauthorizedError } from '../api/httpClient'
import * as notesApi from '../api/notesApi'
import type { SaveNoteInput, SubjectNote } from '../types/note'
import { readCache, writeCache } from '../utils/offlineCache'


const cacheKey = 'notes'


/**
 * Note theo môn học, và các bản đang gõ dở.
 * Bản gõ dở giữ ở đây (không giữ trong ô soạn), nên chuyển sang môn hay tab khác rồi quay lại vẫn còn.
 */
export function useNotes(onUnauthorized: () => void) {
  const [cachedNotes] = useState(() => readCache<SubjectNote[]>(cacheKey))

  const [notes, setNotes] = useState<SubjectNote[]>(cachedNotes ?? [])
  const [trashedNotes, setTrashedNotes] = useState<SubjectNote[]>([])
  const [isLoading, setIsLoading] = useState(cachedNotes === null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  /** Khóa: id của note đang sửa, hoặc "new:<id môn>" cho note mới */
  const [drafts, setDrafts] = useState<Record<string, SaveNoteInput>>({})


  useEffect(() => {
    if (!isLoading) {
      writeCache(cacheKey, notes)
    }
  }, [notes, isLoading])


  const runSafely = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
      try {
        setErrorMessage(null)
        return await action()
      } catch (error) {
        if (error instanceof UnauthorizedError) {
          onUnauthorized()
        } else {
          setErrorMessage((error as Error).message)
        }

        return undefined
      }
    },
    [onUnauthorized],
  )


  const reloadNotes = useCallback(async () => {
    try {
      setNotes(await notesApi.getNotes())
    } catch {
      // Mất mạng: giữ bản sao cũ
    }

    setIsLoading(false)
  }, [])


  const loadTrash = useCallback(async () => {
    try {
      setTrashedNotes(await notesApi.getTrashedNotes())
    } catch {
      // Mất mạng: giữ danh sách đang có
    }
  }, [])


  useEffect(() => {
    void reloadNotes()
  }, [reloadNotes])


  const replaceNote = (updated: SubjectNote) => {
    setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)))
  }


  // Có sẵn thì thay, chưa có thì thêm: tin đồng bộ từ server có thể đã tải note này về trước
  const upsertNote = (saved: SubjectNote) => {
    setNotes((current) => [saved, ...current.filter((note) => note.id !== saved.id)])
  }


  const removeFromTrash = (id: string) => {
    setTrashedNotes((current) => current.filter((note) => note.id !== id))
  }


  // ---------- Bản đang gõ dở ----------

  const setDraft = (key: string, draft: SaveNoteInput) => {
    setDrafts((current) => ({ ...current, [key]: draft }))
  }


  const closeDraft = (key: string) => {
    setDrafts((current) => {
      const next = { ...current }
      delete next[key]

      return next
    })
  }


  // ---------- Thao tác ----------

  const createNote = async (input: SaveNoteInput): Promise<SubjectNote | undefined> => {
    const created = await runSafely(() => notesApi.createNote(input))

    if (created) {
      upsertNote(created)
    }

    return created
  }


  const updateNote = async (id: string, input: SaveNoteInput): Promise<SubjectNote | undefined> => {
    const updated = await runSafely(() => notesApi.updateNote(id, input))

    if (updated) {
      replaceNote(updated)
    }

    return updated
  }


  const setPinned = async (id: string, isPinned: boolean): Promise<void> => {
    const updated = await runSafely(() => notesApi.pinNote(id, isPinned))

    if (updated) {
      replaceNote(updated)
    }
  }


  /** Đổi thứ tự ngay trên màn hình rồi mới lưu; lưu lỗi thì tải lại thứ tự cũ. */
  const reorderNotes = async (orderedIds: string[]): Promise<void> => {
    setNotes((current) =>
      current.map((note) => {
        const index = orderedIds.indexOf(note.id)

        return index === -1 ? note : { ...note, sortOrder: index }
      }),
    )

    const isSaved = await runSafely(async () => {
      await notesApi.reorderNotes(orderedIds)
      return true
    })

    if (!isSaved) {
      await reloadNotes()
    }
  }


  const deleteNote = async (id: string): Promise<boolean> => {
    const deleted = await runSafely(() => notesApi.deleteNote(id))

    if (deleted) {
      setNotes((current) => current.filter((note) => note.id !== id))
      setTrashedNotes((current) => [deleted, ...current.filter((note) => note.id !== id)])
    }

    return deleted !== undefined
  }


  const restoreNote = async (id: string): Promise<void> => {
    const restored = await runSafely(() => notesApi.restoreNote(id))

    if (restored) {
      removeFromTrash(id)
      upsertNote(restored)
    }
  }


  const deletePermanently = async (id: string): Promise<boolean> => {
    const isDeleted = await runSafely(async () => {
      await notesApi.deleteNotePermanently(id)
      return true
    })

    if (isDeleted) {
      removeFromTrash(id)
    }

    return isDeleted === true
  }


  return {
    notes,
    trashedNotes,
    isLoading,
    errorMessage,
    clearError: () => setErrorMessage(null),
    reloadNotes,
    loadTrash,
    drafts,
    setDraft,
    closeDraft,
    createNote,
    updateNote,
    setPinned,
    reorderNotes,
    deleteNote,
    restoreNote,
    deletePermanently,
  }
}


export type NoteStore = ReturnType<typeof useNotes>
