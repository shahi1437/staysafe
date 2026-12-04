import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  DoorOpen,
  Loader2,
  Megaphone,
  Sparkles,
} from 'lucide-react'
import { Card, CardBody } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface AdminVacateNotice {
  id: string
  tenantId: string
  tenantName: string
  tenantPhone: string
  propertyId: string
  propertyTitle: string
  propertyArea: string
  propertyCity: string
  ownerId: string
  ownerName: string
  ownerPhone: string
  roomNumber?: string
  seatLabel?: string
  monthlyRent: number
  requestedMoveOutDate: string
  submittedAt: string
  daysUntilMoveOut: number
  isOneMonthCompliant: boolean
  isEarlyLeaveException: boolean
  reason: string
  comments?: string
  forwardingPhone?: string
  status: 'PendingReview' | 'Acknowledged' | 'AdListed' | 'Completed' | 'Withdrawn'
  ownerAcknowledgedAt?: string
  ownerNote?: string
  adminNote?: string
  linkedAdvertisementId?: string
  adPublishedAt?: string
}

const statusBadge = (status: AdminVacateNotice['status']) => {
  switch (status) {
    case 'PendingReview':
      return <Badge variant="warning">Pending Re-List</Badge>
    case 'Acknowledged':
      return <Badge variant="info">Owner Acknowledged</Badge>
    case 'AdListed':
      return <Badge variant="success">Ad Live on Site</Badge>
    case 'Completed':
      return <Badge variant="indigo">Completed</Badge>
    default:
      return <Badge variant="neutral">{status}</Badge>
  }
}

