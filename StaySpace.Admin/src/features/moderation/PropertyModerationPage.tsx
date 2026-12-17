import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { X, Loader2 } from 'lucide-react'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import { ListingReports } from './ListingReports'
import { ScamFlags } from './ScamFlags'
import { Card, CardHeader, CardBody } from '../../components/ui/Card'
import apiClient from '../../lib/apiClient'
import type { PropertyModerationItem } from '../../types/admin.types'

const statusBadge: Record<PropertyModerationItem['status'], React.ReactNode> = {
  Pending: <Badge variant="warning">Pending</Badge>,
  Approved: <Badge variant="success">Approved</Badge>,
  Flagged: <Badge variant="danger">Flagged</Badge>,
}

async function fetchProperties(): Promise<PropertyModerationItem[]> {
  try {
    const res = await apiClient.get('/admin/property-moderation')
    const list = res.data?.data ?? res.data ?? []
    return list.map((p: any) => ({
      id: p.id,
      title: p.title,
      ownerName: p.ownerName || 'Property Owner',
      propertyType: p.propertyType || 'Hostel',
      area: p.area || 'Dhaka',
      city: p.city || 'Dhaka',
      coverImageUrl: p.coverImageUrl || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70',
      submittedAt: p.submittedAt || p.createdAt || new Date().toISOString(),
      status: p.status || (p.isApproved ? 'Approved' : 'Pending'),
      isPoliceVerified: Boolean(p.isPoliceVerified),
      policeVerifiedAt: p.policeVerifiedAt,
      policeVerificationExpiresAt: p.policeVerificationExpiresAt,
    }))
  } catch (err) {
    console.error('Failed to load moderation properties', err)
    return []
  }
}

