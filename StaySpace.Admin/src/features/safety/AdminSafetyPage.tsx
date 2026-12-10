import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import {
  ShieldCheck,
  AlertTriangle,
  Check,
  X,
  RotateCcw,
  MapPin,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface PropertySafetyProfile {
  id: string
  propertyId: string
  propertyTitle: string
  propertyArea: string
  propertyCity: string
  ownerName: string
  hasCctv: boolean
  has24x7Guard: boolean
  hasFemaleOnlyZone: boolean
  hasSecureEntry: boolean
  hasWellLitStreet: boolean
  hasFemaleCaretaker: boolean
  curfewInfo?: string
  safetyNotes?: string
  safetyScore: number
  isAdminVerified: boolean
  verificationStatus: string
  verifiedAt?: string
  adminNote?: string
  updatedAt: string
}

interface NotificationChannelStatus {
  channel: string
  status: string
  recipientsCount: number
  detail?: string
}

interface SafetyCheckInIncident {
  id: string
  userId: string
  userFullName?: string
  propertyId?: string
  propertyTitle?: string
  propertyArea?: string
  visitTitle: string
  durationMinutes: number
  createdAt: string
  expectedCheckInAt: string
  checkedInAt?: string
  sosTriggeredAt?: string
  sosNote?: string
  escalatedAt?: string
  resolvedAt?: string
  resolutionNote?: string
  status: string
  locationConsentGranted: boolean
  lastKnownLatitude?: number
  lastKnownLongitude?: number
  notificationDeliveries: NotificationChannelStatus[]
}

interface SafetyAuditLogItem {
  id: string
  actorEmail: string
  action: string
  targetType: string
  targetId: string
  details: string
  createdAt: string
}

function verificationBadge(status: string) {
  if (status === 'Verified') return <Badge variant="success">Verified</Badge>
  if (status === 'PendingReview') return <Badge variant="warning">Pending Review</Badge>
  if (status === 'Rejected' || status === 'Revoked') return <Badge variant="danger">{status}</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

function incidentBadge(status: string) {
  if (status === 'SosTriggered') return <Badge variant="danger">SOS Triggered</Badge>
  if (status === 'Overdue') return <Badge variant="warning">Overdue</Badge>
  if (status === 'Resolved') return <Badge variant="success">Resolved</Badge>
  if (status === 'Safe') return <Badge variant="success">Safe</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

export default function AdminSafetyPage() {
  const [tab, setTab] = useState<'profiles' | 'incidents' | 'audit'>('profiles')
  const [profileStatusFilter, setProfileStatusFilter] = useState<string>('')
  const [incidentStatusFilter, setIncidentStatusFilter] = useState<string>('')
  const [noteModal, setNoteModal] = useState<{
    kind: 'profile' | 'incident'
    id: string
    title: string
    action?: 'Verify' | 'Reject' | 'Revoke'
  } | null>(null)
  const [noteText, setNoteText] = useState('')
  const qc = useQueryClient()

  const { data: profiles = [], isLoading: profilesLoading, refetch: refetchProfiles } = useQuery<PropertySafetyProfile[]>({
    queryKey: ['admin-safety-profiles', profileStatusFilter],
    queryFn: async () => {
      const qs = profileStatusFilter ? `?status=${encodeURIComponent(profileStatusFilter)}` : ''
      const res = await apiClient.get(`/admin/safety/profiles${qs}`)
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: incidents = [], isLoading: incidentsLoading, refetch: refetchIncidents } = useQuery<SafetyCheckInIncident[]>({
    queryKey: ['admin-safety-incidents', incidentStatusFilter],
    queryFn: async () => {
      const qs = incidentStatusFilter ? `?status=${encodeURIComponent(incidentStatusFilter)}` : ''
      const res = await apiClient.get(`/admin/safety/incidents${qs}`)
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: auditLogs = [], isLoading: auditLoading, isError: auditError, refetch: refetchAudit } = useQuery<SafetyAuditLogItem[]>({
    queryKey: ['admin-safety-audit-logs'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/safety/audit-logs?limit=100')
      return res.data?.data ?? res.data ?? []
    },
  })

  const moderateMutation = useMutation({
    mutationFn: async ({ propertyId, action, adminNote }: { propertyId: string; action: 'Verify' | 'Reject' | 'Revoke'; adminNote?: string }) => {
      const res = await apiClient.post(`/admin/safety/profiles/${propertyId}/moderate`, {
        action,
        adminNote: adminNote?.trim() || undefined,
      })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Safety profile updated')
      qc.invalidateQueries({ queryKey: ['admin-safety-profiles'] })
      qc.invalidateQueries({ queryKey: ['admin-safety-audit-logs'] })
      setNoteModal(null)
      setNoteText('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Moderation failed'
      toast.error(msg)
    },
  })

  const resolveMutation = useMutation({
    mutationFn: async ({ checkInId, resolutionNote }: { checkInId: string; resolutionNote: string }) => {
      const res = await apiClient.post(`/admin/safety/incidents/${checkInId}/resolve`, {
        resolutionNote,
      })
      return res.data
    },
    onSuccess: (res) => {
      toast.success(res?.message || 'Incident resolved')
      qc.invalidateQueries({ queryKey: ['admin-safety-incidents'] })
      qc.invalidateQueries({ queryKey: ['admin-safety-audit-logs'] })
      setNoteModal(null)
      setNoteText('')
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to resolve incident'
      toast.error(msg)
    },
  })

  const activeIncidentCount = incidents.filter((i) => i.status === 'SosTriggered' || i.status === 'Overdue').length
  const pendingProfileCount = profiles.filter((p) => p.verificationStatus === 'PendingReview').length

  function openProfileModal(p: PropertySafetyProfile, action: 'Verify' | 'Reject' | 'Revoke') {
    setNoteModal({ kind: 'profile', id: p.propertyId, title: `${action}: ${p.propertyTitle}`, action })
    setNoteText(action === 'Verify' ? 'Safety facilities verified against listing details.' : '')
  }

  function openResolveModal(inc: SafetyCheckInIncident) {
    setNoteModal({ kind: 'incident', id: inc.id, title: `Resolve Incident: ${inc.visitTitle}` })
    setNoteText('Contacted user / emergency contact and confirmed safety status.')
  }

  function submitModal() {
    if (!noteModal) return
    if (noteModal.kind === 'profile' && noteModal.action) {
      moderateMutation.mutate({ propertyId: noteModal.id, action: noteModal.action, adminNote: noteText })
    } else if (noteModal.kind === 'incident') {
      if (!noteText.trim()) {
        toast.error('Resolution note is required.')
        return
      }
      resolveMutation.mutate({ checkInId: noteModal.id, resolutionNote: noteText.trim() })
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-indigo-600" />
            Women &amp; Solo Safety Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify owner-submitted property safety profiles and manage SOS / overdue check-in incidents.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            refetchProfiles()
            refetchIncidents()
            refetchAudit()
          }}
        >
          <RefreshCw className="h-4 w-4 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Summary Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Pending Verifications</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{pendingProfileCount}</p>
            </div>
            <ShieldCheck className="h-8 w-8 text-amber-500/80" />
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Active SOS / Overdue</p>
              <p className="mt-1 text-2xl font-bold text-rose-600">{activeIncidentCount}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-rose-500/80" />
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Verified Profiles</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {profiles.filter((p) => p.isAdminVerified).length}
              </p>
            </div>
            <Check className="h-8 w-8 text-emerald-500/80" />
          </CardBody>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setTab('profiles')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'profiles' ? 'bg-indigo-600 text-white' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Property Safety Verifications ({profiles.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('incidents')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'incidents' ? 'bg-rose-600 text-white' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          SOS &amp; Overdue Incidents ({incidents.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            tab === 'audit' ? 'bg-slate-800 text-white' : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Audit History ({auditLogs.length})
        </button>
      </div>

      {tab === 'profiles' ? (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Safety Verification Queue</h2>
            <select
              value={profileStatusFilter}
              onChange={(e) => setProfileStatusFilter(e.target.value)}
              aria-label="Filter safety profiles by status"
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
            {profilesLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading safety profiles...
              </div>
            ) : profiles.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No property safety profiles found for the selected filter.
              </p>
            ) : (
              <div className="space-y-4">
                {profiles.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{p.propertyTitle}</h3>
                        {verificationBadge(p.verificationStatus)}
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
                          Score: {p.safetyScore}/100
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {p.propertyArea}, {p.propertyCity} · Owner: {p.ownerName || 'N/A'} · Updated {format(new Date(p.updatedAt), 'dd MMM yyyy, HH:mm')}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {p.hasCctv && <Badge variant="neutral">CCTV</Badge>}
                        {p.has24x7Guard && <Badge variant="neutral">24/7 Guard</Badge>}
                        {p.hasFemaleOnlyZone && <Badge variant="neutral">Female-Only Zone</Badge>}
                        {p.hasSecureEntry && <Badge variant="neutral">Secure Entry</Badge>}
                        {p.hasWellLitStreet && <Badge variant="neutral">Well-Lit Entrance/Street</Badge>}
                        {p.hasFemaleCaretaker && <Badge variant="neutral">Female Caretaker</Badge>}
                      </div>
                      {p.curfewInfo && (
                        <p className="text-xs text-slate-700">
                          <span className="font-semibold">Curfew / Entry Policy:</span> {p.curfewInfo}
                        </p>
                      )}
                      {p.safetyNotes && (
                        <p className="text-xs text-slate-600">
                          <span className="font-semibold">Owner Notes:</span> {p.safetyNotes}
                        </p>
                      )}
                      {p.verifiedAt && (
                        <p className="text-xs text-emerald-700">
                          Verified on {format(new Date(p.verifiedAt), 'dd MMM yyyy, HH:mm')}
                        </p>
                      )}
                      {p.adminNote && (
                        <p className="text-xs text-slate-500 italic">Admin Note: {p.adminNote}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!p.isAdminVerified && (
                        <Button
                          size="sm"
                          onClick={() => openProfileModal(p, 'Verify')}
                          disabled={moderateMutation.isPending}
                        >
                          <Check className="h-4 w-4 mr-1" /> Verify
                        </Button>
                      )}
                      {p.verificationStatus !== 'Rejected' && !p.isAdminVerified && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => openProfileModal(p, 'Reject')}
                          disabled={moderateMutation.isPending}
                        >
                          <X className="h-4 w-4 mr-1" /> Reject
                        </Button>
                      )}
                      {p.isAdminVerified && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openProfileModal(p, 'Revoke')}
                          disabled={moderateMutation.isPending}
                        >
                          <RotateCcw className="h-4 w-4 mr-1" /> Revoke
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      ) : tab === 'incidents' ? (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">SOS &amp; Overdue Check-In Incidents</h2>
            <select
              value={incidentStatusFilter}
              onChange={(e) => setIncidentStatusFilter(e.target.value)}
              aria-label="Filter incidents by status"
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
            >
              <option value="">All Incidents (SOS / Overdue / Resolved)</option>
              <option value="SosTriggered">SOS Triggered</option>
              <option value="Overdue">Overdue</option>
              <option value="Resolved">Resolved</option>
            </select>
          </CardHeader>
          <CardBody>
            {incidentsLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading incidents...
              </div>
            ) : incidents.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No safety incidents recorded.</p>
            ) : (
              <div className="space-y-4">
                {incidents.map((inc) => (
                  <div
                    key={inc.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{inc.visitTitle}</h3>
                        {incidentBadge(inc.status)}
                        {inc.userFullName && (
                          <span className="text-xs font-medium text-slate-500">User: {inc.userFullName}</span>
                        )}
                      </div>
                      {inc.propertyTitle && (
                        <p className="text-xs text-slate-600">
                          Property: <span className="font-semibold">{inc.propertyTitle}</span>
                          {inc.propertyArea ? ` (${inc.propertyArea})` : ''}
                        </p>
                      )}
                      {inc.sosNote && (
                        <p className="text-xs font-medium text-rose-700">SOS Note: {inc.sosNote}</p>
                      )}
                      <div className="flex flex-wrap gap-4 text-xs text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Started: {format(new Date(inc.createdAt), 'dd MMM yyyy, HH:mm')}
                        </span>
                        <span>Expected: {format(new Date(inc.expectedCheckInAt), 'dd MMM yyyy, HH:mm')}</span>
                        {inc.sosTriggeredAt && (
                          <span className="font-semibold text-rose-600">
                            SOS: {format(new Date(inc.sosTriggeredAt), 'dd MMM yyyy, HH:mm')}
                          </span>
                        )}
                        {inc.escalatedAt && (
                          <span className="font-semibold text-amber-600">
                            Escalated: {format(new Date(inc.escalatedAt), 'dd MMM yyyy, HH:mm')}
                          </span>
                        )}
                      </div>
                      {inc.notificationDeliveries && inc.notificationDeliveries.length > 0 && (
                        <div className="flex flex-wrap gap-2 text-[11px] pt-1">
                          {inc.notificationDeliveries.map((d) => (
                            <span
                              key={d.channel}
                              title={d.detail}
                              className="rounded bg-slate-100 px-2 py-0.5 text-slate-700"
                            >
                              {d.channel}: {d.status}
                            </span>
                          ))}
                        </div>
                      )}
                      {inc.locationConsentGranted && inc.lastKnownLatitude != null && inc.lastKnownLongitude != null ? (
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${inc.lastKnownLatitude}&mlon=${inc.lastKnownLongitude}#map=16/${inc.lastKnownLatitude}/${inc.lastKnownLongitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline pt-1"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          View Consented Location ({inc.lastKnownLatitude.toFixed(5)}, {inc.lastKnownLongitude.toFixed(5)})
                        </a>
                      ) : (
                        <p className="text-xs text-slate-400">Location not shared (no user consent or unavailable).</p>
                      )}
                      {inc.resolvedAt && (
                        <p className="text-xs text-emerald-700 pt-1">
                          Resolved {format(new Date(inc.resolvedAt), 'dd MMM yyyy, HH:mm')}
                          {inc.resolutionNote ? ` — "${inc.resolutionNote}"` : ''}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0">
                      {(inc.status === 'SosTriggered' || inc.status === 'Overdue') && (
                        <Button size="sm" onClick={() => openResolveModal(inc)}>
                          <Check className="h-4 w-4 mr-1" /> Resolve Incident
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
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-900">Immutable Safety Audit History</h2>
          </CardHeader>
          <CardBody>
            {auditLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading audit logs...
              </div>
            ) : auditError ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-rose-600 font-medium">
                  Failed to load safety audit history. Please try again.
                </p>
                <Button variant="secondary" size="sm" onClick={() => refetchAudit()}>
                  Retry
                </Button>
              </div>
            ) : auditLogs.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">No safety audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="neutral">{log.action}</Badge>
                        <span className="font-semibold text-slate-800">{log.actorEmail}</span>
                        <span className="text-slate-400">({log.targetType})</span>
                      </div>
                      <p className="text-slate-600">{log.details}</p>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {format(new Date(log.createdAt), 'dd MMM yyyy, HH:mm')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Action Note Modal */}
      {noteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{noteModal.title}</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {noteModal.kind === 'incident' ? 'Resolution Audit Note (required)' : 'Verification / Moderation Note (optional)'}
              </label>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                maxLength={500}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                placeholder="Enter audit note..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setNoteModal(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={submitModal}
                disabled={moderateMutation.isPending || resolveMutation.isPending}
              >
                {moderateMutation.isPending || resolveMutation.isPending ? 'Saving...' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
