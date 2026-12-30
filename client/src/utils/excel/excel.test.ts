import { describe, expect, it } from 'vitest'
import { formatNumber } from './numberFormat'
import { parseCsv, readCsv } from './readCsv'
import { buildSheetTable, columnName, maxSheetRows, parseCellRef } from './sheetTable'


describe('định dạng số của Excel', () => {
  it('số, phần trăm, tiền', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3')
    expect(formatNumber(1234567.891, '#,##0.00')).toBe('1,234,567.89')
    expect(formatNumber(0.425, '0.0%')).toBe('42.5%')
    expect(formatNumber(-1500, '#,##0;[Red]-#,##0')).toBe('-1,500')
    expect(formatNumber(50000, '#,##0 "đ"')).toBe('50,000 đ')
    expect(formatNumber(50000, '#,##0\\ [$₫-42A]')).toBe('50,000 ₫')
    expect(formatNumber(8, '0.##')).toBe('8')
  })

  it('ngày giờ', () => {
    expect(formatNumber(46387, 'dd/mm/yyyy')).toBe('31/12/2026')
    expect(formatNumber(46387.5, 'dd/mm/yyyy h:mm')).toBe('31/12/2026 12:00')
    expect(formatNumber(0.75, 'h:mm')).toBe('18:00')
    expect(formatNumber(0, 'd/m/yyyy', true)).toBe('01/01/1904')
  })
})


describe('trang tính', () => {
  it('tên cột và địa chỉ ô', () => {
    expect([0, 25, 26, 701, 702].map(columnName)).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA'])
    expect(parseCellRef('AB12')).toEqual({ row: 11, column: 27 })
  })

  it('gộp ô, bỏ cột ẩn', () => {
    const table = buildSheetTable({
      name: 'Điểm',
      cells: new Map([['0:0', 'Bảng điểm'], ['1:0', 'a'], ['1:1', 'ẩn'], ['1:2', 'c']].map(([key, text]) => [key, { text, isNumber: false }])),
      merges: [{ top: 0, left: 0, bottom: 0, right: 2 }],
      hiddenRows: new Set(),
      hiddenColumns: new Set([1]),
      columnWidths: new Map(),
      isCut: false,
    })

    expect(table.columns.map((column) => column.name)).toEqual(['A', 'C'])
    expect(table.rows.map((row) => row.cells.map((cell) => cell.text))).toEqual([['Bảng điểm'], ['a', 'c']])
    expect(table.rows[0].cells[0].colSpan).toBe(2)
  })
})


describe('csv', () => {
  it('ngoặc kép, dấu chấm phẩy, xuống dòng trong ô', () => {
    expect(parseCsv('Mã,Tên\r\n0012,"Ấn, ""A""\nB"\r\n')).toEqual([['Mã', 'Tên'], ['0012', 'Ấn, "A"\nB']])
    expect(parseCsv('a;b\n1,5;2')).toEqual([['a', 'b'], ['1,5', '2']])
  })

  it('file quá dài thì cắt và báo', () => {
    const data = new TextEncoder().encode('x\n'.repeat(maxSheetRows + 5)).buffer as ArrayBuffer
    const [table] = readCsv(data)

    expect(table.rows).toHaveLength(maxSheetRows)
    expect(table.isCut).toBe(true)
  })
})
