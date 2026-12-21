// Tách một dòng gõ nhanh thành deadline, ví dụ:
//   "nộp báo cáo CSDL thứ 6 9h #csdl gấp"
//   → tên "nộp báo cáo CSDL", hạn thứ Sáu tới 09:00, tag CSDL, ưu tiên cao
//
// Cách làm: chuyển câu sang dạng không dấu, chữ thường (giữ nguyên độ dài để vị trí
// từng ký tự khớp với câu gốc), dò từng mẫu. Phần nào đã nhận ra thì cắt khỏi tên.

import type { DeadlineKind, Priority, Recurrence } from '../types/deadline'
import type { Tag } from '../types/tag'


export interface QuickAddResult {
  title: string

  /** null = không nhận ra ngày giờ nào */
  dueAt: Date | null

  priority: Priority
  kind: DeadlineKind
  tagId: string | null
  recurrence: Recurrence

  /** Link https đầu tiên trong câu, tách ra thành link đính kèm */
  link: string | null
}


// ---------- Bảng tra ----------

/** Thứ trong tuần theo kiểu Date.getDay(): Chủ nhật = 0, thứ Hai = 1, ..., thứ Bảy = 6 */
const weekdayByWord: Record<string, number> = {
  '2': 1, hai: 1,
  '3': 2, ba: 2,
  '4': 3, tu: 3,
  '5': 4, nam: 4,
  '6': 5, sau: 5,
  '7': 6, bay: 6,
}

/** Giờ mặc định khi chỉ nói buổi, ví dụ "tối nay" */
const defaultHourByPeriod: Record<string, number> = {
  sang: 9,
  trua: 12,
  chieu: 15,
  toi: 20,
  dem: 22,
}

/** Từ nối thường đứng trước ngày giờ, bỏ đi nếu bị bỏ lơ lửng ở đầu/cuối tên */
const connectorWords = ['vao luc', 'han chot', 'toi da', 'luc', 'vao', 'truoc', 'han', 'deadline', 'ngay', 'cho', 'nop truoc', 'link', 'tai', 'o']

/** Từ khóa cho biết đây là bài kiểm tra / thi */
const examPattern = /(?<![\p{L}\p{N}])(?:kiem tra|thi|kt|giua ky|cuoi ky|quiz|test|van dap)(?![\p{L}\p{N}])/u

const endOfDayHour = 23
const endOfDayMinute = 59


// Ranh giới từ: trước/sau không phải chữ hoặc số
const wordStart = '(?<![\\p{L}\\p{N}])'
const wordEnd = '(?![\\p{L}\\p{N}])'

const weekdayPattern = `(?:thu\\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)|t([2-7])|(chu\\s*nhat|cn))`
const periodPattern = '(sang|trua|chieu|toi|dem)'


// ---------- Chuẩn hóa ----------

/**
 * "Thứ Sáu" → "thu sau". Mỗi ký tự gốc thành đúng một ký tự,
 * nên vị trí tìm được trong chuỗi chuẩn hóa dùng luôn cho chuỗi gốc.
 */
export function toSearchable(text: string): string {
  return Array.from(text)
    .map((character) => {
      const lower = character.toLowerCase()

      if (lower === 'đ') return 'd'

      const withoutMarks = lower.normalize('NFD').replace(/\p{M}/gu, '')

      return withoutMarks.length === 1 ? withoutMarks : lower
    })
    .join('')
}


// ---------- Bộ dò ----------

interface Match {
  groups: (string | undefined)[]
  start: number
  end: number
}


/**
 * Dò lần lượt các mẫu trên câu, ghi nhớ những đoạn đã dùng để không dò trùng.
 */
class Scanner {
  readonly original: string

  private readonly searchable: string

  private readonly usedRanges: { start: number; end: number }[] = []


  constructor(text: string) {
    this.original = text
    this.searchable = toSearchable(text)
  }


