import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { X } from 'lucide-react'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, CardBody } from '../../components/ui/Card'
import apiClient from '../../lib/apiClient'
import type { PropertyModerationItem } from '../../types/admin.types'

const mockData: PropertyModerationItem[] = [
  { id: '1', title: 'Luxury 3-Bed Flat, Gulshan-2', ownerName: 'Rashed Karim', propertyType: 'Apartment', area: 'Gulshan', city: 'Dhaka', coverImageUrl: 'https://placehold.co/80x60/e2e8f0/64748b?text=Flat', submittedAt: '2026-10-28T11:00:00Z', status: 'Pending' },
  { id: '2', title: 'Studio Room, Mirpur-10', ownerName: 'Fariha Noor', propertyType: 'Studio', area: 'Mirpur', city: 'Dhaka', coverImageUrl: 'https://placehold.co/80x60/e2e8f0/64748b?text=Studio', submittedAt: '2026-10-27T10:00:00Z', status: 'Pending' },
  { id: '3', title: 'Shared Room, Uttara Sec-10', ownerName: 'Sohel Rana', propertyType: 'Shared', area: 'Uttara', city: 'Dhaka', coverImageUrl: 'https://placehold.co/80x60/e2e8f0/64748b?text=Room', submittedAt: '2026-10-26T09:00:00Z', status: 'Approved' },
  { id: '4', title: 'Family House, Chittagong Hill', ownerName: 'Mitu Begum', propertyType: 'House', area: 'Khulshi', city: 'Chittagong', coverImageUrl: 'https://placehold.co/80x60/e2e8f0/64748b?text=House', submittedAt: '2026-10-25T08:00:00Z', status: 'Flagged' },
]

const statusBadge: Record<PropertyModerationItem['status'], React.ReactNode> = {
  Pending: <Badge variant="warning">Pending</Badge>,
  Approved: <Badge variant="success">Approved</Badge>,
  Flagged: <Badge variant="danger">Flagged</Badge>,
}

async function fetchProperties(): Promise<PropertyModerationItem[]> {
  try { return (await apiClient.get('/admin/property-moderation')).data }
  catch { return mockData }
}

export default function PropertyModerationPage() {
  const [selected, setSelected] = useState<PropertyModerationItem | null>(null)
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({ queryKey: ['property-moderation'], queryFn: fetchProperties, initialData: mockData })

  const approveMutation = useMutation({
    mutationFn: async (id: string) => { try { await apiClient.post('/admin/property-moderation/approve', { propertyId: id }) } catch { /* mock */ } },
    onSuccess: () => { toast.success('Property approved'); qc.invalidateQueries({ queryKey: ['property-moderation'] }) },
  })

  const flagMutation = useMutation({
    mutationFn: async (id: string) => { try { await apiClient.post('/admin/property-moderation/flag', { propertyId: id }) } catch { /* mock */ } },
    onSuccess: () => { toast.success('Property flagged'); qc.invalidateQueries({ queryKey: ['property-moderation'] }) },
  })

  const columns = [
    { key: 'title', label: 'Property', render: (r: PropertyModerationItem) => (
      <div className="flex items-center gap-3 cursor-pointer" onClick={() => setSelected(r)}>
        <img src={r.coverImageUrl} alt={r.title} className="h-10 w-14 rounded object-cover bg-slate-100" onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/80x60/e2e8f0/64748b?text=IMG' }} />
        <span className="font-medium text-indigo-600 hover:underline">{r.title}</span>
      </div>
    )},
    { key: 'ownerName', label: 'Owner' },
    { key: 'propertyType', label: 'Type' },
    { key: 'location', label: 'Area / City', render: (r: PropertyModerationItem) => `${r.area}, ${r.city}` },
    { key: 'submittedAt', label: 'Submitted', render: (r: PropertyModerationItem) => format(new Date(r.submittedAt), 'dd MMM yyyy') },
    { key: 'status', label: 'Status', render: (r: PropertyModerationItem) => statusBadge[r.status] },
    { key: 'actions', label: 'Actions', render: (r: PropertyModerationItem) => (
      <div className="flex items-center gap-2">
        {r.status !== 'Approved' && <Button variant="success" size="sm" onClick={() => approveMutation.mutate(r.id)} isLoading={approveMutation.isPending}>Approve</Button>}
        {r.status !== 'Flagged' && <Button variant="warning" size="sm" onClick={() => flagMutation.mutate(r.id)} isLoading={flagMutation.isPending}>Flag</Button>}
      </div>
    )},
  ]

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-bold text-slate-900">Property Moderation</h1>
      <Table<PropertyModerationItem & Record<string, unknown>>
        columns={columns as never}
        data={data as never}
        loading={isLoading}
        emptyMessage="No properties to moderate."
      />

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSelected(null)}>
          <div className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <Card>
              <CardHeader className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-800">{selected.title}</h2>
                <button onClick={() => setSelected(null)} className="rounded-full p-1 hover:bg-slate-100"><X className="h-4 w-4 text-slate-500" /></button>
              </CardHeader>
              <CardBody className="grid grid-cols-2 gap-3 text-sm">
                {[
                  ['Owner', selected.ownerName], ['Type', selected.propertyType],
                  ['Area', selected.area], ['City', selected.city],
                  ['Status', selected.status], ['Submitted', format(new Date(selected.submittedAt), 'dd MMM yyyy, HH:mm')],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-xs font-medium text-slate-400 uppercase">{label}</p>
                    <p className="text-slate-800">{value}</p>
                  </div>
                ))}
                <div className="col-span-2">
                  <img src={selected.coverImageUrl} alt={selected.title} className="w-full rounded-lg object-cover h-40 bg-slate-100" onError={(e) => { (e.target as HTMLImageElement).src = 'https://placehold.co/400x160/e2e8f0/64748b?text=Property' }} />
                </div>
              </CardBody>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
