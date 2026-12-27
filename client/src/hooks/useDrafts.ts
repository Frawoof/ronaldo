import { useState } from 'react'


/**
 * Các bản đang gõ dở, theo khóa. Giữ ở cấp trang (không giữ trong ô soạn),
 * nên chuyển sang môn hay tab khác rồi quay lại vẫn còn.
 */
export function useDrafts<TDraft>() {
  const [drafts, setDrafts] = useState<Record<string, TDraft>>({})


  const setDraft = (key: string, draft: TDraft) => {
    setDrafts((current) => ({ ...current, [key]: draft }))
  }


  const closeDraft = (key: string) => {
    setDrafts((current) => {
      const next = { ...current }
      delete next[key]

      return next
    })
  }


  return { drafts, setDraft, closeDraft }
}


export interface DraftStore<TDraft> {
  drafts: Record<string, TDraft>
  setDraft: (key: string, draft: TDraft) => void
  closeDraft: (key: string) => void
}
