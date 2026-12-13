type Cell = string | number | boolean | null | undefined

function escapeCell(value: Cell): string {
  let text = value === null || value === undefined ? '' : String(value)
  // Excel runs text that starts with these as a formula. Names and titles come from users, so make it plain text.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function toCsv<T>(rows: T[], columns: Record<string, (row: T) => Cell>): string {
  const names = Object.keys(columns)
  return [names.map(escapeCell), ...rows.map((row) => names.map((name) => escapeCell(columns[name](row))))]
    .map((line) => line.join(','))
    .join('\r\n')
}

/** Starts with a byte order mark, so Excel shows Bangla correctly. */
export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `stayspace-${name}-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
