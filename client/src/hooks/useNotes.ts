import { useCallback, useEffect, useState } from 'react'
import { UnauthorizedError } from '../api/httpClient'
import * as notesApi from '../api/notesApi'
import type { NoteDraft, SaveNoteInput, SubjectNote } from '../types/note'
import { checkFiles } from '../utils/noteFiles'
import { readCache, writeCache } from '../utils/offlineCache'
import { shrinkImage } from '../utils/shrinkImage'
import { useDrafts } from './useDrafts'


const cacheKey = 'notes'


/** Bản sao lưu trên máy từ trước khi có file đính kèm thì thiếu trường files. */
function readCachedNotes(): SubjectNote[] | null {
  return readCache<SubjectNote[]>(cacheKey)?.map((note) => ({ ...note, files: note.files ?? [] })) ?? null
}


/** Note theo môn học, và các bản đang gõ dở. */
export function useNotes(onUnauthorized: () => void) {
  const [cachedNotes] = useState(readCachedNotes)

  const [notes, setNotes] = useState<SubjectNote[]>(cachedNotes ?? [])
  const [trashedNotes, setTrashedNotes] = useState<SubjectNote[]>([])
  const [isLoading, setIsLoading] = useState(cachedNotes === null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  /** Khóa: id của note đang sửa, hoặc "new:<id môn>" cho note mới */
  const { drafts, setDraft, closeDraft } = useDrafts<NoteDraft>()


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


  // ---------- File đính kèm ----------

  /** Tải từng file lên note. Trả về các file chưa tải được (lỗi thì dừng, file sau cũng chưa tải). */
  const uploadFiles = async (noteId: string, files: File[]): Promise<File[]> => {
    for (const [index, file] of files.entries()) {
      const updated = await runSafely(() => notesApi.uploadNoteFile(noteId, file))

      if (!updated) {
        return files.slice(index)
      }

      replaceNote(updated)
    }

    return []
  }


  const removeFiles = async (noteId: string, fileIds: string[]): Promise<boolean> => {
    for (const fileId of fileIds) {
      const updated = await runSafely(() => notesApi.deleteNoteFile(noteId, fileId))

      if (!updated) return false

      replaceNote(updated)
    }

    return true
  }


  /** Chọn ra các file hợp lệ, thu nhỏ ảnh; file không nhận được thì báo lỗi. */
  const prepareFiles = async (files: File[], currentCount: number): Promise<File[]> => {
    // Thu nhỏ trước rồi mới xét dung lượng: ảnh chụp 12MB vẫn dùng được
    const { accepted, problems } = checkFiles(await Promise.all(files.map(shrinkImage)), currentCount)

    setErrorMessage(problems.length > 0 ? problems.join(' ') : null)

    return accepted
  }


  /** Thả file thẳng vào một note đang xem: tải lên luôn. */
  const attachFiles = async (note: SubjectNote, files: File[]): Promise<void> => {
    const accepted = await prepareFiles(files, note.files.length)

    if (accepted.length > 0) {
      await uploadFiles(note.id, accepted)
    }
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
    uploadFiles,
    removeFiles,
    prepareFiles,
    attachFiles,
    setPinned,
    reorderNotes,
    deleteNote,
    restoreNote,
    deletePermanently,
  }
}


export type NoteStore = ReturnType<typeof useNotes>
