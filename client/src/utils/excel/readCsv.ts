import { buildSheetTable, maxSheetColumns, maxSheetRows, type SheetTable } from './sheetTable'


/** Đọc .csv. Mọi ô giữ nguyên là chữ, để mã "0012" không thành số 12. */
export function readCsv(data: ArrayBuffer): SheetTable[] {
  const rows = parseCsv(decodeText(data))
  const cells = new Map<string, { text: string; isNumber: boolean }>()
  let isCut = rows.length > maxSheetRows

  rows.slice(0, maxSheetRows).forEach((row, rowIndex) => {
    isCut ||= row.length > maxSheetColumns

    row.slice(0, maxSheetColumns).forEach((text, column) => {
      cells.set(`${rowIndex}:${column}`, { text, isNumber: /^-?\d+([.,]\d+)?$/.test(text) })
    })
  })

  return [
    buildSheetTable({
      name: 'CSV',
      cells,
      merges: [],
      hiddenRows: new Set(),
      hiddenColumns: new Set(),
      columnWidths: new Map(),
      isCut,
    }),
  ]
}


/** Tách dòng và ô. Ô trong ngoặc kép được chứa dấu phẩy, xuống dòng, và "" nghĩa là một dấu ngoặc kép. */
export function parseCsv(text: string): string[][] {
  // Excel bản tiếng Việt hay dùng dấu chấm phẩy; xem dòng đầu dùng dấu nào nhiều hơn
  const firstLine = text.split(/\r?\n/, 1)[0]
  const separator = [',', ';', '\t'].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best,
  )

  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let isQuoted = false

  for (let index = 0; index < text.length; index++) {
    const character = text[index]

    if (isQuoted) {
      if (character !== '"') cell += character
      else if (text[index + 1] === '"') cell += text[++index]
      else isQuoted = false
    } else if (character === '"' && cell === '') {
      isQuoted = true
    } else if (character === separator) {
      row.push(cell)
      cell = ''
    } else if (character === '\n') {
      rows.push([...row, cell])
      row = []
      cell = ''
    } else if (character !== '\r') {
      cell += character
    }
  }

  if (cell !== '' || row.length > 0) {
    rows.push([...row, cell])
  }

  return rows
}


/** Thường là UTF-8; file từ Excel tiếng Việt đời cũ thì là windows-1258. */
function decodeText(data: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    return new TextDecoder('windows-1258').decode(data)
  }
}
