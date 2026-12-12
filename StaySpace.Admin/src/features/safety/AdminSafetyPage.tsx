import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { CheckCircle2, Loader2, MapPin, ShieldAlert } from 'lucide-react'
import { Card, CardBody } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface AdminSosAlert {
  id: string
  userId: string
  userName: string
  userPhone: string
  triggeredVia: string
  latitude?: number
  longitude?: number
  message: string
  whatsAppShareUrl?: string
  status: string
  createdAt: string
  adminNote?: string
}

export default function AdminSafetyPage() {
  const qc = useQueryClient()
  const [resolving, setResolving] = useState<AdminSosAlert | null>(null)
  const [adminNote, setAdminNote] = useState('Called resident and verified safe.')

  const { data: alerts = [], isLoading } = useQuery<AdminSosAlert[]>({
    queryKey: ['admin-safety-alerts'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/safety/alerts')
      return res.data?.data ?? res.data ?? []
    },
  })

  const resolveMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) => {
      await apiClient.post(`/admin/safety/alerts/${id}/resolve`, { adminNote: note })
    },
    onSuccess: () => {
      toast.success('SOS alert marked resolved!')
      setResolving(null)
      qc.invalidateQueries({ queryKey: ['admin-safety-alerts'] })
    },
    onError: () => toast.error('Failed to resolve alert.'),
  })

  const activeCount = alerts.filter((a) => a.status === 'Active').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Women &amp; Solo Safety SOS Monitor</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live emergency SOS triggers and expired safe check-in timers escalated from StaySpace Safety Mode ({activeCount} active).
        </p>
      </div>

      <Card>
        <CardBody>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-rose-600" />
            </div>
          ) : alerts.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">No SOS alerts recorded.</p>
          ) : (
            <div className="space-y-3">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    a.status === 'Active' ? 'bg-rose-50/70 border-rose-200' : 'bg-slate-50 border-slate-100'
                  }`}
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.status === 'Active' ? (
                        <Badge variant="danger">ACTIVE SOS</Badge>
                      ) : (
                        <Badge variant="success">Resolved</Badge>
                      )}
                      <span className="font-bold text-sm text-slate-900">{a.userName}</span>
                      <span className="text-slate-500">{a.userPhone}</span>
                      <span className="font-mono text-slate-400">{a.triggeredVia}</span>
                    </div>
                    <p className="text-slate-700">{a.message}</p>
                    <div className="flex flex-wrap items-center gap-3 text-slate-500">
                      <span>{format(new Date(a.createdAt), 'dd MMM yyyy, hh:mm a')}</span>
                      {a.latitude && a.longitude && (
                        <a
                          href={`https://maps.google.com/?q=${a.latitude},${a.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-teal-700 font-semibold hover:underline"
                        >
                          <MapPin className="h-3.5 w-3.5" /> View Map ({a.latitude.toFixed(4)}, {a.longitude.toFixed(4)})
                        </a>
                      )}
                    </div>
                    {a.adminNote && <p className="text-emerald-700 font-medium">Admin Note: {a.adminNote}</p>}
                  </div>
                  {a.status === 'Active' && (
                    <Button size="sm" variant="success" onClick={() => setResolving(a)}>
                      <CheckCircle2 className="h-4 w-4" /> Mark Safe / Resolve
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {resolving && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2 text-rose-700">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-bold text-base">Resolve Safety Alert</h3>
            </div>
            <p className="text-xs text-slate-500">
              Confirm follow-up note for <strong>{resolving.userName}</strong>:
            </p>
            <input
              type="text"
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setResolving(null)}>Cancel</Button>
              <Button
                variant="success"
                isLoading={resolveMutation.isPending}
                onClick={() => resolveMutation.mutate({ id: resolving.id, note: adminNote })}
              >
                Confirm Safe &amp; Resolve
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
