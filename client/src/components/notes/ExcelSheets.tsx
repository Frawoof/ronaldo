import { useEffect, useState } from 'react'
import { readCsv } from '../../utils/excel/readCsv'
import { readXlsx } from '../../utils/excel/readXlsx'
import { maxSheetColumns, maxSheetRows, type SheetTable } from '../../utils/excel/sheetTable'
import { fileExtension } from '../../utils/noteFiles'
import { cannotOpenMessage, ViewerMessage } from './ViewerMessage'


/** Bảng tính .xlsx, .csv: mỗi trang tính một thẻ ở dưới đáy, tên cột và số dòng đứng yên khi cuộn. */
export default function ExcelSheets({ url, name, zoom }: { url: string; name: string; zoom: number }) {
  const [tables, setTables] = useState<SheetTable[] | null>(null)
  const [openIndex, setOpenIndex] = useState(0)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    let isCancelled = false

    const load = async () => {
      const response = await fetch(url)

      if (!response.ok) throw new Error(`Tải file lỗi ${response.status}`)

      const data = await response.arrayBuffer()
      const loaded = fileExtension(name) === 'csv' ? readCsv(data) : await readXlsx(data)

      if (!isCancelled) setTables(loaded)
    }

    load().catch(() => !isCancelled && setHasFailed(true))

    return () => {
      isCancelled = true
    }
  }, [url, name])


  if (hasFailed) return <ViewerMessage>{cannotOpenMessage}</ViewerMessage>

  if (!tables) return <ViewerMessage>Đang mở file...</ViewerMessage>

  const table = tables[openIndex]

  return (
    <div className="absolute inset-0 flex flex-col bg-white text-black">
      {/* key: đổi trang tính thì cuộn về đầu */}
      <div key={openIndex} data-sheet className="min-h-0 flex-1 overflow-auto">
        {table.rows.length === 0 ? (
          <p className="py-24 text-center text-slate-500">Trang tính này trống.</p>
        ) : (
          <SheetGrid table={table} zoom={zoom} />
        )}
      </div>

      {table.isCut && (
        <p className="bg-amber-100 px-3 py-1.5 text-center text-sm text-amber-900">
          File lớn, chỉ hiện {maxSheetRows} dòng và {maxSheetColumns} cột đầu. Tải về để xem hết.
        </p>
      )}

      {tables.length > 1 && (
        <div role="tablist" aria-label="Trang tính" className="flex shrink-0 gap-1 overflow-x-auto border-t border-slate-300 bg-slate-100 p-1.5">
          {tables.map((item, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === openIndex}
              onClick={() => setOpenIndex(index)}
              className={`h-9 shrink-0 rounded-lg px-3 text-sm ${
                index === openIndex ? 'bg-white font-semibold text-emerald-700 shadow' : 'text-slate-600 hover:bg-white/70'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}


const headerClass = 'sticky border border-slate-300 bg-slate-200 px-2 text-center text-xs font-normal text-slate-600'


function SheetGrid({ table, zoom }: { table: SheetTable; zoom: number }) {
  return (
    <table className="w-max border-separate border-spacing-0 text-sm" style={{ zoom }}>
      <thead>
        <tr>
          <th className={`${headerClass} left-0 top-0 z-20`} />

          {table.columns.map((column) => (
            <th key={column.name} className={`${headerClass} top-0 z-10 h-7`} style={{ minWidth: Math.min(column.width ?? 64, 384) }}>
              {column.name}
            </th>
          ))}
        </tr>
      </thead>

      <tbody>
        {table.rows.map((row) => (
          <tr key={row.number}>
            <th className={`${headerClass} left-0 z-10`}>{row.number}</th>

            {row.cells.map((cell) => (
              <td
                key={cell.column}
                colSpan={cell.colSpan}
                rowSpan={cell.rowSpan}
                className={`max-w-96 whitespace-pre-wrap break-words border border-slate-200 px-2 py-1 align-top ${
                  cell.isNumber ? 'text-right tabular-nums' : ''
                }`}
              >
                {cell.text}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
