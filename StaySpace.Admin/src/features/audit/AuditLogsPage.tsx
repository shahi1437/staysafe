import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Search } from 'lucide-react'
import { Table } from '../../components/ui/Table'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import apiClient from '../../lib/apiClient'
import type { AuditLog, PagedResult } from '../../types/admin.types'

const mockLogs: AuditLog[] = [
  { id: '1', action: 'KYC_VERIFIED', performedBy: 'admin@stayspace.com', targetId: 'owner-1', targetType: 'Owner', timestamp: '2026-10-29T08:00:00Z', details: 'KYC approved for Rashed Karim' },
  { id: '2', action: 'PROPERTY_APPROVED', performedBy: 'admin@stayspace.com', targetId: 'prop-3', targetType: 'Property', timestamp: '2026-10-28T14:30:00Z', details: 'Approved: Shared Room, Uttara' },
  { id: '3', action: 'PLAN_UPDATED', performedBy: 'admin@stayspace.com', targetId: 'plan-2', targetType: 'SubscriptionPlan', timestamp: '2026-10-28T12:00:00Z', details: 'Pro plan price changed to ৳1500' },
  { id: '4', action: 'KYC_REJECTED', performedBy: 'admin@stayspace.com', targetId: 'owner-3', targetType: 'Owner', timestamp: '2026-10-27T10:00:00Z', details: 'KYC rejected for Sohel Rana — invalid NID' },
  { id: '5', action: 'PROPERTY_FLAGGED', performedBy: 'admin@stayspace.com', targetId: 'prop-4', targetType: 'Property', timestamp: '2026-10-26T09:30:00Z', details: 'Flagged: suspicious listing' },
  { id: '6', action: 'ADMIN_LOGIN', performedBy: 'admin@stayspace.com', targetId: 'admin-1', targetType: 'Admin', timestamp: '2026-10-25T08:00:00Z', details: 'Admin login from 192.168.1.1' },
]

const actionBadgeMap: Record<string, 'success' | 'danger' | 'indigo' | 'warning' | 'neutral'> = {
  KYC_VERIFIED: 'success', PROPERTY_APPROVED: 'success',
  KYC_REJECTED: 'danger', PROPERTY_FLAGGED: 'warning',
  PLAN_UPDATED: 'indigo', ADMIN_LOGIN: 'neutral',
}

const PAGE_SIZE = 5

async function fetchLogs(page: number, search: string, from: string, to: string): Promise<PagedResult<AuditLog>> {
  try {
    const res = await apiClient.get('/admin/audit-logs', { params: { page, pageSize: PAGE_SIZE, search, from, to } })
    return res.data
  } catch {
    const filtered = mockLogs.filter((l) =>
      (!search || l.action.toLowerCase().includes(search.toLowerCase()) || l.performedBy.includes(search) || l.details.toLowerCase().includes(search.toLowerCase())) &&
      (!from || new Date(l.timestamp) >= new Date(from)) &&
      (!to || new Date(l.timestamp) <= new Date(to + 'T23:59:59Z'))
    )
    const start = (page - 1) * PAGE_SIZE
    return { items: filtered.slice(start, start + PAGE_SIZE), totalCount: filtered.length, pageNumber: page, pageSize: PAGE_SIZE, totalPages: Math.ceil(filtered.length / PAGE_SIZE) }
  }
}

export default function AuditLogsPage() {
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [applied, setApplied] = useState({ search: '', from: '', to: '' })

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, applied],
    queryFn: () => fetchLogs(page, applied.search, applied.from, applied.to),
    initialData: { items: mockLogs.slice(0, PAGE_SIZE), totalCount: mockLogs.length, pageNumber: 1, pageSize: PAGE_SIZE, totalPages: Math.ceil(mockLogs.length / PAGE_SIZE) },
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
      <h1 className="text-xl font-bold text-slate-900">Audit Logs</h1>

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
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, data.totalCount)} of {data.totalCount} entries
          </p>
          <div className="flex gap-2">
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
