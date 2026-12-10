import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { FileText, Shield, Check, X, RotateCcw, Loader2, RefreshCw } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface AdminAgreement {
  id: string
  agreementNumber: string
  propertyTitle: string
  propertyArea: string
  ownerName: string
  tenantName: string
  monthlyRent: number
  securityDeposit: number
  status: string
  versionNumber: number
  isSignedByOwner: boolean
  isSignedByTenant: boolean
  startDate: string
  endDate: string
  createdAt: string
}

interface PoliceVerificationItem {
  id: string
  propertyId: string
  propertyTitle: string
  propertyArea: string
  propertyCity: string
  ownerName: string
  status: string
  isVerifiedActive: boolean
  isExpired: boolean
  submissionNote?: string
  verifiedByRole?: string
  verifiedAt?: string
  expiresAt?: string
  reviewNote?: string
  updatedAt: string
}

export default function AdminAgreementsPage() {
  const [tab, setTab] = useState<'agreements' | 'police'>('agreements')
  const [agrStatus, setAgrStatus] = useState('')
  const [policeStatus, setPoliceStatus] = useState('')
  const qc = useQueryClient()

  const {
    data: agreements = [],
    isLoading: agrLoading,
    isError: agrError,
    refetch: refetchAgreements,
  } = useQuery<AdminAgreement[]>({
    queryKey: ['admin-digital-agreements', agrStatus],
    queryFn: async () => {
      const qs = agrStatus ? `?status=${encodeURIComponent(agrStatus)}` : ''
      const res = await apiClient.get(`/admin/agreements${qs}`)
      return res.data?.data ?? res.data ?? []
    },
  })

  const {
    data: policeQueue = [],
    isLoading: policeLoading,
    isError: policeError,
    refetch: refetchPolice,
  } = useQuery<PoliceVerificationItem[]>({
    queryKey: ['admin-property-police-queue', policeStatus],
    queryFn: async () => {
      const qs = policeStatus ? `?status=${encodeURIComponent(policeStatus)}` : ''
      const res = await apiClient.get(`/client/police-verification/queue${qs}`)
      return res.data?.data ?? res.data ?? []
    },
  })

  const agreementStatusMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: string; status: string; reason: string }) => {
      const res = await apiClient.post(`/admin/agreements/${id}/status`, { status, reason })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Agreement status updated')
      qc.invalidateQueries({ queryKey: ['admin-digital-agreements'] })
    },
    onError: () => toast.error('Failed to update agreement status'),
  })

  const policeReviewMutation = useMutation({
    mutationFn: async ({
      propertyId,
      action,
      reviewNote,
    }: {
      propertyId: string
      action: 'Approve' | 'Reject' | 'Revoke'
      reviewNote: string
    }) => {
      const res = await apiClient.post(`/client/police-verification/properties/${propertyId}/review`, {
        action,
        reviewNote,
        validityDays: 365,
      })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Police verification updated')
      qc.invalidateQueries({ queryKey: ['admin-property-police-queue'] })
    },
    onError: () => toast.error('Failed to update police verification'),
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="h-6 w-6 text-indigo-600" />
            Agreements &amp; Property Police Verification
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor digital rental agreements, manage revocations, and review property police verification requests.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            refetchAgreements()
            refetchPolice()
          }}
        >
          <RefreshCw className="h-4 w-4 mr-1.5" /> Refresh
        </Button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('agreements')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'agreements' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Digital Agreements ({agreements.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('police')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${
            tab === 'police' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <Shield className="inline h-4 w-4 mr-1" /> Property Police Queue ({policeQueue.length})
        </button>
      </div>

      {tab === 'agreements' ? (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Digital Rental Agreements</h2>
            <select
              value={agrStatus}
              onChange={(e) => setAgrStatus(e.target.value)}
              aria-label="Filter agreements by status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="PendingSignature">Pending Signature</option>
              <option value="PartiallySigned">Partially Signed</option>
              <option value="FullySigned">Fully Signed</option>
              <option value="Active">Active</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Expired">Expired</option>
            </select>
          </CardHeader>
          <CardBody>
            {agrLoading ? (
              <div className="py-12 flex justify-center text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading agreements...
              </div>
            ) : agrError ? (
              <p className="py-10 text-center text-sm text-rose-600">Failed to load agreements. Click Refresh to retry.</p>
            ) : agreements.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No digital agreements found.</p>
            ) : (
              <div className="space-y-3">
                {agreements.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-indigo-700">{a.agreementNumber}</span>
                        <Badge variant={a.status === 'Active' || a.status === 'FullySigned' ? 'success' : a.status === 'Cancelled' ? 'danger' : 'warning'}>
                          {a.status}
                        </Badge>
                        <Badge variant="neutral">v{a.versionNumber}</Badge>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{a.propertyTitle}</p>
                      <p className="text-slate-600">
                        Owner: {a.ownerName} ({a.isSignedByOwner ? 'Signed' : 'Pending'}) · Tenant: {a.tenantName} ({a.isSignedByTenant ? 'Signed' : 'Pending'})
                      </p>
                      <p className="text-slate-500">
                        BDT {a.monthlyRent.toLocaleString()}/mo · Deposit BDT {a.securityDeposit.toLocaleString()} ·{' '}
                        {format(new Date(a.startDate), 'dd MMM yyyy')} – {format(new Date(a.endDate), 'dd MMM yyyy')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {a.status !== 'Cancelled' && (
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={agreementStatusMutation.isPending}
                          onClick={() =>
                            agreementStatusMutation.mutate({
                              id: a.id,
                              status: 'Cancelled',
                              reason: 'Revoked by SuperAdmin review',
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5 mr-1" /> Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Property Police Verification Queue</h2>
            <select
              value={policeStatus}
              onChange={(e) => setPoliceStatus(e.target.value)}
              aria-label="Filter police verification requests"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="">All Statuses</option>
              <option value="PendingReview">Pending Review</option>
              <option value="Verified">Verified</option>
              <option value="Rejected">Rejected</option>
              <option value="Revoked">Revoked</option>
            </select>
          </CardHeader>
          <CardBody>
            {policeLoading ? (
              <div className="py-12 flex justify-center text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading verification queue...
              </div>
            ) : policeError ? (
              <p className="py-10 text-center text-sm text-rose-600">Failed to load police verification queue.</p>
            ) : policeQueue.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No property police verification requests yet.</p>
            ) : (
              <div className="space-y-3">
                {policeQueue.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{item.propertyTitle}</h3>
                        <Badge variant={item.isVerifiedActive ? 'success' : item.status === 'PendingReview' ? 'warning' : 'danger'}>
                          {item.status}
                        </Badge>
                      </div>
                      <p className="text-slate-500">
                        {item.propertyArea}, {item.propertyCity} · Owner: {item.ownerName}
                      </p>
                      {item.submissionNote && <p className="text-slate-700">Submission Note: {item.submissionNote}</p>}
                      {item.verifiedAt && (
                        <p className="text-emerald-700">
                          Verified {format(new Date(item.verifiedAt), 'dd MMM yyyy')}
                          {item.expiresAt ? ` · Expires ${format(new Date(item.expiresAt), 'dd MMM yyyy')}` : ''}
                        </p>
                      )}
                      {item.reviewNote && <p className="text-slate-500 italic">Note: {item.reviewNote}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 shrink-0">
                      {!item.isVerifiedActive && (
                        <Button
                          size="sm"
                          disabled={policeReviewMutation.isPending}
                          onClick={() =>
                            policeReviewMutation.mutate({
                              propertyId: item.propertyId,
                              action: 'Approve',
                              reviewNote: 'Verified by authorized reviewer',
                            })
                          }
                        >
                          <Check className="h-3.5 w-3.5 mr-1" /> Approve
                        </Button>
                      )}
                      {item.status !== 'Rejected' && !item.isVerifiedActive && (
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={policeReviewMutation.isPending}
                          onClick={() =>
                            policeReviewMutation.mutate({
                              propertyId: item.propertyId,
                              action: 'Reject',
                              reviewNote: 'Insufficient verification details',
                            })
                          }
                        >
                          <X className="h-3.5 w-3.5 mr-1" /> Reject
                        </Button>
                      )}
                      {item.isVerifiedActive && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={policeReviewMutation.isPending}
                          onClick={() =>
                            policeReviewMutation.mutate({
                              propertyId: item.propertyId,
                              action: 'Revoke',
                              reviewNote: 'Verification revoked by SuperAdmin',
                            })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5 mr-1" /> Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  )
}
