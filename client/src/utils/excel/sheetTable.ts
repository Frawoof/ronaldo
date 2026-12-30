/** Hiện nhiều hơn mức này thì trình duyệt bắt đầu chậm */
export const maxSheetRows = 1000
export const maxSheetColumns = 100


export interface SheetCell {
  column: number
  text: string
  isNumber: boolean
  colSpan?: number
  rowSpan?: number
}

/** Một trang tính đã sẵn sàng để vẽ thành bảng */
export interface SheetTable {
  name: string
  columns: { name: string; width: number | undefined }[]
  rows: { number: number; cells: SheetCell[] }[]

  /** Còn dòng hoặc cột không hiện */
  isCut: boolean
}

/** Vùng ô, tính từ 0, gồm cả hai đầu */
export interface CellRange {
  top: number
  left: number
  bottom: number
  right: number
}

/** Nội dung thô của trang tính. Khóa của `cells` là "dòng:cột". */
export interface RawSheet {
  name: string
  cells: Map<string, { text: string; isNumber: boolean }>
  merges: CellRange[]
  hiddenRows: Set<number>
  hiddenColumns: Set<number>
  columnWidths: Map<number, number>
  isCut: boolean
}


/** 0 → "A", 26 → "AA" */
export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26))

  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter
}


/** "C12" → { row: 11, column: 2 } */
export function parseCellRef(ref: string): { row: number; column: number } {
  const [, letters = 'A', digits = '1'] = /^\$?([A-Z]+)\$?(\d+)/.exec(ref) ?? []
  const column = [...letters].reduce((total, letter) => total * 26 + letter.charCodeAt(0) - 64, 0) - 1

  return { row: Number(digits) - 1, column }
}


/** Xếp các ô thành dòng, cột: bỏ phần bị ẩn, gộp ô như trong file. */
export function buildSheetTable(sheet: RawSheet): SheetTable {
  let lastRow = -1
  let lastColumn = -1

  for (const key of sheet.cells.keys()) {
    const [row, column] = key.split(':').map(Number)
    lastRow = Math.max(lastRow, row)
    lastColumn = Math.max(lastColumn, column)
  }

  const rows = visibleIndexes(lastRow, sheet.hiddenRows)
  const columns = visibleIndexes(lastColumn, sheet.hiddenColumns)

  // Ô đầu của vùng gộp mang chữ và độ rộng, các ô còn lại trong vùng thì bỏ
  const mergeStarts = new Map<string, { source: string; colSpan: number; rowSpan: number }>()
  const covered = new Set<string>()

  for (const merge of sheet.merges) {
    const mergedRows = rows.filter((row) => row >= merge.top && row <= merge.bottom)
    const mergedColumns = columns.filter((column) => column >= merge.left && column <= merge.right)

    if (mergedRows.length === 0 || mergedColumns.length === 0) continue

    for (const row of mergedRows) {
      for (const column of mergedColumns) covered.add(`${row}:${column}`)
    }

    const startKey = `${mergedRows[0]}:${mergedColumns[0]}`

    covered.delete(startKey)
    mergeStarts.set(startKey, {
      source: `${merge.top}:${merge.left}`,
      colSpan: mergedColumns.length,
      rowSpan: mergedRows.length,
    })
  }

  return {
    name: sheet.name,
    isCut: sheet.isCut,
    columns: columns.map((column) => ({ name: columnName(column), width: sheet.columnWidths.get(column) })),

    rows: rows.map((row) => ({
      number: row + 1,
      cells: columns
        .filter((column) => !covered.has(`${row}:${column}`))
        .map((column) => {
          const merge = mergeStarts.get(`${row}:${column}`)
          const cell = sheet.cells.get(merge?.source ?? `${row}:${column}`)

          return {
            column,
            text: cell?.text ?? '',
            isNumber: cell?.isNumber ?? false,
            colSpan: merge?.colSpan,
            rowSpan: merge?.rowSpan,
          }
        }),
    })),
  }
}


function visibleIndexes(last: number, hidden: Set<number>): number[] {
  return Array.from({ length: last + 1 }, (_, index) => index).filter((index) => !hidden.has(index))
}
