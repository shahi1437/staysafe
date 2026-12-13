import { useState } from 'react'
import toast from 'react-hot-toast'
import { Download } from 'lucide-react'
import { Button } from './Button'
import { downloadCsv, toCsv } from '../../lib/csv'

interface ExportButtonProps<T> {
  name: string
  /** The rows, or a function that loads them when the button is pressed. */
  rows: T[] | (() => Promise<T[]>)
  columns: Parameters<typeof toCsv<T>>[1]
}

export function ExportButton<T>({ name, rows, columns }: ExportButtonProps<T>) {
  const [busy, setBusy] = useState(false)

  async function save() {
    setBusy(true)
    try {
      const list = typeof rows === 'function' ? await rows() : rows
      downloadCsv(name, toCsv(list, columns))
    } catch {
      toast.error('Could not export the list')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant="secondary"
      size="sm"
      isLoading={busy}
      disabled={Array.isArray(rows) && rows.length === 0}
      onClick={() => void save()}
    >
      <Download className="h-4 w-4" /> CSV
    </Button>
  )
}
