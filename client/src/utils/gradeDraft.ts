import type { GradeItem, SaveGradesInput, Tag } from '../types/tag'


/** Bảng điểm đang gõ dở. Số giữ nguyên dạng chữ để gõ được "7." hay "7,5" giữa chừng. */
export interface GradeDraft {
  items: GradeDraftItem[]
  target: string
}


export interface GradeDraftItem {
  id: string
  name: string
  weight: string
  score: string
}


export interface ParsedGradeDraft {
  /** Các cột tính được ngay (đã có phần trăm hợp lệ), kể cả khi chưa đặt tên */
  items: GradeItem[]
  targetScore: number | null

  /** Ô nào đang sai: "<id cột>.weight", "<id cột>.score", "<id cột>.name", "target" */
  invalidFields: Set<string>

  /** Các câu báo lỗi, không lặp lại */
  messages: string[]
}


export function newGradeItem(name = '', weight = ''): GradeDraftItem {
  return { id: crypto.randomUUID(), name, weight, score: '' }
}


/** Bảng mẫu cho môn chưa có bảng điểm. */
export function starterGradeDraft(): GradeDraft {
  return { items: [newGradeItem('Giữa kỳ', '40'), newGradeItem('Cuối kỳ', '60')], target: '' }
}


export function toGradeDraft(tag: Tag): GradeDraft {
  const toText = (value: number | null) => (value === null ? '' : String(value))

  return {
    items: tag.grades.map((item) => ({
      id: item.id,
      name: item.name,
      weight: toText(item.weight),
      score: toText(item.score),
    })),
    target: toText(tag.targetScore),
  }
}


/** "7,5" và "7.5" đều là 7.5. Trống = null, không phải số = NaN. */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')

  if (trimmed === '') return null

  return /^\d*\.?\d*$/.test(trimmed) && trimmed !== '.' ? Number(trimmed) : NaN
}


const isBlankRow = (item: GradeDraftItem) => !item.name.trim() && !item.weight.trim() && !item.score.trim()


export function parseGradeDraft(draft: GradeDraft): ParsedGradeDraft {
  const items: GradeItem[] = []
  const invalidFields = new Set<string>()
  const messages = new Set<string>()

  const reject = (field: string, message: string) => {
    invalidFields.add(field)
    messages.add(message)
  }

  const parseScore = (text: string, field: string, message: string): number | null => {
    const score = parseDecimal(text)

    // Viết ngược để NaN cũng bị bắt
    if (score !== null && !(score >= 0 && score <= 10)) {
      reject(field, message)
      return null
    }

    return score
  }


  // Dòng trống hoàn toàn thì bỏ qua, lúc lưu cũng không gửi đi
  for (const item of draft.items.filter((row) => !isBlankRow(row))) {
    const weight = parseDecimal(item.weight)
    const score = parseScore(item.score, `${item.id}.score`, 'Điểm phải từ 0 đến 10.')

    if (!item.name.trim()) {
      reject(`${item.id}.name`, 'Mỗi cột điểm cần có tên.')
    }

    if (weight === null || !(weight > 0 && weight <= 100)) {
      reject(`${item.id}.weight`, 'Phần trăm phải lớn hơn 0 và không quá 100.')
      continue
    }

    items.push({ id: item.id, name: item.name.trim(), weight, score })
  }

  const targetScore = parseScore(draft.target, 'target', 'Điểm muốn đạt phải từ 0 đến 10.')

  return { items, targetScore, invalidFields, messages: [...messages] }
}


export function toSaveInput(parsed: ParsedGradeDraft): SaveGradesInput {
  return {
    grades: parsed.items,

    // Xóa hết cột = xóa cả bảng điểm
    targetScore: parsed.items.length > 0 ? parsed.targetScore : null,
  }
}
