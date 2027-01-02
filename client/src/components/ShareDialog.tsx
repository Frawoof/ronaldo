import { useEffect, useState, type FormEvent } from 'react'
import { useAnimatedDialog } from '../hooks/useAnimatedDialog'
import * as sharesApi from '../api/sharesApi'
import type { Deadline } from '../types/deadline'
import type { ShareRecipient } from '../types/share'
import { CloseIcon } from './icons'


interface ShareDialogProps {
  deadline: Deadline
  onClose: () => void
}


/**
 * Chia sẻ một deadline cho người khác xem (chỉ xem, không sửa được).
 * Người nhận phải từng đăng nhập Ronaldo bằng email đó.
 */
export function ShareDialog({ deadline, onClose }: ShareDialogProps) {
  const dialogRef = useAnimatedDialog()

  const [recipients, setRecipients] = useState<ShareRecipient[] | null>(null)
  const [email, setEmail] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)


  useEffect(() => {
    sharesApi
      .getShareRecipients(deadline.id)
      .then(setRecipients)
      .catch((error: Error) => setErrorMessage(error.message))
  }, [deadline.id])


  /** Chạy một thao tác, cập nhật danh sách theo kết quả server trả về. */
  const run = async (action: () => Promise<ShareRecipient[]>) => {
    setIsBusy(true)
    setErrorMessage(null)

    try {
      setRecipients(await action())
      return true
    } catch (error) {
      setErrorMessage((error as Error).message)
      return false
    } finally {
      setIsBusy(false)
    }
  }


  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()

    if (!email.trim()) return

    const isAdded = await run(() => sharesApi.addShareRecipient(deadline.id, email.trim()))

    if (isAdded) {
      setEmail('')
    }
  }


  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-0 text-slate-900 shadow-xl backdrop:bg-black/60 dark:bg-night-900 dark:text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-night-800">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Chia sẻ</h2>
          <p className="truncate text-sm text-slate-500 dark:text-slate-400">{deadline.title}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="grid size-11 shrink-0 place-items-center rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-night-800"
          aria-label="Đóng"
        >
          <CloseIcon />
        </button>
      </div>


      <div className="flex flex-col gap-4 px-5 py-4">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Người được chia sẻ chỉ xem được, không sửa hay xóa được. Họ cần đã từng đăng nhập Ronaldo bằng email này.
        </p>

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            type="email"
            inputMode="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="email@gmail.com"
            aria-label="Email người nhận"
            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base outline-none focus:border-gold dark:border-night-700 dark:bg-night-950"
          />

          <button
            type="submit"
            disabled={isBusy || !email.trim()}
            className="h-11 shrink-0 rounded-lg bg-gold px-4 font-semibold text-night-950 disabled:opacity-50"
          >
            Thêm
          </button>
        </form>

        {errorMessage && <p className="text-sm text-red-600 dark:text-red-400">{errorMessage}</p>}


        {recipients === null ? (
          <p className="text-sm text-slate-500">Đang tải...</p>
        ) : recipients.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">Chưa chia sẻ cho ai.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-200 dark:divide-night-800">
            {recipients.map((recipient) => (
              <li key={recipient.userId} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{recipient.name}</p>
                  <p className="truncate text-sm text-slate-500 dark:text-slate-400">{recipient.email}</p>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void run(() => sharesApi.removeShareRecipient(deadline.id, recipient.userId))}
                  className="h-9 shrink-0 rounded-lg px-3 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950"
                >
                  Gỡ
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  )
}
