// Excel lưu ngày, phần trăm, tiền... đều là số, kèm một "mã định dạng" như "dd/mm/yyyy" hay "0.0%".
// Ở đây chỉ hỗ trợ các mã hay gặp; mã lạ thì hiện số bình thường.


/** Các mã có sẵn của Excel, không ghi trong file */
export const builtInFormats: Record<number, string> = {
  1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%',
  14: 'dd/mm/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy',
  18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'dd/mm/yyyy h:mm',
  37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 45: 'mm:ss', 46: 'h:mm:ss', 47: 'mm:ss',
}

const millisecondsPerDay = 86_400_000


export function formatNumber(value: number, formatCode = '', uses1904Dates = false): string {
  // Phần đầu dành cho số dương; bỏ [Red], [$₫-42A] → ₫, và các ký tự căn lề "_x", "*x"
  const code = formatCode
    .split(';')[0]
    .replace(/\[\$([^\]-]*)[^\]]*\]/g, '"$1"')
    .replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '')
    .replace(/[_*]./g, '')

  const codeWithoutText = code.replace(/"[^"]*"|\\./g, '')

  if (/[dyhs]|m{1,5}/i.test(codeWithoutText) && !/general/i.test(codeWithoutText)) {
    return formatDate(value, codeWithoutText, uses1904Dates)
  }

  const digits = /[#0?][#0?,.]*/.exec(codeWithoutText)?.[0]

  if (!digits) {
    // Kiểu "General": bỏ sai số nhị phân (0.1 + 0.2)
    return String(Number(value.toPrecision(11)))
  }

  const isPercent = codeWithoutText.includes('%')
  const decimals = digits.split('.')[1] ?? ''

  const text = Math.abs(isPercent ? value * 100 : value).toLocaleString('en-US', {
    minimumFractionDigits: decimals.replace(/[^0]/g, '').length,
    maximumFractionDigits: decimals.replace(/[^#0?]/g, '').length,
    useGrouping: digits.includes(','),
  })

  // Giữ lại chữ quanh số, ví dụ: #,##0 "đ"
  const plainCode = code.replace(/"([^"]*)"|\\(.)/g, (_, quoted?: string, escaped?: string) => quoted ?? escaped ?? '')

  return (value < 0 ? '-' : '') + plainCode.replace(digits, () => text).trim()
}


function formatDate(value: number, code: string, uses1904Dates: boolean): string {
  // Ngày 0 của Excel là 30/12/1899 (hoặc 01/01/1904 với file từ máy Mac đời cũ)
  const epoch = uses1904Dates ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30)
  const date = new Date(epoch + Math.round(value * millisecondsPerDay))

  if (Number.isNaN(date.getTime())) return String(value)

  const pad = (part: number) => String(part).padStart(2, '0')

  const day = `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`
  const time = `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}${/s/i.test(code) ? `:${pad(date.getUTCSeconds())}` : ''}`

  const hasTime = /[hs]/i.test(code)
  const hasDay = /[dy]/i.test(code) || !hasTime

  return [hasDay && day, hasTime && time].filter(Boolean).join(' ')
}