export default function PropertyModerationPage() {
  const [selected, setSelected] = useState<PropertyModerationItem | null>(null)
  const [checked, setChecked] = useState<string[]>([])
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: ['property-moderation'], queryFn: fetchProperties })

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post('/admin/property-moderation/approve', { propertyId: id })
    },
    onSuccess: () => {
      toast.success('Property approved and published')
      qc.invalidateQueries({ queryKey: ['property-moderation'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => toast.error('Failed to approve property'),
  })

  const flagMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post('/admin/property-moderation/flag', { propertyId: id })
    },
    onSuccess: () => {
      toast.success('Property flagged and hidden from public search')
      qc.invalidateQueries({ queryKey: ['property-moderation'] })
      qc.invalidateQueries({ queryKey: ['scam-flags'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => toast.error('Failed to flag property'),
  })

  const bulkMutation = useMutation({
    mutationFn: async (approve: boolean) => {
      const res = await apiClient.post('/admin/property-moderation/bulk', { propertyIds: checked, approve })
      return res.data as { changed: number }
    },
    onSuccess: (result, approve) => {
      toast.success(`${result.changed} listing(s) ${approve ? 'approved' : 'rejected'}`)
      setChecked([])
      qc.invalidateQueries({ queryKey: ['property-moderation'] })
      qc.invalidateQueries({ queryKey: ['scam-flags'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => toast.error('Failed to update the selected listings'),
  })

  const policeBadgeMutation = useMutation({
    mutationFn: async ({ id, grant }: { id: string; grant: boolean }) => {
      await apiClient.post('/admin/property-moderation/police-badge', {
        propertyId: id,
        isPoliceVerified: grant,
        validityMonths: 12,
      })
    },
    onSuccess: (_, vars) => {
      toast.success(vars.grant ? 'Police Verified badge granted (12 months)!' : 'Police Verified badge revoked')
      qc.invalidateQueries({ queryKey: ['property-moderation'] })
    },
    onError: () => toast.error('Failed to update Police Verified badge'),
  })

  const columns = [
    {
      key: 'select',
      label: 'Select',
      render: (r: PropertyModerationItem) => (
        <input
          type="checkbox"
          className="h-4 w-4 accent-indigo-600"
          aria-label={`Select ${r.title}`}
          checked={checked.includes(r.id)}
          onChange={(e) => setChecked((ids) => (e.target.checked ? [...ids, r.id] : ids.filter((id) => id !== r.id)))}
        />
      ),
    },
    {
      key: 'title',
      label: 'Property Title',
      render: (r: PropertyModerationItem) => (
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelected(r)}>
          <img
            src={r.coverImageUrl}
            alt={r.title}
            className="h-10 w-14 rounded object-cover bg-slate-100 shrink-0"
            onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70' }}
          />
          <div>
            <span className="font-medium text-indigo-600 hover:underline">{r.title}</span>
            <p className="text-xs text-slate-400">{r.area}, {r.city}</p>
          </div>
        </div>
      ),
    },
    { key: 'ownerName', label: 'Owner', render: (r: PropertyModerationItem) => <span className="text-slate-700">{r.ownerName}</span> },
    { key: 'propertyType', label: 'Type', render: (r: PropertyModerationItem) => <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">{r.propertyType}</span> },
    {
      key: 'submittedAt',
      label: 'Submitted Date',
      render: (r: PropertyModerationItem) => (
        <span className="text-xs text-slate-500">
          {r.submittedAt ? format(new Date(r.submittedAt), 'dd MMM yyyy') : 'N/A'}
        </span>
      ),
    },
    { key: 'status', label: 'Status', render: (r: PropertyModerationItem) => statusBadge[r.status] },
    {
      key: 'actions',
      label: 'Moderation Action',
      render: (r: PropertyModerationItem) => (
        <div className="flex items-center gap-2">
          {r.status === 'Pending' && (
            <Button
              variant="primary"
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => approveMutation.mutate(r.id)}
              disabled={approveMutation.isPending}
            >
              Approve
            </Button>
          )}
          {r.status !== 'Flagged' && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => flagMutation.mutate(r.id)}
              disabled={flagMutation.isPending}
            >
              Flag
            </Button>
          )}
          {r.status === 'Approved' && (
            <span className="text-xs text-emerald-600 font-semibold">Live</span>
          )}
          <Button
            variant={r.isPoliceVerified ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => policeBadgeMutation.mutate({ id: r.id, grant: !r.isPoliceVerified })}
            disabled={policeBadgeMutation.isPending}
          >
            {r.isPoliceVerified ? 'Revoke Police Badge' : 'Grant Police Badge'}
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Property Listing Moderation</h1>
          <p className="text-xs text-slate-500 mt-1">Audit flats, apartments, rooms, hostels, and mess listings before making them searchable across Bangladesh.</p>
        </div>
        <ExportButton
          name="properties"
          rows={data}
          columns={{
            Title: (p) => p.title,
            Owner: (p) => p.ownerName,
            Type: (p) => p.propertyType,
            Area: (p) => p.area,
            City: (p) => p.city,
            Status: (p) => p.status,
            'Police verified': (p) => (p.isPoliceVerified ? 'Yes' : 'No'),
            Submitted: (p) => p.submittedAt,
          }}
        />
      </div>

      <ListingReports onUnpublish={(id) => flagMutation.mutate(id)} busy={flagMutation.isPending} />
      <ScamFlags onUnpublish={(id) => flagMutation.mutate(id)} busy={flagMutation.isPending} />

      {data.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setChecked(data.filter((p) => p.status === 'Pending').slice(0, 100).map((p) => p.id))}
          >
            Select all pending
          </Button>
          {checked.length > 0 && (
            <>
              <span className="text-sm text-slate-600">{checked.length} selected</span>
              <Button variant="success" size="sm" disabled={bulkMutation.isPending} onClick={() => bulkMutation.mutate(true)}>
                Approve selected
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={bulkMutation.isPending}
                onClick={() => {
                  if (window.confirm(`Hide ${checked.length} listing(s) from the public site?`)) bulkMutation.mutate(false)
                }}
              >
                Reject selected
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setChecked([])}>
                Clear
              </Button>
            </>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-6 w-6 text-indigo-600 animate-spin mr-2" />
          <span className="text-sm text-slate-500">Loading listings...</span>
        </div>
      ) : data.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-slate-100">
          <p className="text-sm text-slate-500">All properties have been moderated and published.</p>
        </div>
      ) : (
        <Table columns={columns} data={data} />
      )}

      {/* Modal Inspector */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg shadow-xl">
            <CardHeader className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{selected.title}</h2>
              <button onClick={() => setSelected(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              <img
                src={selected.coverImageUrl}
                alt={selected.title}
                className="h-48 w-full rounded-xl object-cover bg-slate-100"
                onError={(e) => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70' }}
              />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-slate-400">Owner</span><p className="font-medium text-slate-800">{selected.ownerName}</p></div>
                <div><span className="text-xs text-slate-400">Type</span><p className="font-medium text-slate-800">{selected.propertyType}</p></div>
                <div><span className="text-xs text-slate-400">Location</span><p className="font-medium text-slate-800">{selected.area}, {selected.city}</p></div>
                <div><span className="text-xs text-slate-400">Current Status</span><p className="mt-0.5">{statusBadge[selected.status]}</p></div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button variant="secondary" onClick={() => setSelected(null)}>Close</Button>
                {selected.status === 'Pending' && (
                  <Button
                    variant="primary"
                    className="bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => { approveMutation.mutate(selected.id); setSelected(null) }}
                  >
                    Approve Listing
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  )
}
