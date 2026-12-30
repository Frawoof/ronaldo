import JSZip from 'jszip'
import { builtInFormats, formatNumber } from './numberFormat'
import {
  buildSheetTable,
  maxSheetColumns,
  maxSheetRows,
  parseCellRef,
  type CellRange,
  type RawSheet,
  type SheetTable,
} from './sheetTable'


// File .xlsx là một file zip chứa các file XML:
//   xl/workbook.xml       danh sách trang tính
//   xl/sharedStrings.xml  chữ dùng chung, ô chỉ ghi số thứ tự
//   xl/styles.xml         mã định dạng số của từng kiểu ô
//   xl/worksheets/*.xml   nội dung từng trang tính


/** Các phần dùng chung cho mọi trang tính */
interface SharedParts {
  strings: string[]

  /** Mã định dạng theo số kiểu ô (thuộc tính "s" của ô) */
  formatCodes: string[]
  uses1904Dates: boolean
}


/** Đọc .xlsx. Công thức lấy kết quả đã lưu sẵn trong file, không tính lại. */
export async function readXlsx(data: ArrayBuffer): Promise<SheetTable[]> {
  const zip = await JSZip.loadAsync(data)

  const readXml = async (path: string): Promise<Document | null> => {
    const text = await zip.file(path)?.async('string')

    return text ? new DOMParser().parseFromString(text, 'application/xml') : null
  }

  const workbook = await readXml('xl/workbook.xml')

  if (!workbook) {
    throw new Error('Không phải file Excel.')
  }

  const relations = await readXml('xl/_rels/workbook.xml.rels')
  const pathById = new Map(
    find(relations, 'Relationship').map((item) => [item.getAttribute('Id'), toZipPath(item.getAttribute('Target') ?? '')]),
  )

  const parts: SharedParts = {
    strings: find(await readXml('xl/sharedStrings.xml'), 'si').map(readRichText),
    formatCodes: readFormatCodes(await readXml('xl/styles.xml')),
    uses1904Dates: isOn(find(workbook, 'workbookPr')[0]?.getAttribute('date1904')),
  }

  const tables: SheetTable[] = []

  for (const sheet of find(workbook, 'sheet')) {
    const isHidden = (sheet.getAttribute('state') ?? 'visible') !== 'visible'
    const relationId = [...sheet.attributes].find((attribute) => attribute.localName === 'id' && attribute.prefix)?.value
    const xml = isHidden ? null : await readXml(pathById.get(relationId ?? '') ?? '')

    // Trang chỉ có biểu đồ thì không có sheetData
    if (xml && find(xml, 'sheetData').length > 0) {
      tables.push(buildSheetTable(readSheet(sheet.getAttribute('name') ?? '', xml, parts)))
    }
  }

  if (tables.length === 0) {
    throw new Error('Không có trang tính nào.')
  }

  return tables
}


function readSheet(name: string, xml: Document, parts: SharedParts): RawSheet {
  const sheet: RawSheet = {
    name,
    cells: new Map(),
    merges: find(xml, 'mergeCell').map((item) => parseRange(item.getAttribute('ref') ?? '')),
    hiddenRows: new Set(),
    hiddenColumns: new Set(),
    columnWidths: new Map(),
    isCut: false,
  }

  for (const item of find(xml, 'col')) {
    const last = Math.min(Number(item.getAttribute('max')), maxSheetColumns)

    for (let column = Number(item.getAttribute('min')) - 1; column < last; column++) {
      if (isOn(item.getAttribute('hidden'))) sheet.hiddenColumns.add(column)

      // Excel tính bề rộng theo số ký tự, mỗi ký tự khoảng 7px
      if (item.hasAttribute('width')) sheet.columnWidths.set(column, Math.round(Number(item.getAttribute('width')) * 7 + 5))
    }
  }

  let nextRow = 0

  for (const rowElement of find(xml, 'row')) {
    const row = rowElement.hasAttribute('r') ? Number(rowElement.getAttribute('r')) - 1 : nextRow
    nextRow = row + 1

    if (isOn(rowElement.getAttribute('hidden'))) sheet.hiddenRows.add(row)

    let nextColumn = 0

    for (const cellElement of rowElement.children) {
      const ref = cellElement.getAttribute('r')
      const column = ref ? parseCellRef(ref).column : nextColumn
      nextColumn = column + 1

      const cell = readCell(cellElement, parts)

      if (cell.text === '') continue

      if (row >= maxSheetRows || column >= maxSheetColumns) {
        sheet.isCut = true
      } else {
        sheet.cells.set(`${row}:${column}`, cell)
      }
    }

    if (row >= maxSheetRows && sheet.isCut) break
  }

  return sheet
}


function readCell(cell: Element, parts: SharedParts): { text: string; isNumber: boolean } {
  const type = cell.getAttribute('t') ?? 'n'
  const value = find(cell, 'v')[0]?.textContent ?? ''

  switch (type) {
    case 's':
      return { text: parts.strings[Number(value)] ?? '', isNumber: false }

    case 'inlineStr':
      return { text: readRichText(cell), isNumber: false }

    case 'b':
      return { text: value === '1' ? 'TRUE' : 'FALSE', isNumber: false }

    case 'n':
      if (value === '' || Number.isNaN(Number(value))) return { text: value, isNumber: false }

      return {
        text: formatNumber(Number(value), parts.formatCodes[Number(cell.getAttribute('s') ?? 0)], parts.uses1904Dates),
        isNumber: true,
      }

    // "str" (chữ từ công thức), "e" (lỗi như #DIV/0!), "d" (ngày dạng chữ)
    default:
      return { text: value, isNumber: false }
  }
}


function readFormatCodes(styles: Document | null): string[] {
  const customFormats = new Map(
    find(styles, 'numFmt').map((item) => [Number(item.getAttribute('numFmtId')), item.getAttribute('formatCode') ?? '']),
  )

  return find(find(styles, 'cellXfs')[0], 'xf').map((item) => {
    const id = Number(item.getAttribute('numFmtId') ?? 0)

    return customFormats.get(id) ?? builtInFormats[id] ?? ''
  })
}


/** Chữ có thể bị chia thành nhiều đoạn in đậm, màu...; bỏ phần phiên âm (rPh) của file tiếng Nhật. */
function readRichText(element: Element): string {
  return find(element, 't')
    .filter((item) => item.parentElement?.localName !== 'rPh')
    .map((item) => item.textContent)
    .join('')
}


// ---------- Hàm nhỏ ----------

/** Tìm theo tên thẻ, bỏ qua tiền tố (có phần mềm ghi <x:row> thay cho <row>) */
function find(parent: Document | Element | null | undefined, name: string): Element[] {
  return parent ? [...parent.getElementsByTagNameNS('*', name)] : []
}


const isOn = (value: string | null | undefined) => value === '1' || value === 'true'


/** Đường dẫn trong file có thể là "worksheets/sheet1.xml" hoặc "/xl/worksheets/sheet1.xml" */
const toZipPath = (target: string) => (target.startsWith('/') ? target.slice(1) : `xl/${target}`)


function parseRange(ref: string): CellRange {
  const [start, end = start] = ref.split(':')
  const first = parseCellRef(start)
  const last = parseCellRef(end)

  return { top: first.row, left: first.column, bottom: last.row, right: last.column }
}
