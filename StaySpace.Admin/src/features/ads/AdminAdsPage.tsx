import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Megaphone, Sparkles, Receipt, RefreshCw, Check, X, Loader2 } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import apiClient, { resolveMediaUrl } from '../../lib/apiClient'

interface AdminAdvertisement {
  id: string
  propertyId: string
  propertyTitle: string
  propertyArea: string
  propertyCity: string
  coverImageUrl?: string
  ownerId: string
  ownerName: string
  title: string
  description: string
  monthlyRent: number
  gasBill: number
  waterBill: number
  securityDeposit: number
  durationDays: number
  packageFee: number
  remainingDays: number
  status: string
  isApprovedByAdmin: boolean
  isBoosted: boolean
  boostExpiresAt?: string
  boostPriority: number
  createdAt: string
}

interface AdminAdPayment {
  id: string
  advertisementId: string
  advertisementTitle: string
  paymentType: string
  amount: number
  paymentMethod: string
  transactionId: string
  receiptNumber: string
  paidAt: string
}

interface AdminRefund {
  id: string
  advertisementId: string
  advertisementTitle: string
  ownerId: string
  totalPaidAmount: number
  totalDays: number
  usedDays: number
  remainingDays: number
  refundAmount: number
  status: string
  reason: string
  createdAt: string
  processedAt?: string
  adminNote?: string
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=400&q=60'

const statusBadge = (status: string) => {
  if (status === 'Active') return <Badge variant="success">Active</Badge>
  if (status === 'PendingModeration') return <Badge variant="warning">Pending Moderation</Badge>
  if (status === 'Rejected' || status === 'Removed') return <Badge variant="danger">{status}</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

export default function AdminAdsPage() {
  const [tab, setTab] = useState<'ads' | 'payments' | 'refunds'>('ads')
  const [refundTarget, setRefundTarget] = useState<AdminRefund | null>(null)
  const [adminNote, setAdminNote] = useState('Refund disbursed via digital/bank settlement')
  const qc = useQueryClient()

  const { data: ads = [], isLoading: adsLoading } = useQuery<AdminAdvertisement[]>({
    queryKey: ['admin-advertisements'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/advertisements')
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: payments = [], isLoading: payLoading } = useQuery<AdminAdPayment[]>({
    queryKey: ['admin-ad-payments'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/advertisements/payments')
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: refunds = [], isLoading: refLoading } = useQuery<AdminRefund[]>({
    queryKey: ['admin-ad-refunds'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/advertisements/refunds')
      return res.data?.data ?? res.data ?? []
    },
  })

  const moderateMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) => {
      await apiClient.post(`/admin/advertisements/${id}/${action}`)
    },
    onSuccess: (_, vars) => {
      toast.success(vars.action === 'approve' ? 'Advertisement approved and published' : 'Advertisement rejected')
      qc.invalidateQueries({ queryKey: ['admin-advertisements'] })
    },
    onError: () => toast.error('Failed to update advertisement status'),
  })

  const refundMutation = useMutation({
    mutationFn: async ({ refundId, status, note }: { refundId: string; status: 'Processed' | 'Rejected'; note: string }) => {
      await apiClient.post(`/admin/advertisements/refunds/${refundId}/process`, { status, adminNote: note })
    },
    onSuccess: (_, vars) => {
      toast.success(`Refund marked as ${vars.status}`)
      setRefundTarget(null)
      qc.invalidateQueries({ queryKey: ['admin-ad-refunds'] })
    },
    onError: () => toast.error('Failed to process refund request'),
  })

  const pendingModCount = ads.filter((a) => a.status === 'PendingModeration').length
  const boostedCount = ads.filter((a) => a.isBoosted && a.status === 'Active').length
  const pendingRefundCount = refunds.filter((r) => r.status === 'Pending').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Advertisements, Boosts & Refunds</h1>
        <p className="text-sm text-slate-500 mt-1">
          Moderate owner promotional campaigns, inspect boost payments, and settle pro-rata early-removal refunds.
        </p>
        <div className="mt-3">
          <ExportButton
            name="ad-payments"
            rows={payments}
            columns={{
              Receipt: (p) => p.receiptNumber,
              Advertisement: (p) => p.advertisementTitle,
              Type: (p) => p.paymentType,
              Amount: (p) => p.amount,
              Method: (p) => p.paymentMethod,
              Transaction: (p) => p.transactionId,
              Paid: (p) => p.paidAt,
            }}
          />
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Total Advertisements</p>
            <p className="text-2xl font-bold text-slate-800 mt-1">{ads.length}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Pending Moderation</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingModCount}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Active Boosted Ads</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{boostedCount}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Pending Refunds</p>
            <p className="text-2xl font-bold text-rose-600 mt-1">{pendingRefundCount}</p>
          </CardBody>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'ads' as const, label: `Ad Moderation (${ads.length})`, icon: Megaphone },
          { id: 'payments' as const, label: `Boost & Ad Payments (${payments.length})`, icon: Receipt },
          { id: 'refunds' as const, label: `Refund Queue (${refunds.length})`, icon: RefreshCw },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all ${
              tab === item.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300'
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'ads' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Owner Advertisements Queue</h2>
          </CardHeader>
          <CardBody>
            {adsLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : ads.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No advertisements found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Advertisement</th>
                      <th className="py-3 pr-4">Owner</th>
                      <th className="py-3 pr-4">Rent & Utils</th>
                      <th className="py-3 pr-4">Boost / Time</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ads.map((ad) => (
                      <tr key={ad.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <img
                              src={resolveMediaUrl(ad.coverImageUrl) || FALLBACK_IMG}
                              alt={ad.title}
                              className="h-11 w-14 rounded object-cover bg-slate-100 shrink-0"
                              onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG }}
                            />
                            <div>
                              <p className="font-semibold text-slate-800">{ad.title}</p>
                              <p className="text-xs text-slate-400">
                                {ad.propertyTitle} &middot; {ad.propertyArea}, {ad.propertyCity}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{ad.ownerName}</td>
                        <td className="py-3 pr-4 text-xs">
                          <p className="font-semibold text-slate-800">৳{ad.monthlyRent.toLocaleString()}/mo</p>
                          <p className="text-slate-400">Gas ৳{ad.gasBill} &middot; Water ৳{ad.waterBill}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          {ad.isBoosted ? (
                            <Badge variant="warning">
                              <Sparkles className="h-3 w-3 mr-1" /> Boosted ({ad.boostPriority})
                            </Badge>
                          ) : (
                            <span className="text-slate-400">Standard</span>
                          )}
                          <p className="text-slate-500 mt-1">
                            {ad.remainingDays}d / {ad.durationDays}d left
                          </p>
                        </td>
                        <td className="py-3 pr-4">{statusBadge(ad.status)}</td>
                        <td className="py-3 text-right">
                          {ad.status !== 'Removed' && (
                            <div className="inline-flex gap-1.5">
                              {ad.status !== 'Active' && (
                                <Button
                                  size="sm"
                                  variant="success"
                                  disabled={moderateMutation.isPending}
                                  onClick={() => moderateMutation.mutate({ id: ad.id, action: 'approve' })}
                                >
                                  <Check className="h-3.5 w-3.5 mr-1" /> Approve
                                </Button>
                              )}
                              {ad.status !== 'Rejected' && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={moderateMutation.isPending}
                                  onClick={() => moderateMutation.mutate({ id: ad.id, action: 'reject' })}
                                >
                                  <X className="h-3.5 w-3.5 mr-1" /> Reject
                                </Button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'payments' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Advertisement & Boost Transaction Ledger</h2>
          </CardHeader>
          <CardBody>
            {payLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : payments.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No advertisement payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Advertisement</th>
                      <th className="py-3 pr-4">Payment Type</th>
                      <th className="py-3 pr-4">Method</th>
                      <th className="py-3 pr-4">Amount</th>
                      <th className="py-3 pr-4">Transaction ID</th>
                      <th className="py-3">Paid At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-medium text-slate-800">{p.advertisementTitle}</td>
                        <td className="py-3 pr-4"><Badge variant="indigo">{p.paymentType}</Badge></td>
                        <td className="py-3 pr-4 text-slate-600">{p.paymentMethod}</td>
                        <td className="py-3 pr-4 font-bold text-emerald-700">৳{p.amount.toLocaleString()}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-500">{p.transactionId}</td>
                        <td className="py-3 text-xs text-slate-500">
                          {p.paidAt ? format(new Date(p.paidAt), 'dd MMM yyyy HH:mm') : 'N/A'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'refunds' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Early-Removal Pro-Rata Refund Queue</h2>
          </CardHeader>
          <CardBody>
            {refLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : refunds.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No refund requests submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Advertisement</th>
                      <th className="py-3 pr-4">Reason</th>
                      <th className="py-3 pr-4">Unused Days</th>
                      <th className="py-3 pr-4">Paid / Refund</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Disbursement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {refunds.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-4 font-medium text-slate-800">{r.advertisementTitle}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600 max-w-xs">{r.reason}</td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {r.remainingDays} / {r.totalDays} days
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <span className="text-slate-400">Paid ৳{r.totalPaidAmount.toLocaleString()}</span>
                          <p className="font-bold text-indigo-700 text-sm">Refund ৳{r.refundAmount.toLocaleString()}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              r.status === 'Processed'
                                ? 'success'
                                : r.status === 'Rejected'
                                ? 'danger'
                                : 'warning'
                            }
                          >
                            {r.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          {r.status === 'Pending' ? (
                            <div className="inline-flex gap-1.5">
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => {
                                  setAdminNote('Refund disbursed via digital/bank settlement')
                                  setRefundTarget(r)
                                }}
                              >
                                Process
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">{r.adminNote || 'Settled'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Refund Settlement Drawer/Modal */}
      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-800">Settle Advertisement Refund</h3>
            <p className="text-xs text-slate-500">
              {refundTarget.advertisementTitle} &middot; Unused {refundTarget.remainingDays}/{refundTarget.totalDays} days
            </p>
            <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 text-sm">
              Calculated Refund Amount:{' '}
              <strong className="text-indigo-700">৳{refundTarget.refundAmount.toLocaleString()}</strong>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-600">Settlement / Admin Note</label>
              <input
                type="text"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setRefundTarget(null)}>Cancel</Button>
              <Button
                variant="danger"
                disabled={refundMutation.isPending}
                onClick={() =>
                  refundMutation.mutate({
                    refundId: refundTarget.id,
                    status: 'Rejected',
                    note: adminNote || 'Rejected by Admin after audit',
                  })
                }
              >
                Reject
              </Button>
              <Button
                variant="success"
                disabled={refundMutation.isPending}
                onClick={() =>
                  refundMutation.mutate({
                    refundId: refundTarget.id,
                    status: 'Processed',
                    note: adminNote,
                  })
                }
              >
                Mark Processed
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
