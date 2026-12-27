import type { SortOption } from '../components/SortSelect'
import type { NoteSortMode } from '../types/note'


export const noteSortOptions: SortOption<NoteSortMode>[] = [
  { value: 'recent', label: 'Mới sửa gần nhất', icon: '🕒' },
  { value: 'title', label: 'Tên A → Z', icon: '🔤' },
  { value: 'manual', label: 'Tự kéo thả', icon: '✋' },
]


const sortStorageKey = 'ronaldo.noteSortMode'


export function readSavedNoteSort(): NoteSortMode {
  const saved = localStorage.getItem(sortStorageKey)

  return noteSortOptions.find((option) => option.value === saved)?.value ?? 'recent'
}


export function saveNoteSort(sortMode: NoteSortMode): void {
  localStorage.setItem(sortStorageKey, sortMode)
}
