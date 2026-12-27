import type { GradeItem } from '../types/tag'


/** Tổng phần trăm lệch chừng này vẫn coi là đủ 100 (ba cột 33.3 cộng lại chỉ được 99.9). */
const weightTolerance = 0.1

const maxScore = 10


export interface GradeSummary {
  totalWeight: number

  /** Các cột cộng lại đủ 100% chưa; chưa đủ thì chưa tính được điểm cần thi */
  hasFullWeight: boolean

  /** Trung bình các cột đã có điểm; null = chưa có điểm nào */
  currentAverage: number | null

  /** Các cột chưa có điểm */
  remainingItems: GradeItem[]

  /** Điểm cả môn nếu mọi cột còn lại được 10. Đã đủ điểm thì đây là điểm cả môn. */
  bestPossible: number

  /** Các cột còn lại cần trung bình bao nhiêu (đã làm tròn lên 0.1). Quá 10 = không tới được, 0 = chắc chắn đạt */
  neededScore: number | null
}


// Tính bằng số nguyên (40.25 → 4025) để không bị sai số kiểu 0.1 + 0.2 = 0.30000000000000004
const toUnits = (value: number) => Math.round(value * 100)

const sumOf = (items: GradeItem[], pick: (item: GradeItem) => number) =>
  items.reduce((total, item) => total + pick(item), 0)


export function summarizeGrades(items: GradeItem[], targetScore: number | null): GradeSummary {
  const scoredItems = items.filter((item) => item.score !== null)
  const remainingItems = items.filter((item) => item.score === null)

  const totalWeight = sumOf(items, (item) => toUnits(item.weight))
  const scoredWeight = sumOf(scoredItems, (item) => toUnits(item.weight))
  const remainingWeight = totalWeight - scoredWeight

  // Số điểm đã nắm chắc = tổng của (điểm × phần trăm)
  const earned = sumOf(scoredItems, (item) => toUnits(item.score ?? 0) * toUnits(item.weight))
  const bestEarned = earned + toUnits(maxScore) * remainingWeight

  const hasFullWeight = Math.abs(totalWeight - toUnits(100)) <= toUnits(weightTolerance)


  let neededScore: number | null = null

  if (targetScore !== null && hasFullWeight && remainingWeight > 0) {
    const missing = toUnits(targetScore) * totalWeight - earned

    // Làm tròn LÊN: báo 8.6 trong khi cần 8.66 thì thi đúng 8.6 vẫn thiếu
    neededScore = Math.max(Math.ceil(missing / (remainingWeight * 10)) / 10, 0)
  }


  return {
    totalWeight: totalWeight / 100,
    hasFullWeight,
    currentAverage: scoredWeight > 0 ? Math.round(earned / scoredWeight) / 100 : null,
    remainingItems,

    // Làm tròn XUỐNG: 7.996 không được hiện thành 8.0
    bestPossible: totalWeight > 0 ? Math.floor(bestEarned / totalWeight) / 100 : 0,
    neededScore,
  }
}


/** 7 → "7.0", 8.25 → "8.25" */
export function formatScore(score: number): string {
  return Number.isInteger(score) ? score.toFixed(1) : String(score)
}


export interface GradeVerdict {
  tone: 'neutral' | 'good' | 'bad'
  text: string
}


/** Một câu trả lời cho "môn này mình đang ở đâu, cần thi bao nhiêu". */
export function describeGrades(items: GradeItem[], targetScore: number | null): GradeVerdict {
  const summary = summarizeGrades(items, targetScore)
  const { remainingItems, bestPossible, neededScore } = summary

  if (!summary.hasFullWeight) {
    return {
      tone: 'neutral',
      text: `Tổng phần trăm đang là ${summary.totalWeight}%, cần đủ 100% mới tính được.`,
    }
  }


  // Đã có đủ điểm mọi cột
  if (remainingItems.length === 0) {
    const finalText = `Điểm cả môn: ${formatScore(bestPossible)}.`

    if (targetScore === null) return { tone: 'neutral', text: finalText }

    if (bestPossible >= targetScore) {
      return { tone: 'good', text: `${finalText} Đạt mục tiêu ${formatScore(targetScore)}.` }
    }

    const shortBy = (toUnits(targetScore) - toUnits(bestPossible)) / 100

    return { tone: 'bad', text: `${finalText} Còn thiếu ${formatScore(shortBy)} so với mục tiêu ${formatScore(targetScore)}.` }
  }


  if (targetScore === null || neededScore === null) {
    return { tone: 'neutral', text: 'Nhập điểm muốn đạt để biết cần thi bao nhiêu.' }
  }

  const target = formatScore(targetScore)

  if (neededScore > maxScore) {
    return { tone: 'bad', text: `Không còn tới được ${target}. Cao nhất có thể là ${formatScore(bestPossible)}.` }
  }

  if (neededScore === 0) {
    return { tone: 'good', text: `Chắc chắn được ${target}, kể cả khi các cột còn lại 0 điểm.` }
  }


  const names = remainingItems.map((item) => item.name || 'Cột chưa đặt tên').join(', ')
  const needed = formatScore(neededScore)

  return {
    tone: 'neutral',
    text:
      remainingItems.length === 1
        ? `${names} cần từ ${needed} để cả môn được ${target}.`
        : `${names} cần trung bình từ ${needed} để cả môn được ${target}.`,
  }
}
