import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Table } from '../../components/ui/Table'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import { Loader2 } from 'lucide-react'
import apiClient, { resolveMediaUrl } from '../../lib/apiClient'
import { useAdminUiStore } from '../../store/adminUiStore'
import type { OwnerKycRecord } from '../../types/admin.types'

type FilterTab = 'All' | 'Pending' | 'Verified' | 'Rejected'
const tabs: FilterTab[] = ['All', 'Pending', 'Verified', 'Rejected']

// Until the owner sends their papers there is nothing to check, so there is nothing to approve.
const hasNid = (r: OwnerKycRecord) => Boolean(r.nidDocumentUrl)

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
      nidBackDocumentUrl: k.nidBackDocumentUrl || '',
      rejectionReason: k.rejectionReason || '',
      propertyCount: k.propertyCount || 0,
      verificationStatus: k.verificationStatus,
      submittedAt: k.submittedAt,
    }))
  } catch (err) {
    console.error('Failed to load owner KYC from Supabase', err)
    return []
  }
}

function ReviewDialog({ record, isBn, busy, onClose, onApprove, onReject }: {
  record: OwnerKycRecord
  isBn: boolean
  busy: boolean
  onClose: () => void
  onApprove: () => void
  onReject: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const photos = [
    { label: isBn ? 'সামনের ছবি' : 'Front', url: record.nidDocumentUrl },
    { label: isBn ? 'পেছনের ছবি' : 'Back', url: record.nidBackDocumentUrl },
  ].filter((p) => p.url)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBn ? 'মালিকের NID যাচাই' : 'Owner NID review'}
        className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{record.ownerName}</h2>
            <p className="text-sm text-slate-600">
              NID: <span className="font-mono font-semibold">{record.nidNumber}</span>
            </p>
          </div>
          {statusBadge[record.verificationStatus]}
        </div>

        {photos.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {photos.map((p) => (
              <a key={p.label} href={resolveMediaUrl(p.url)} target="_blank" rel="noreferrer" className="block">
                <span className="text-xs font-semibold text-slate-500">{p.label}</span>
                <img src={resolveMediaUrl(p.url)} alt={`NID ${p.label}`} className="mt-1 h-52 w-full rounded-xl border border-slate-200 bg-slate-50 object-contain" />
              </a>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {isBn
              ? 'কোনো NID-এর ছবি জমা নেই। মালিক তাঁর পোর্টালের "NID যাচাই" পেজ থেকে জমা দিতে পারেন।'
              : 'There are no NID photos. The owner can send them from the "NID Verification" page in their portal.'}
          </p>
        )}

        {record.verificationStatus === 'Rejected' && record.rejectionReason && (
          <p className="text-sm text-rose-700">{isBn ? 'বাতিলের কারণ: ' : 'Rejected because: '}{record.rejectionReason}</p>
        )}

        {record.verificationStatus === 'Pending' && (
          <label className="block text-sm font-medium text-slate-700">
            {isBn ? 'বাতিল করলে কারণ লিখুন (মালিক এটা দেখবেন)' : 'Reason if you reject (the owner will see it)'}
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={300}
              rows={2}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </label>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>{isBn ? 'বন্ধ করুন' : 'Close'}</Button>
          {record.verificationStatus === 'Pending' && (
            <>
              <Button variant="danger" size="sm" onClick={() => onReject(reason)} disabled={busy}>
                {isBn ? 'বাতিল' : 'Reject'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={onApprove}
                disabled={busy || !hasNid(record)}
                title={hasNid(record) ? undefined : isBn ? 'NID জমা না দিলে অনুমোদন দেওয়া যায় না' : 'A NID is needed before approval'}
              >
                {isBn ? 'অনুমোদন' : 'Approve'}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export default function OwnerKycPage() {
  const [activeTab, setActiveTab] = useState<FilterTab>('All')
  const [open, setOpen] = useState<OwnerKycRecord | null>(null)
  const isBn = useAdminUiStore((s) => s.lang) === 'bn'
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
      setOpen(null)
      toast.success('Owner identity verified and saved to Supabase!')
      qc.invalidateQueries({ queryKey: ['owner-kyc'] })
      qc.invalidateQueries({ queryKey: ['analytics'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to verify owner'),
  })

  const rejectMutation = useMutation({
    mutationFn: async ({ ownerId, reason }: { ownerId: string; reason: string }) => {
      await apiClient.post('/admin/owner-kyc/reject', { ownerId, reason: reason.trim() || 'NID document unverifiable' })
    },
    onSuccess: () => {
      setOpen(null)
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
          {r.nidDocumentUrl || r.verificationStatus === 'Pending' ? (
            <Button variant={r.verificationStatus === 'Pending' && hasNid(r) ? 'primary' : 'secondary'} size="sm" onClick={() => setOpen(r)}>
              {isBn ? 'দেখুন' : 'Review'}
            </Button>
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

      {open && (
        <ReviewDialog
          key={open.id}
          record={open}
          isBn={isBn}
          busy={verifyMutation.isPending || rejectMutation.isPending}
          onClose={() => setOpen(null)}
          onApprove={() => verifyMutation.mutate(open.ownerId || open.id)}
          onReject={(reason) => rejectMutation.mutate({ ownerId: open.ownerId || open.id, reason })}
        />
      )}
    </div>
  )
}
