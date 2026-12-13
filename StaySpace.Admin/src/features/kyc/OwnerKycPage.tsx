import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import { Loader2 } from 'lucide-react'
import apiClient from '../../lib/apiClient'
import type { OwnerKycRecord } from '../../types/admin.types'

type FilterTab = 'All' | 'Pending' | 'Verified' | 'Rejected'
const tabs: FilterTab[] = ['All', 'Pending', 'Verified', 'Rejected']

const statusBadge: Record<OwnerKycRecord['verificationStatus'], React.ReactNode> = {
  Pending: <Badge variant="warning">Pending</Badge>,
  Verified: <Badge variant="success">Verified</Badge>,
  Rejected: <Badge variant="danger">Rejected</Badge>,
}

async function fetchKyc(): Promise<OwnerKycRecord[]> {
  try {
    const res = await apiClient.get('/admin/owner-kyc')
    const list = res.data?.data ?? res.data ?? []
    return list.map((k: any) => ({
      id: k.id,
      ownerId: k.ownerId || k.id,
      ownerName: k.ownerName,
      email: k.email,
      phone: k.phone,
      businessName: k.businessName,
      nidNumber: k.nidNumber,
      nidDocumentUrl: k.nidDocumentUrl || '',
      propertyCount: k.propertyCount || 0,
      verificationStatus: k.verificationStatus,
      submittedAt: k.submittedAt,
    }))
  } catch (err) {
    console.error('Failed to load owner KYC from Supabase', err)
    return []
  }
}

export default function OwnerKycPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>('All')
  const qc = useQueryClient()

  const { data = [], isLoading } = useQuery({
    queryKey: ['owner-kyc'],
    queryFn: fetchKyc,
  })

  const verifyMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      await apiClient.post('/admin/owner-kyc/verify', { ownerId })
    },
    onSuccess: () => {
      toast.success('Owner identity verified and saved to Supabase!')
      qc.invalidateQueries({ queryKey: ['owner-kyc'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => toast.error('Failed to verify owner'),
  })

  const rejectMutation = useMutation({
    mutationFn: async (ownerId: string) => {
      await apiClient.post('/admin/owner-kyc/reject', { ownerId, reason: 'NID document unverifiable' })
    },
    onSuccess: () => {
      toast.success('Owner KYC rejected in Supabase')
      qc.invalidateQueries({ queryKey: ['owner-kyc'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: () => toast.error('Failed to reject owner'),
  })

  const filtered = activeTab === 'All' ? data : data.filter((r) => r.verificationStatus === activeTab)

  const columns = [
    {
      key: 'ownerName',
      label: 'Owner Name',
      render: (r: OwnerKycRecord) => (
        <div>
          <p className="font-medium text-slate-800">{r.ownerName}</p>
          <p className="text-xs text-slate-400">{r.email}</p>
        </div>
      ),
    },
    { key: 'phone', label: 'Phone', render: (r: OwnerKycRecord) => <span className="text-xs font-mono text-slate-600">{r.phone}</span> },
    { key: 'businessName', label: 'Business / Living Brand', render: (r: OwnerKycRecord) => <span className="text-slate-700 font-medium">{r.businessName}</span> },
    { key: 'nidNumber', label: 'NID Number', render: (r: OwnerKycRecord) => <span className="font-mono text-xs text-slate-600">{r.nidNumber}</span> },
    { key: 'propertyCount', label: 'Properties', render: (r: OwnerKycRecord) => <span className="font-bold text-slate-800">{r.propertyCount}</span> },
    {
      key: 'submittedAt',
      label: 'Submitted Date',
      render: (r: OwnerKycRecord) => (
        <span className="text-xs text-slate-500">
          {r.submittedAt ? format(new Date(r.submittedAt), 'dd MMM yyyy') : 'N/A'}
        </span>
      ),
    },
    { key: 'verificationStatus', label: 'Status', render: (r: OwnerKycRecord) => statusBadge[r.verificationStatus] },
    {
      key: 'actions',
      label: 'Action',
      render: (r: OwnerKycRecord) => (
        <div className="flex items-center gap-2">
          {r.verificationStatus === 'Pending' ? (
            <>
              <Button
                variant="primary"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => verifyMutation.mutate(r.ownerId || r.id)}
                disabled={verifyMutation.isPending}
              >
                Approve
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => rejectMutation.mutate(r.ownerId || r.id)}
                disabled={rejectMutation.isPending}
              >
                Reject
              </Button>
            </>
          ) : (
            <span className="text-xs text-slate-400 italic">Resolved</span>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Owner KYC Verification</h1>
          <p className="text-xs text-slate-500 mt-1">Review legal NID identity submissions and business trade documents from Supabase.</p>
          <div className="mt-3">
            <ExportButton
              name="owners"
              rows={data}
              columns={{
                Name: (k) => k.ownerName,
                Email: (k) => k.email,
                Phone: (k) => k.phone,
                Business: (k) => k.businessName,
                'NID (last 4)': (k) => k.nidNumber?.slice(-4),
                Properties: (k) => k.propertyCount,
                Status: (k) => k.verificationStatus,
                Submitted: (k) => k.submittedAt,
              }}
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeTab === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-6 w-6 text-indigo-600 animate-spin mr-2" />
          <span className="text-sm text-slate-500">Loading KYC submissions from Supabase...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-20 text-center bg-white rounded-2xl border border-slate-100">
          <p className="text-sm text-slate-500">No owner KYC submissions found for status '{activeTab}'.</p>
        </div>
      ) : (
        <Table columns={columns} data={filtered} />
      )}
    </div>
  )
}