  /**
   * Tìm lần khớp đầu tiên chưa bị dùng mà `accept` đồng ý, đánh dấu đã dùng và trả về.
   */
  take(pattern: string, accept: (match: Match) => boolean = () => true): Match | null {
    const regex = new RegExp(pattern, 'gu')

    for (const found of this.searchable.matchAll(regex)) {
      const start = found.index
      const end = start + found[0].length

      const match: Match = { groups: found.slice(1), start, end }

      if (!this.overlapsUsed(start, end) && accept(match)) {
        this.usedRanges.push({ start, end })
        return match
      }
    }

    return null
  }


  /** Phần câu còn lại sau khi cắt các đoạn đã dùng. */
  remainingText(): string {
    let result = ''
    let cursor = 0

    const sortedRanges = [...this.usedRanges].sort((first, second) => first.start - second.start)

    for (const range of sortedRanges) {
      result += this.original.slice(cursor, range.start) + ' '
      cursor = range.end
    }

    return result + this.original.slice(cursor)
  }


  private overlapsUsed(start: number, end: number): boolean {
    return this.usedRanges.some((range) => start < range.end && end > range.start)
  }
}


// ---------- Hàm chính ----------

export function parseQuickAdd(input: string, now: Date, tags: Tag[]): QuickAddResult {
  const scanner = new Scanner(input)

  let recurrence: Recurrence = 'none'
  let priority: Priority = 'normal'
  let tagId: string | null = null

  let explicitDate: Date | null = null
  let dayOffset: number | null = null
  let weekday: number | null = null
  let isNextWeek = false

  let hour: number | null = null
  let minute = 0
  let period: string | null = null


  // 0. Link https: tách ra TRƯỚC, vì trong link hay có số dễ bị hiểu nhầm thành ngày giờ
  const linkMatch = scanner.take('https://[^\\s<>"\']+')
  const link = linkMatch ? input.slice(linkMatch.start, linkMatch.end).replace(/[.,;)]+$/, '') : null


  // 1. Lặp lại: "mỗi thứ 2" (lặp hằng tuần vào thứ Hai), "hằng tuần", "mỗi tháng"
  const everyWeekday = scanner.take(`${wordStart}moi\\s+${weekdayPattern}${wordEnd}`)

  if (everyWeekday) {
    recurrence = 'weekly'
    weekday = readWeekday(everyWeekday.groups)
  } else if (scanner.take(`${wordStart}(?:hang|moi)\\s+tuan${wordEnd}`)) {
    recurrence = 'weekly'
  } else if (scanner.take(`${wordStart}(?:hang|moi)\\s+ngay${wordEnd}`)) {
    recurrence = 'daily'
  }

  if (scanner.take(`${wordStart}(?:hang|moi)\\s+thang${wordEnd}`)) {
    recurrence = 'monthly'
  }


  // 2. Ưu tiên cao: "gấp", "quan trọng", "!"
  if (scanner.take(`${wordStart}(?:gap|quan\\s+trong)${wordEnd}`) || scanner.take('!+')) {
    priority = 'high'
  }


  // 3. Tag: "#csdl" khớp với tag có tên chứa "csdl" (không phân biệt dấu, hoa thường, khoảng trắng)
  scanner.take('#([\\p{L}\\p{N}_-]+)', (match) => {
    const tag = findTag(tags, match.groups[0] ?? '')

    if (tag) {
      tagId = tag.id
    }

    return tag !== null
  })


  // 4. Ngày cụ thể: "25/12", "25/12/2026", "ngày 25"
  scanner.take(`${wordStart}(\\d{1,2})[/.-](\\d{1,2})(?:[/.-](\\d{2,4}))?${wordEnd}`, (match) => {
    explicitDate = buildDate(now, Number(match.groups[0]), Number(match.groups[1]), match.groups[2])
    return explicitDate !== null
  })

  if (!explicitDate) {
    scanner.take(`${wordStart}ngay\\s+(\\d{1,2})${wordEnd}`, (match) => {
      explicitDate = buildDayOfMonth(now, Number(match.groups[0]))
      return explicitDate !== null
    })
  }


  // 5. Buổi + ngày: "tối nay", "sáng mai"
  const periodWithDay = scanner.take(`${wordStart}${periodPattern}\\s+(nay|mai)${wordEnd}`)

  if (periodWithDay) {
    period = periodWithDay.groups[0] ?? null
    dayOffset = periodWithDay.groups[1] === 'mai' ? 1 : 0
  }


  // 6. Ngày tương đối: "hôm nay", "ngày mai", "mai", "ngày kia", "mốt"
  if (dayOffset === null && !explicitDate) {
    if (scanner.take(`${wordStart}(?:hom\\s*nay|hnay)${wordEnd}`)) {
      dayOffset = 0
    } else if (scanner.take(`${wordStart}(?:ngay\\s+)?mai${wordEnd}`)) {
      dayOffset = 1
    } else if (
      scanner.take(`${wordStart}ngay\\s+(?:kia|mot)${wordEnd}`) ||
      // "mốt" phải có dấu, để không nhầm với "một"
      scanner.take(`${wordStart}mot${wordEnd}`, (match) => input.slice(match.start, match.end).toLowerCase() === 'mốt')
    ) {
      dayOffset = 2
    }
  }


  // 7. Thứ trong tuần: "thứ 6", "t6", "chủ nhật", "thứ 2 tuần sau"
  if (weekday === null && dayOffset === null && !explicitDate) {
    const weekdayMatch = scanner.take(`${wordStart}${weekdayPattern}(?:\\s+(tuan\\s+(?:sau|toi)))?${wordEnd}`)

    if (weekdayMatch) {
      weekday = readWeekday(weekdayMatch.groups)
      isNextWeek = Boolean(weekdayMatch.groups[3])
    } else if (scanner.take(`${wordStart}tuan\\s+(?:sau|toi)${wordEnd}`)) {
      dayOffset = 7
    }
  }


  // 8. Giờ: "9h", "9h30", "21:00", "9 giờ tối", "9g"
  const timeMatch = scanner.take(
    `${wordStart}(\\d{1,2})\\s*(?:h|g|gio|:)\\s*(\\d{1,2})?(?:\\s*(?:p|phut))?(?:\\s+${periodPattern})?${wordEnd}`,
    (match) => isValidTime(match.groups[0], match.groups[1]),
  )

  if (timeMatch) {
    hour = Number(timeMatch.groups[0])
    minute = Number(timeMatch.groups[1] ?? 0)
    period = timeMatch.groups[2] ?? period
  } else {
    // "9 tối", "8 sáng"
    const hourWithPeriod = scanner.take(`${wordStart}(\\d{1,2})\\s+${periodPattern}${wordEnd}`, (match) =>
      isValidTime(match.groups[0], undefined),
    )

    if (hourWithPeriod) {
      hour = Number(hourWithPeriod.groups[0])
      period = hourWithPeriod.groups[1] ?? null
    }
  }

  if (hour === null && period) {
    hour = defaultHourByPeriod[period]
  } else if (hour !== null && period && ['chieu', 'toi', 'dem'].includes(period) && hour < 12) {
    hour += 12
  }


  // Bài kiểm tra: chỉ nhận ra, KHÔNG cắt chữ khỏi tên ("Thi giữa kỳ" vẫn giữ nguyên)
  const kind: DeadlineKind = examPattern.test(toSearchable(input)) ? 'exam' : 'assignment'


  const dueAt = resolveDueAt({ now, explicitDate, dayOffset, weekday, isNextWeek, hour, minute })

  return {
    title: cleanTitle(scanner.remainingText()),
    dueAt,
    priority,
    kind,
    tagId,
    recurrence,
    link,
  }
}


