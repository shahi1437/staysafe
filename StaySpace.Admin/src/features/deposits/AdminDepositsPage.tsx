import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Scale, CheckCircle2, Loader2 } from 'lucide-react'
import { Card, CardBody } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ExportButton } from '../../components/ui/ExportButton'
import apiClient, { resolveMediaUrl } from '../../lib/apiClient'

interface AdminDepositItem {
  id: string
  propertyTitle: string
  tenantName: string
  ownerName: string
  initialAmount: number
  proposedDeduction: number
  refundedAmount: number
  status: string
  deductionReason?: string
  ownerProofImages: string[]
  disputeReason?: string
  tenantProofImages: string[]
  adminAwardedRefund?: number
  adminDecisionNote?: string
}

export default function AdminDepositsPage() {
  const qc = useQueryClient()
  const [target, setTarget] = useState<AdminDepositItem | null>(null)
  const [awardedRefund, setAwardedRefund] = useState('')
  const [decisionNote, setDecisionNote] = useState('Mediated fairly after inspecting both parties proof photos.')

  const { data: list = [], isLoading } = useQuery<AdminDepositItem[]>({
    queryKey: ['admin-deposits'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/deposits')
      return res.data?.data ?? res.data ?? []
    },
  })

  const resolveMutation = useMutation({
    mutationFn: async (payload: { id: string; refund: number; note: string }) => {
      await apiClient.post(`/admin/deposits/${payload.id}/resolve`, {
        awardedRefundAmount: payload.refund,
        decisionNote: payload.note,
      })
    },
    onSuccess: () => {
      toast.success('Deposit dispute mediated & finalized!')
      setTarget(null)
      qc.invalidateQueries({ queryKey: ['admin-deposits'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to resolve dispute.'),
  })

  const openModal = (d: AdminDepositItem) => {
    setTarget(d)
    setAwardedRefund(String(Math.max(0, d.initialAmount - d.proposedDeduction)))
    setDecisionNote('Mediated based on itemized deduction evidence.')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Security Deposit Tracker &amp; Dispute Mediation</h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect deposit holdings, itemized deduction photo proofs, and mediate tenant-landlord disputes.
        </p>
        <div className="mt-3">
          <ExportButton
            name="deposits"
            rows={list}
            columns={{
              Property: (d) => d.propertyTitle,
              Tenant: (d) => d.tenantName,
              Owner: (d) => d.ownerName,
              Deposit: (d) => d.initialAmount,
              Deduction: (d) => d.proposedDeduction,
              Refunded: (d) => d.refundedAmount,
              Status: (d) => d.status,
              'Deduction reason': (d) => d.deductionReason,
              'Dispute reason': (d) => d.disputeReason,
            }}
          />
        </div>
      </div>

      <Card>
        <CardBody>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            </div>
          ) : list.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No security deposit ledger records yet.</p>
          ) : (
            <div className="space-y-4">
              {list.map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-800">{d.propertyTitle}</span>
                        <Badge
                          variant={
                            d.status === 'Disputed'
                              ? 'danger'
                              : d.status === 'Refunded' || d.status === 'ResolvedByAdmin'
                                ? 'success'
                                : 'warning'
                          }
                        >
                          {d.status}
                        </Badge>
                      </div>
                      <p className="text-slate-500 mt-0.5">
                        Tenant: <strong>{d.tenantName}</strong> · Owner: <strong>{d.ownerName}</strong>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-black text-base text-slate-900">Initial: ৳{d.initialAmount.toLocaleString()}</p>
                      <p className="text-slate-500">Proposed Deduction: ৳{d.proposedDeduction.toLocaleString()}</p>
                    </div>
                  </div>

                  {d.deductionReason && (
                    <p className="bg-slate-50 rounded-lg p-2.5 text-slate-700">
                      <strong>Owner Claim:</strong> {d.deductionReason}
                    </p>
                  )}
                  {d.disputeReason && (
                    <p className="bg-rose-50 rounded-lg p-2.5 text-rose-800">
                      <strong>Tenant Dispute:</strong> {d.disputeReason}
                    </p>
                  )}

                  {(d.ownerProofImages.length > 0 || d.tenantProofImages.length > 0) && (
                    <div className="flex flex-wrap gap-2">
                      {d.ownerProofImages.map((u, idx) => (
                        <a key={`o-${idx}`} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer">
                          <img src={resolveMediaUrl(u)} alt="Owner Proof" className="h-14 w-20 object-cover rounded-lg border border-slate-200" />
                        </a>
                      ))}
                      {d.tenantProofImages.map((u, idx) => (
                        <a key={`t-${idx}`} href={resolveMediaUrl(u)} target="_blank" rel="noreferrer">
                          <img src={resolveMediaUrl(u)} alt="Tenant Proof" className="h-14 w-20 object-cover rounded-lg border border-rose-200" />
                        </a>
                      ))}
                    </div>
                  )}

                  {d.adminDecisionNote && (
                    <p className="text-emerald-700 font-semibold">
                      Admin Ruling (Refund ৳{(d.adminAwardedRefund ?? d.refundedAmount).toLocaleString()}): {d.adminDecisionNote}
                    </p>
                  )}

                  {(d.status === 'Disputed' || d.status === 'DeductionProposed' || d.status === 'Held') && (
                    <div className="flex justify-end">
                      <Button size="sm" variant="primary" onClick={() => openModal(d)}>
                        <Scale className="h-3.5 w-3.5" /> Mediate &amp; Settle
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-800">Binding Admin Deposit Mediation</h3>
            <p className="text-xs text-slate-500">
              {target.propertyTitle} · Original Deposit: <strong>৳{target.initialAmount.toLocaleString()}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Awarded Refund to Tenant (BDT)</label>
              <input
                type="number"
                min="0"
                max={target.initialAmount}
                value={awardedRefund}
                onChange={(e) => setAwardedRefund(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Mediation Ruling Note</label>
              <textarea
                rows={3}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button>
              <Button
                variant="success"
                isLoading={resolveMutation.isPending}
                onClick={() =>
                  resolveMutation.mutate({
                    id: target.id,
                    refund: Number(awardedRefund) || 0,
                    note: decisionNote,
                  })
                }
              >
                <CheckCircle2 className="h-4 w-4" /> Finalize Ruling
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
