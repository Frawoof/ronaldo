// Tự viết hoa chữ cái đầu câu ở mọi ô chữ trong app, như bàn phím điện thoại vẫn làm.
// Chỉ gắn một lần ở main.tsx, ô mới thêm sau này tự có.
// Ô nào không cần thì đặt autoCapitalize="none"; ô số, link, email thì tự bỏ qua.


type TextField = HTMLInputElement | HTMLTextAreaElement

/** Trước con trỏ là đầu ô, đầu dòng (kể cả sau "- " hoặc "1. "), hoặc vừa hết câu */
const sentenceStart = /(^|\n)[^\S\n]*([-*•+][^\S\n]+|\d+[.)][^\S\n]+)?$|[.!?…][^\S\n]+$/

const plainInputModes = ['', 'text']


/** Có nên viết hoa chữ sắp gõ vào giữa `before` và `after` không. */
export function shouldCapitalize(before: string, after: string): boolean {
  // Đang sửa chữ cái đầu của một từ có sẵn ("Phone" → "iPhone"): người dùng cố ý, để yên
  return sentenceStart.test(before) && !/^\S/.test(after)
}


/** Viết hoa chữ cái đầu. Link, email thì giữ nguyên. */
export function capitalizeFirst(text: string): string {
  if (/^\s*(https?:|www\.|\S+@\S)/i.test(text)) return text

  return text.replace(/^\s*\p{Ll}/u, (start) => start.toLocaleUpperCase('vi'))
}


/** Gõ tay "https://" ở đầu ô thì chữ H đã lỡ viết hoa: trả lại chữ thường. */
export function restoreLinkStart(before: string): string {
  return before.replace(/(^|\s)(Https?:\/\/|Www\.)$/, (match) => match.toLowerCase())
}


function findTextField(event: Event): TextField | null {
  const target = event.target

  if (target instanceof HTMLTextAreaElement) return target.autocapitalize === 'none' ? null : target

  const isPlainText =
    target instanceof HTMLInputElement &&
    target.type === 'text' &&
    plainInputModes.includes(target.inputMode) &&
    target.autocapitalize !== 'none'

  return isPlainText ? target : null
}


/** Đổi chữ mà React vẫn nhận ra là có thay đổi (gán thẳng `field.value` thì React bỏ qua), giữ nguyên con trỏ. */
function replaceValue(field: TextField, value: string) {
  if (value === field.value) return

  const cursor = field.selectionStart
  const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype

  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, value)
  field.setSelectionRange(cursor, cursor)
}


/** Nghe ở window, giai đoạn capture: chạy trước React, nên React nhận luôn chữ đã viết hoa. */
export function startAutoCapitalize() {
  /** Chỗ bắt đầu của chữ đang gõ, khi chữ đó cần viết hoa */
  let pending: { field: TextField; start: number } | null = null


  const rememberStart = (event: Event) => {
    const field = findTextField(event)

    pending = null

    if (!field) return

    const start = field.selectionStart ?? 0

    if (shouldCapitalize(field.value.slice(0, start), field.value.slice(field.selectionEnd ?? start))) {
      pending = { field, start }
    }
  }


  const capitalizePending = (field: TextField) => {
    const cursor = field.selectionStart ?? field.value.length
    let before = field.value.slice(0, cursor)

    if (pending?.field === field) {
      before = before.slice(0, pending.start) + capitalizeFirst(before.slice(pending.start))
    }

    pending = null
    replaceValue(field, restoreLinkStart(before) + field.value.slice(cursor))
  }


  window.addEventListener('beforeinput', (event) => {
    // Bộ gõ đang ghép chữ: chỗ bắt đầu đã nhớ từ compositionstart
    if (!event.isComposing) rememberStart(event)
  }, true)

  window.addEventListener('input', (event) => {
    const field = findTextField(event)
    const { inputType, isComposing } = event as InputEvent

    // Đang ghép chữ thì chờ ghép xong, sửa giữa chừng sẽ làm hỏng bộ gõ
    if (field && !isComposing && inputType?.startsWith('insert')) capitalizePending(field)
  }, true)

  window.addEventListener('compositionstart', rememberStart, true)

  window.addEventListener('compositionend', (event) => {
    const field = findTextField(event)

    if (!field) return

    const typed = field.value
    capitalizePending(field)

    // Lúc này sự kiện input đã qua: báo lại cho React biết chữ vừa đổi
    if (field.value !== typed) field.dispatchEvent(new Event('input', { bubbles: true }))
  }, true)
}