export default function AdminVacateNoticesPage() {
  const qc = useQueryClient()
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [publishTarget, setPublishTarget] = useState<AdminVacateNotice | null>(null)
  const [adTitle, setAdTitle] = useState('')
  const [adDescription, setAdDescription] = useState('')
  const [adMonthlyRent, setAdMonthlyRent] = useState('')
  const [adDurationDays, setAdDurationDays] = useState('30')
  const [adminNote, setAdminNote] = useState('Published live from tenant 1-month leave notice')

  const { data: notices = [], isLoading } = useQuery<AdminVacateNotice[]>({
    queryKey: ['admin-vacate-notices', filterStatus],
    queryFn: async () => {
      const qs = filterStatus !== 'All' ? `?status=${encodeURIComponent(filterStatus)}` : ''
      const res = await apiClient.get(`/admin/vacate-notices${qs}`)
      return res.data?.data ?? res.data ?? []
    },
  })

  const publishAdMutation = useMutation({
    mutationFn: async (payload: {
      noticeId: string
      title: string
      description: string
      monthlyRent: number
      durationDays: number
      adminNote: string
    }) => {
      const res = await apiClient.post(`/admin/vacate-notices/${payload.noticeId}/publish-ad`, {
        title: payload.title,
        description: payload.description,
        monthlyRent: payload.monthlyRent,
        durationDays: payload.durationDays,
        adminNote: payload.adminNote,
      })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Upcoming vacancy advertisement published live!')
      setPublishTarget(null)
      qc.invalidateQueries({ queryKey: ['admin-vacate-notices'] })
      qc.invalidateQueries({ queryKey: ['admin-advertisements'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to publish vacancy advertisement.')
    },
  })

  const completeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post(`/admin/vacate-notices/${id}/complete`)
    },
    onSuccess: () => {
      toast.success('Handover completed & seat released.')
      qc.invalidateQueries({ queryKey: ['admin-vacate-notices'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Could not complete notice.'),
  })

  const rentAlertMutation = useMutation({
    mutationFn: async (simulateWindow: boolean) => {
      const res = await apiClient.post(`/admin/vacate-notices/trigger-rent-alerts?simulateWindow=${simulateWindow}`)
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Monthly rent alerts processed cleanly!')
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to dispatch rent reminders.'),
  })

  const openPublishModal = (n: AdminVacateNotice) => {
    const moveOutStr = format(new Date(n.requestedMoveOutDate), 'dd MMM yyyy')
    const unitParts = [n.roomNumber ? `Room ${n.roomNumber}` : null, n.seatLabel].filter(Boolean).join(' / ')
    setPublishTarget(n)
    setAdTitle(
      unitParts
        ? `Available from ${moveOutStr}: ${n.propertyTitle} (${unitParts})`
        : `Available from ${moveOutStr}: ${n.propertyTitle}`,
    )
    setAdDescription(
      `Upcoming vacancy available from ${moveOutStr}. ${unitParts ? `Unit: ${unitParts}. ` : ''}Verified residence in ${n.propertyArea}${n.propertyCity ? `, ${n.propertyCity}` : ''}. Advance bookings open now.`,
    )
    setAdMonthlyRent(String(n.monthlyRent || 6500))
    setAdDurationDays('30')
    setAdminNote('Published free from 1-month leave notice')
  }

  const awaitingReListCount = notices.filter(
    (n) => n.status === 'PendingReview' || n.status === 'Acknowledged',
  ).length
  const listedCount = notices.filter((n) => n.status === 'AdListed').length
  const compliantCount = notices.filter((n) => n.isOneMonthCompliant).length

  return (
    <div className="space-y-6">
      {/* Header + 1-5th Rent Trigger Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Vacate Notices &amp; Re-Listing Queue</h1>
          <p className="text-sm text-slate-500 mt-1">
            Review 1-month tenant leave forms to publish upcoming vacancy ads before move-out, or run the 1st–5th monthly rent reminder cycle.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            isLoading={rentAlertMutation.isPending}
            onClick={() => rentAlertMutation.mutate(false)}
          >
            <BellRing className="h-4 w-4" /> Run 1st–5th Rent Check
          </Button>
          <Button
            variant="primary"
            size="sm"
            isLoading={rentAlertMutation.isPending}
            onClick={() => rentAlertMutation.mutate(true)}
          >
            <Sparkles className="h-4 w-4" /> Send 1–5th Demo Alert
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <DoorOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Awaiting Vacancy Ad</p>
              <p className="text-xl font-bold text-slate-800">{awaitingReListCount}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Megaphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Vacancy Ads Listed</p>
              <p className="text-xl font-bold text-slate-800">{listedCount}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">30-Day Compliant Notices</p>
              <p className="text-xl font-bold text-slate-800">{compliantCount}</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Status Filters */}
      <div className="flex flex-wrap gap-2">
        {['All', 'PendingReview', 'Acknowledged', 'AdListed', 'Completed', 'Withdrawn'].map((st) => (
          <button
            key={st}
            onClick={() => setFilterStatus(st)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
              filterStatus === st
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Queue List */}
      <Card>
        <CardBody>
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            </div>
          ) : notices.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              No vacate leave notices matching this filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-3">Tenant</th>
                    <th className="py-3 px-3">Property &amp; Unit</th>
                    <th className="py-3 px-3">Owner</th>
                    <th className="py-3 px-3">Move-Out Date</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {notices.map((n) => (
                    <tr key={n.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-800">{n.tenantName}</p>
                        <p className="text-xs text-slate-500">{n.forwardingPhone || n.tenantPhone}</p>
                        <p className="text-[11px] text-slate-400">Reason: {n.reason}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-800">{n.propertyTitle}</p>
                        <p className="text-xs text-slate-500">
                          {n.propertyArea}
                          {n.roomNumber ? ` • Room ${n.roomNumber}` : ''}
                          {n.seatLabel ? ` • ${n.seatLabel}` : ''}
                        </p>
                        <p className="text-xs font-semibold text-teal-700">৳{n.monthlyRent.toLocaleString()}/mo</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <p className="font-medium text-slate-700">{n.ownerName}</p>
                        <p className="text-slate-400">{n.ownerPhone}</p>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <p className="font-bold text-slate-800">
                          {format(new Date(n.requestedMoveOutDate), 'dd MMM yyyy')}
                        </p>
                        <p className="text-slate-500">
                          {n.daysUntilMoveOut >= 0 ? `${n.daysUntilMoveOut}d left` : 'Due now'}
                        </p>
                        {n.isEarlyLeaveException ? (
                          <Badge variant="warning" className="mt-1">Early Leave</Badge>
                        ) : (
                          <Badge variant="success" className="mt-1">1-Mo Notice</Badge>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {statusBadge(n.status)}
                        {n.adPublishedAt && (
                          <p className="text-[11px] text-emerald-700 mt-1">
                            Ad Live {format(new Date(n.adPublishedAt), 'dd MMM')}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                        {(n.status === 'PendingReview' || n.status === 'Acknowledged') && (
                          <Button size="sm" variant="primary" onClick={() => openPublishModal(n)}>
                            <Megaphone className="h-3.5 w-3.5" /> Publish Vacancy Ad
                          </Button>
                        )}
                        {n.status === 'AdListed' && (
                          <Button
                            size="sm"
                            variant="success"
                            isLoading={completeMutation.isPending}
                            onClick={() => completeMutation.mutate(n.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Complete Handover
                          </Button>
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

      {/* Publish Vacancy Ad Modal */}
      {publishTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div>
              <h3 className="text-lg font-bold text-slate-800">Publish Upcoming Vacancy Ad</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tenant <strong>{publishTarget.tenantName}</strong> is vacating{' '}
                <strong>{publishTarget.propertyTitle}</strong> on{' '}
                {format(new Date(publishTarget.requestedMoveOutDate), 'dd MMM yyyy')}.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Advertisement Headline</label>
                <input
                  type="text"
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={adDescription}
                  onChange={(e) => setAdDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Monthly Rent (BDT)</label>
                  <input
                    type="number"
                    min="500"
                    value={adMonthlyRent}
                    onChange={(e) => setAdMonthlyRent(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Listing Duration (Days)</label>
                  <input
                    type="number"
                    min="7"
                    max="180"
                    value={adDurationDays}
                    onChange={(e) => setAdDurationDays(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">Admin Audit Note</label>
                <input
                  type="text"
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPublishTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                isLoading={publishAdMutation.isPending}
                onClick={() =>
                  publishAdMutation.mutate({
                    noticeId: publishTarget.id,
                    title: adTitle,
                    description: adDescription,
                    monthlyRent: Number(adMonthlyRent) || publishTarget.monthlyRent,
                    durationDays: Number(adDurationDays) || 30,
                    adminNote,
                  })
                }
              >
                <Megaphone className="h-4 w-4" /> Publish Live on Site
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
