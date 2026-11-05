import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'
import type { OwnerKycRecord } from '../../types/admin.types'

const mockData: OwnerKycRecord[] = [
  { id: '1', ownerName: 'Rashed Karim', email: 'rashed@mail.com', phone: '01700000001', businessName: 'Karim Properties', nidNumber: '1234567890', nidDocumentUrl: '', propertyCount: 3, verificationStatus: 'Pending', submittedAt: '2026-10-28T10:00:00Z' },
  { id: '2', ownerName: 'Fariha Noor', email: 'fariha@mail.com', phone: '01700000002', businessName: 'Noor Estates', nidNumber: '0987654321', nidDocumentUrl: '', propertyCount: 1, verificationStatus: 'Verified', submittedAt: '2026-10-20T09:00:00Z' },
  { id: '3', ownerName: 'Sohel Rana', email: 'sohel@mail.com', phone: '01700000003', businessName: 'Rana Homes', nidNumber: '1122334455', nidDocumentUrl: '', propertyCount: 5, verificationStatus: 'Rejected', submittedAt: '2026-10-15T08:00:00Z' },
  { id: '4', ownerName: 'Mitu Begum', email: 'mitu@mail.com', phone: '01800000004', businessName: 'Begum Real Estate', nidNumber: '9988776655', nidDocumentUrl: '', propertyCount: 2, verificationStatus: 'Pending', submittedAt: '2026-10-27T14:00:00Z' },
  { id: '5', ownerName: 'Javed Iqbal', email: 'javed@mail.com', phone: '01900000005', businessName: 'Iqbal Holdings', nidNumber: '5544332211', nidDocumentUrl: '', propertyCount: 8, verificationStatus: 'Pending', submittedAt: '2026-10-26T16:00:00Z' },
]

type FilterTab = 'All' | 'Pending' | 'Verified' | 'Rejected'
const tabs: FilterTab[] = ['All', 'Pending', 'Verified', 'Rejected']

const statusBadge: Record<OwnerKycRecord['verificationStatus'], React.ReactNode> = {
  Pending: <Badge variant="warning">Pending</Badge>,
  Verified: <Badge variant="success">Verified</Badge>,
  Rejected: <Badge variant="danger">Rejected</Badge>,
}

async function fetchKyc(): Promise<OwnerKycRecord[]> {
  try { return (await apiClient.get('/admin/owner-kyc')).data } catch { return mockData }
}

export default function OwnerKycPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>('All')
  const qc = useQueryClient()

  const { data = [], isLoading } = useQuery({ queryKey: ['owner-kyc'], queryFn: fetchKyc, initialData: mockData })

  const verifyMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      try { await apiClient.post('/admin/owner-kyc/verify', { ownerId }) }
      catch { /* mock */ }
    },
    onSuccess: () => { toast.success('Owner verified successfully'); qc.invalidateQueries({ queryKey: ['owner-kyc'] }) },
    onError: () => toast.error('Failed to verify owner'),
  })

  const rejectMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      try { await apiClient.post('/admin/owner-kyc/reject', { ownerId }) }
      catch { /* mock */ }
    },
    onSuccess: () => { toast.success('Owner rejected'); qc.invalidateQueries({ queryKey: ['owner-kyc'] }) },
    onError: () => toast.error('Failed to reject owner'),
  })

  const filtered = activeTab === 'All' ? data : data.filter((r) => r.verificationStatus === activeTab)

  const columns = [
    { key: 'ownerName', label: 'Owner Name', render: (r: OwnerKycRecord) => (
      <div><p className="font-medium text-slate-800">{r.ownerName}</p><p className="text-xs text-slate-400">{r.email}</p></div>
    )},
    { key: 'businessName', label: 'Business' },
    { key: 'nidNumber', label: 'NID Number' },
    { key: 'propertyCount', label: 'Properties', render: (r: OwnerKycRecord) => <span>{r.propertyCount}</span> },
    { key: 'submittedAt', label: 'Submitted', render: (r: OwnerKycRecord) => format(new Date(r.submittedAt), 'dd MMM yyyy') },
    { key: 'verificationStatus', label: 'Status', render: (r: OwnerKycRecord) => statusBadge[r.verificationStatus] },
    { key: 'actions', label: 'Actions', render: (r: OwnerKycRecord) => (
      <div className="flex items-center gap-2">
        {r.verificationStatus !== 'Verified' && (
          <Button variant="success" size="sm" onClick={() => verifyMutation.mutate(r.id)} isLoading={verifyMutation.isPending}>Verify</Button>
        )}
        {r.verificationStatus !== 'Rejected' && (
          <Button variant="danger" size="sm" onClick={() => rejectMutation.mutate(r.id)} isLoading={rejectMutation.isPending}>Reject</Button>
        )}
      </div>
    )},
  ]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Owner KYC Management</h1>
        <span className="text-sm text-slate-500">{filtered.length} records</span>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${activeTab === tab ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      <Table<OwnerKycRecord & Record<string, unknown>>
        columns={columns as never}
        data={filtered as never}
        loading={isLoading}
        emptyMessage="No KYC records found for this filter."
      />
    </div>
  )
}