// ---------- Tính ngày giờ ----------

interface DueAtParts {
  now: Date
  explicitDate: Date | null
  dayOffset: number | null
  weekday: number | null
  isNextWeek: boolean
  hour: number | null
  minute: number
}


function resolveDueAt({ now, explicitDate, dayOffset, weekday, isNextWeek, hour, minute }: DueAtParts): Date | null {
  const hasTime = hour !== null
  const finalHour = hour ?? endOfDayHour
  const finalMinute = hasTime ? minute : endOfDayMinute

  const atTime = (day: Date) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), finalHour, finalMinute)

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())


  if (explicitDate) {
    return atTime(explicitDate)
  }

  if (dayOffset !== null) {
    return atTime(addDays(today, dayOffset))
  }

  if (weekday !== null) {
    if (isNextWeek) {
      // Tuần bắt đầu từ thứ Hai: tìm thứ Hai tuần sau rồi cộng thêm
      const daysSinceMonday = (today.getDay() + 6) % 7
      const nextMonday = addDays(today, 7 - daysSinceMonday)

      return atTime(addDays(nextMonday, (weekday + 6) % 7))
    }

    // Thứ đó gần nhất sắp tới; nếu là hôm nay mà giờ đã qua thì sang tuần sau
    const daysAhead = (weekday - today.getDay() + 7) % 7
    const candidate = atTime(addDays(today, daysAhead))

    return candidate > now ? candidate : atTime(addDays(today, daysAhead + 7))
  }

  if (hasTime) {
    // Chỉ có giờ: hôm nay, giờ đã qua thì ngày mai
    const candidate = atTime(today)

    return candidate > now ? candidate : atTime(addDays(today, 1))
  }

  return null
}


