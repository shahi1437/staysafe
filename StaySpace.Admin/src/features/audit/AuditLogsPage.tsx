import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Search } from 'lucide-react'
import { Table } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import { Input } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import apiClient from '../../lib/apiClient'
import type { AuditLog, PagedResult } from '../../types/admin.types'

const actionBadgeMap: Record<string, 'success' | 'danger' | 'indigo' | 'warning' | 'neutral'> = {
  KYC_VERIFIED: 'success', PROPERTY_APPROVED: 'success',
  KYC_REJECTED: 'danger', PROPERTY_FLAGGED: 'warning',
  PLAN_UPDATED: 'indigo', ADMIN_LOGIN: 'neutral',
}

const PAGE_SIZE = 5

async function fetchLogs(page: number, search: string, from: string, to: string): Promise<PagedResult<AuditLog>> {
  try {
    const res = await apiClient.get('/admin/audit-logs', { params: { page, pageSize: PAGE_SIZE, search, from, to } })
    const d = res.data?.data ?? res.data
    if (d && d.items) return d
    return { items: Array.isArray(d) ? d : [], totalCount: (d?.items || d || []).length, pageNumber: page, pageSize: PAGE_SIZE, totalPages: 1 }
  } catch {
    return { items: [], totalCount: 0, pageNumber: page, pageSize: PAGE_SIZE, totalPages: 0 }
  }
}

/** Every page that matches the filters, up to 5,000 rows. */
async function fetchAllLogs(filters: { search: string; from: string; to: string }): Promise<AuditLog[]> {
  const rows: AuditLog[] = []
  for (let page = 1; page <= 50; page++) {
    const res = await apiClient.get('/admin/audit-logs', { params: { page, pageSize: 100, ...filters } })
    const result = res.data?.data ?? res.data
    rows.push(...(result?.items ?? []))
    if (page >= (result?.totalPages ?? 1)) break
  }
  return rows
}

export default function AuditLogsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [applied, setApplied] = useState({ search: '', from: '', to: '' })

  const { data = { items: [], totalCount: 0, pageNumber: 1, pageSize: PAGE_SIZE, totalPages: 0 }, isLoading } = useQuery({
    queryKey: ['audit-logs', page, applied],
    queryFn: () => fetchLogs(page, applied.search, applied.from, applied.to),
  })

  function applyFilters() { setApplied({ search, from, to }); setPage(1) }

  const columns = [
    { key: 'action', label: 'Action', render: (r: AuditLog) => <Badge variant={actionBadgeMap[r.action] ?? 'neutral'}>{r.action}</Badge> },
    { key: 'performedBy', label: 'Performed By' },
    { key: 'target', label: 'Target', render: (r: AuditLog) => <span className="text-xs">{r.targetType}: {r.targetId}</span> },
    { key: 'timestamp', label: 'Timestamp', render: (r: AuditLog) => format(new Date(r.timestamp), 'dd MMM yyyy, HH:mm') },
    { key: 'details', label: 'Details', render: (r: AuditLog) => <span className="max-w-xs truncate block">{r.details}</span> },
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Audit Logs</h1>
        <ExportButton
          name="audit-logs"
          rows={() => fetchAllLogs(applied)}
          columns={{
            Time: (l) => l.timestamp,
            Action: (l) => l.action,
            'Performed by': (l) => l.performedBy,
            'Target type': (l) => l.targetType,
            Target: (l) => l.targetId,
            Details: (l) => l.details,
          }}
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex-1 min-w-48">
          <Input label="Search" placeholder="Action, user, details…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <Input label="From Date" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Input label="To Date" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button onClick={applyFilters} className="self-end">
          <Search className="h-4 w-4" /> Search
        </Button>
      </div>

      <Table<AuditLog & Record<string, unknown>>
        columns={columns as never}
        data={(data?.items ?? []) as never}
        loading={isLoading}
        emptyMessage="No audit logs found."
      />

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.totalCount)} of {data.totalCount} entries
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            {Array.from({ length: data.totalPages }, (_, i) => i + 1).map((p) => (
              <Button key={p} variant={p === page ? 'primary' : 'secondary'} size="sm" onClick={() => setPage(p)}>{p}</Button>
            ))}
            <Button variant="secondary" size="sm" disabled={page === data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </div>
  )
}
