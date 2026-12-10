import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { ShieldAlert, Scale, Download, Check, FileSpreadsheet } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { StatusState } from '../../components/ui/StatusState'
import apiClient from '../../lib/apiClient'

interface ScamRiskItem {
  propertyId: string
  propertyTitle: string
  area: string
  baseRent: number
  riskScore: number
  riskLevel: string
  indicators: string[]
  moderationNotice: string
}

interface DepositDisputeItem {
  id: string
  depositLedgerId: string
  propertyTitle: string
  reason: string
  status: string
  resolutionNote?: string
  createdAt: string
}

export default function AdminTrustOpsPage() {
  const [tab, setTab] = useState<'scam' | 'disputes'>('scam')
  const [exportStatus, setExportStatus] = useState<string>('')
  const [exportFrom, setExportFrom] = useState<string>('')
  const [exportTo, setExportTo] = useState<string>('')
  const [exporting, setExporting] = useState(false)
  const qc = useQueryClient()

  const { data: scamQueue = [], isLoading: scamLoading } = useQuery<ScamRiskItem[]>({
    queryKey: ['admin-scam-queue'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/roadmap/scam-review-queue')
      return res.data?.data ?? []
    },
  })

  const { data: disputes = [], isLoading: disputesLoading } = useQuery<DepositDisputeItem[]>({
    queryKey: ['admin-deposit-disputes'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/roadmap/disputes')
      return res.data?.data ?? []
    },
  })

  const resolveDisputeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post(`/admin/roadmap/disputes/${id}/resolve`, {
        resolutionNote: 'Mediated and resolved by SuperAdmin after reviewing ledger evidence.',
      })
    },
    onSuccess: () => {
      toast.success('Deposit dispute resolved')
      qc.invalidateQueries({ queryKey: ['admin-deposit-disputes'] })
    },
    onError: () => toast.error('Failed to resolve dispute'),
  })

  function buildExportQuery() {
    const params = new URLSearchParams()
    if (exportStatus) params.set('status', exportStatus)
    if (exportFrom) params.set('fromUtc', new Date(exportFrom).toISOString())
    if (exportTo) params.set('toUtc', new Date(`${exportTo}T23:59:59Z`).toISOString())
    const qs = params.toString()
    return qs ? `?${qs}` : ''
  }

  async function handleExport(format: 'csv' | 'xlsx') {
    try {
      setExporting(true)
      const res = await apiClient.get(`/admin/roadmap/reports/properties.${format}${buildExportQuery()}`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = url
      a.download = `stayspace-properties-${new Date().toISOString().slice(0, 10)}.${format}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success(`${format.toUpperCase()} report downloaded`)
    } catch {
      toast.error(`${format.toUpperCase()} export failed`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="h-6 w-6 text-amber-600" />
            Trust Operations, Scam Review &amp; Disputes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Explainable scam risk review queue (manual moderation only), deposit dispute mediation, and audited CSV/Excel exports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={exportStatus}
            onChange={(e) => setExportStatus(e.target.value)}
            aria-label="Filter export by status"
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="Approved">Approved &amp; Active</option>
            <option value="Pending">Pending Approval</option>
            <option value="Inactive">Inactive</option>
          </select>
          <input
            type="date"
            value={exportFrom}
            onChange={(e) => setExportFrom(e.target.value)}
            aria-label="Export from date"
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
          />
          <input
            type="date"
            value={exportTo}
            onChange={(e) => setExportTo(e.target.value)}
            aria-label="Export to date"
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700"
          />
          <Button variant="secondary" size="sm" disabled={exporting} onClick={() => handleExport('csv')}>
            <Download className="h-4 w-4 mr-1" /> CSV
          </Button>
          <Button size="sm" disabled={exporting} onClick={() => handleExport('xlsx')}>
            <FileSpreadsheet className="h-4 w-4 mr-1" /> Excel (.xlsx)
          </Button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('scam')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === 'scam' ? 'bg-amber-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Scam Risk Queue ({scamQueue.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('disputes')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === 'disputes' ? 'bg-indigo-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          <Scale className="inline h-4 w-4 mr-1" /> Deposit Disputes ({disputes.length})
        </button>
      </div>

      {tab === 'scam' ? (
        <Card>
          <CardHeader><h2 className="text-base font-semibold text-slate-900">Explainable Listing Risk Indicators</h2></CardHeader>
          <CardBody>
            {scamLoading ? (
              <StatusState variant="loading" message="Analyzing listing risk indicators..." />
            ) : scamQueue.length === 0 ? (
              <StatusState variant="empty" title="Clean Queue" message="No listings currently flagged with risk indicators." />
            ) : (
              <div className="space-y-3">
                {scamQueue.map((item) => (
                  <div key={item.propertyId} className="rounded-xl border border-slate-200 p-4 space-y-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{item.propertyTitle}</span>
                      <Badge variant={item.riskLevel === 'High' ? 'danger' : 'warning'}>
                        {item.riskLevel} Risk ({item.riskScore}/100)
                      </Badge>
                    </div>
                    <p className="text-slate-500">{item.area} · BDT {item.baseRent.toLocaleString()}/mo</p>
                    <ul className="list-disc pl-5 text-slate-700">
                      {item.indicators.map((ind, idx) => <li key={idx}>{ind}</li>)}
                    </ul>
                    <p className="text-[11px] text-slate-400 italic">{item.moderationNotice}</p>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardHeader><h2 className="text-base font-semibold text-slate-900">Deposit Dispute Mediation Queue</h2></CardHeader>
          <CardBody>
            {disputesLoading ? (
              <StatusState variant="loading" message="Loading deposit disputes..." />
            ) : disputes.length === 0 ? (
              <StatusState variant="empty" title="No Disputes" message="No deposit disputes recorded." />
            ) : (
              <div className="space-y-3">
                {disputes.map((d) => (
                  <div key={d.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{d.propertyTitle}</span>
                        <Badge variant={d.status === 'Resolved' ? 'success' : 'danger'}>{d.status}</Badge>
                      </div>
                      <p className="text-slate-700">{d.reason}</p>
                      {d.resolutionNote && <p className="text-emerald-700 italic">Resolution: {d.resolutionNote}</p>}
                    </div>
                    {d.status !== 'Resolved' && (
                      <Button size="sm" onClick={() => resolveDisputeMutation.mutate(d.id)} disabled={resolveDisputeMutation.isPending}>
                        <Check className="h-3.5 w-3.5 mr-1" /> Resolve Mediation
                      </Button>
                    )}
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