/** "25/12" chưa có năm: năm nay, nếu đã qua thì năm sau. */
function buildDate(now: Date, day: number, month: number, rawYear: string | undefined): Date | null {
  let year = now.getFullYear()

  if (rawYear) {
    year = Number(rawYear)
    year = year < 100 ? 2000 + year : year
  }

  const date = new Date(year, month - 1, day)
  const isRealDate = date.getDate() === day && date.getMonth() === month - 1

  if (!isRealDate) {
    return null
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())

  if (!rawYear && date < startOfToday) {
    return new Date(year + 1, month - 1, day)
  }

  return date
}


/** "ngày 25": tháng này, nếu đã qua thì tháng sau. */
function buildDayOfMonth(now: Date, day: number): Date | null {
  if (day < 1 || day > 31) {
    return null
  }

  const thisMonth = new Date(now.getFullYear(), now.getMonth(), day)

  if (thisMonth.getDate() === day && thisMonth.getDate() >= now.getDate()) {
    return thisMonth
  }

  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, day)

  return nextMonth.getDate() === day ? nextMonth : null
}


function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}


function isValidTime(rawHour: string | undefined, rawMinute: string | undefined): boolean {
  const hour = Number(rawHour)
  const minute = Number(rawMinute ?? 0)

  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59
}


/** Nhóm 0–2: thứ dạng "thu X", nhóm 1: "tX", nhóm 2: "chủ nhật" */
function readWeekday(groups: (string | undefined)[]): number {
  if (groups[2]) {
    return 0
  }

  const word = (groups[0] ?? groups[1] ?? '').replace(/\s/g, '')

  return weekdayByWord[word] ?? 0
}


function findTag(tags: Tag[], rawToken: string): Tag | null {
  const token = toSearchable(rawToken).replace(/[-_\s]/g, '')

  if (token.length < 2) {
    return null
  }

  const compact = (name: string) => toSearchable(name).replace(/\s/g, '')

  return (
    tags.find((tag) => compact(tag.name) === token) ??
    tags.find((tag) => compact(tag.name).startsWith(token)) ??
    tags.find((tag) => token.length >= 3 && compact(tag.name).includes(token)) ??
    null
  )
}


// ---------- Làm gọn tên ----------

function cleanTitle(text: string): string {
  let title = text.replace(/\s+/g, ' ').trim()

  // Bỏ dần các từ nối bị bỏ lơ lửng ở cuối, ví dụ "nộp bài lúc" → "nộp bài"
  let changed = true

  while (changed) {
    changed = false

    for (const connector of connectorWords) {
      const searchable = toSearchable(title)

      if (searchable.endsWith(` ${connector}`) || searchable === connector) {
        title = title.slice(0, title.length - connector.length).trim()
        changed = true
      }
    }
  }

  return title.replace(/[,;:\-–]+$/, '').trim()
}
