// Nhận nội dung chia sẻ từ app khác (Zalo, Messenger, Chrome...).
// Khai báo trong manifest (vite.config.ts → share_target): hệ điều hành mở
// /share?title=...&text=...&url=... khi người dùng chọn Ronaldo trong bảng Chia sẻ.
// Lưu tạm vào sessionStorage để không mất nếu phải đăng nhập trước.

import { addDays, setHours, setMinutes } from 'date-fns'
import type { SaveDeadlineInput } from '../types/deadline'
import type { Tag } from '../types/tag'
import { defaultReminderOffsets } from './deadlineOptions'
import { parseQuickAdd } from './quickAddParser'


export interface IncomingShare {
  title: string
  text: string
  url: string
}

const storageKey = 'ronaldo.pendingShare'

const sharePath = '/share'

const maxTitleLength = 120


/** Gọi một lần lúc app khởi động (main.tsx). */
export function captureIncomingShare(): void {
  if (window.location.pathname !== sharePath) {
    return
  }

  const params = new URLSearchParams(window.location.search)

  const share: IncomingShare = {
    title: params.get('title') ?? '',
    text: params.get('text') ?? '',
    url: params.get('url') ?? '',
  }

  sessionStorage.setItem(storageKey, JSON.stringify(share))

  // Đưa địa chỉ về trang chủ, để tải lại trang không bị xử lý lần nữa
  window.history.replaceState(null, '', '/')
}


/** Nội dung đang chờ (nếu có). Gọi clearPendingShare() sau khi đã mở form. */
export function readPendingShare(): IncomingShare | null {
  const raw = sessionStorage.getItem(storageKey)

  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw) as IncomingShare
  } catch {
    return null
  }
}


export function clearPendingShare(): void {
  sessionStorage.removeItem(storageKey)
}


/**
 * Biến nội dung chia sẻ thành bản nháp deadline:
 * - Tìm ngày giờ, tag, "gấp"... giống ô gõ nhanh
 * - Link https đầu tiên thành link đính kèm
 * - Tin nhắn dài thì tên lấy dòng đầu, toàn bộ nội dung đưa vào ghi chú
 */
export function buildDraftFromShare(share: IncomingShare, now: Date, tags: Tag[]): SaveDeadlineInput {
  const combinedText = [share.title, share.text]
    .map((part) => part.trim())
    .filter((part, index, parts) => part && parts.indexOf(part) === index)
    .join('\n')

  const link = findFirstHttpsUrl(share.url) ?? findFirstHttpsUrl(combinedText)
  const textWithoutLink = link ? combinedText.replace(link, ' ') : combinedText

  const firstLine = textWithoutLink.split('\n').find((line) => line.trim()) ?? ''
  const parsedAll = parseQuickAdd(textWithoutLink.replace(/\s+/g, ' '), now, tags)
  const parsedFirstLine = parseQuickAdd(firstLine, now, tags)

  const title = shorten(parsedFirstLine.title || parsedAll.title) || 'Deadline mới'
  const isLongMessage = combinedText.length > maxTitleLength || combinedText.includes('\n')

  const dueAt = parsedAll.dueAt ?? setMinutes(setHours(addDays(now, 1), 23), 59)


  return {
    title,
    dueAt: dueAt.toISOString(),
    note: isLongMessage ? combinedText.slice(0, 4000) : null,
    link,
    priority: parsedAll.priority,
    kind: parsedAll.kind,
    tagId: parsedAll.tagId,
    recurrence: parsedAll.recurrence,
    reminderOffsetsMinutes: defaultReminderOffsets,
    checklist: [],
  }
}


function findFirstHttpsUrl(text: string): string | null {
  return text.match(/https:\/\/[^\s<>"']+/)?.[0] ?? null
}


/** Cắt tên dài ở ranh giới từ. */
function shorten(text: string): string {
  const trimmed = text.trim()

  if (trimmed.length <= maxTitleLength) {
    return trimmed
  }

  const cut = trimmed.slice(0, maxTitleLength)
  const lastSpace = cut.lastIndexOf(' ')

  return `${cut.slice(0, lastSpace > 60 ? lastSpace : maxTitleLength)}…`
}
