// Lưu video / âm thanh người dùng tự chọn ngay trên máy (IndexedDB), không tải lên server.
// Mỗi thiết bị chọn riêng. Đổi xong thì báo cho các phần khác của app qua sự kiện.

export type MediaKey = 'cornerVideo' | 'siuuuSound'

const databaseName = 'ronaldo-media'
const storeName = 'files'

export const mediaChangedEvent = 'ronaldo-media-changed'


function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)

    request.onupgradeneeded = () => request.result.createObjectStore(storeName)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}


async function runTransaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const database = await openDatabase()

  return new Promise<T>((resolve, reject) => {
    const request = action(database.transaction(storeName, mode).objectStore(storeName))

    request.onsuccess = () => resolve(request.result as T)
    request.onerror = () => reject(request.error)
  }).finally(() => database.close())
}


export async function loadMedia(key: MediaKey): Promise<Blob | null> {
  try {
    return (await runTransaction<Blob | undefined>('readonly', (store) => store.get(key))) ?? null
  } catch {
    return null
  }
}


export async function saveMedia(key: MediaKey, file: Blob): Promise<void> {
  await runTransaction('readwrite', (store) => store.put(file, key))
  window.dispatchEvent(new CustomEvent(mediaChangedEvent, { detail: key }))
}


export async function deleteMedia(key: MediaKey): Promise<void> {
  await runTransaction('readwrite', (store) => store.delete(key))
  window.dispatchEvent(new CustomEvent(mediaChangedEvent, { detail: key }))
}
