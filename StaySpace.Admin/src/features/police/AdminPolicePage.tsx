import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Shield, IdCard, ClipboardList, Check, X, Loader2 } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient, { resolveMediaUrl } from '../../lib/apiClient'

interface PoliceOfficerRecord {
  id: string
  userId: string
  fullName: string
  email: string
  phone: string
  badgeNumber: string
  rank: string
  thanaName: string
  district: string
  verificationStatus: string
  adminNote?: string
  queryCount: number
}

interface TenantDocumentItem {
  id: string
  documentType: string
  fileUrl: string
  documentNumber?: string
  verificationStatus: string
}

interface AdminTenantCompliance {
  userId: string
  fullName: string
  email: string
  phone: string
  nidNumber: string
  fatherOrMotherName: string
  permanentAddress: string
  emergencyContactPhone: string
  verificationStatus: string
  adminNote?: string
  documents: TenantDocumentItem[]
}

interface PoliceAccessLogRecord {
  id: string
  officerEmail: string
  badgeNumber: string
  thanaName: string
  queryType: string
  searchQuery: string
  caseReferenceNumber: string
  reason: string
  matchedCount: number
  accessedAt: string
}

const verificationBadge = (status: string) => {
  if (status === 'Verified') return <Badge variant="success">Verified</Badge>
  if (status === 'Pending') return <Badge variant="warning">Pending</Badge>
  if (status === 'Rejected') return <Badge variant="danger">Rejected</Badge>
  return <Badge variant="neutral">{status}</Badge>
}

export default function AdminPolicePage() {
  const [tab, setTab] = useState<'officers' | 'tenants' | 'logs'>('officers')
  const qc = useQueryClient()

  const { data: officers = [], isLoading: offLoading } = useQuery<PoliceOfficerRecord[]>({
    queryKey: ['admin-police-officers'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/police/officers')
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: tenants = [], isLoading: tenLoading } = useQuery<AdminTenantCompliance[]>({
    queryKey: ['admin-tenant-profiles'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/police/tenant-profiles')
      return res.data?.data ?? res.data ?? []
    },
  })

  const { data: logs = [], isLoading: logLoading } = useQuery<PoliceAccessLogRecord[]>({
    queryKey: ['admin-police-logs'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/police/access-logs')
      return res.data?.data ?? res.data ?? []
    },
  })

  const officerMutation = useMutation({
    mutationFn: async ({ profileId, status }: { profileId: string; status: 'Verified' | 'Rejected' }) => {
      await apiClient.post(`/admin/police/officers/${profileId}/moderate`, {
        status,
        adminNote: status === 'Verified' ? 'Badge & Thana credentials verified by Admin' : 'Credentials could not be confirmed',
      })
    },
    onSuccess: (_, v) => {
      toast.success(`Police officer marked as ${v.status}`)
      qc.invalidateQueries({ queryKey: ['admin-police-officers'] })
    },
    onError: () => toast.error('Failed to update Police officer verification status'),
  })

  const tenantMutation = useMutation({
    mutationFn: async ({ userId, status }: { userId: string; status: 'Verified' | 'Rejected' }) => {
      await apiClient.post(`/admin/police/tenant-profiles/${userId}/moderate`, {
        status,
        adminNote: status === 'Verified' ? 'NID & residency documents verified' : 'Blurry or mismatched NID details',
      })
    },
    onSuccess: (_, v) => {
      toast.success(`Tenant NID profile marked as ${v.status}`)
      qc.invalidateQueries({ queryKey: ['admin-tenant-profiles'] })
    },
    onError: () => toast.error('Failed to moderate tenant profile'),
  })

  const pendingOfficers = officers.filter((o) => o.verificationStatus === 'Pending').length
  const pendingTenants = tenants.filter((t) => t.verificationStatus === 'Pending').length

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Police Verification &amp; Tenant NID Trust</h1>
        <p className="text-sm text-slate-500 mt-1">
          Verify law-enforcement officers before granting lookup access, moderate Tenant NID submissions, and inspect every Police query audit log.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Registered Police Officers</p>
            <p className="text-2xl font-bold text-slate-800 mt-1">{officers.length}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Pending Badge Approvals</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{pendingOfficers}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Pending Tenant NID Reviews</p>
            <p className="text-2xl font-bold text-indigo-600 mt-1">{pendingTenants}</p>
          </CardBody>
        </Card>
        <Card>
          <CardBody>
            <p className="text-xs font-medium text-slate-500">Logged Police Queries</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{logs.length}</p>
          </CardBody>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'officers' as const, label: `Police Officers (${officers.length})`, icon: Shield },
          { id: 'tenants' as const, label: `Tenant NID Reviews (${tenants.length})`, icon: IdCard },
          { id: 'logs' as const, label: `Police Access Audit (${logs.length})`, icon: ClipboardList },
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

      {tab === 'officers' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Police Officer Badge Roster</h2>
          </CardHeader>
          <CardBody>
            {offLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : officers.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No Police Officer registrations found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Officer</th>
                      <th className="py-3 pr-4">Badge &amp; Rank</th>
                      <th className="py-3 pr-4">Thana / District</th>
                      <th className="py-3 pr-4">Queries</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {officers.map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 pr-4">
                          <p className="font-semibold text-slate-800">{o.fullName}</p>
                          <p className="text-xs text-slate-400">{o.email} &middot; {o.phone}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-mono text-xs font-bold text-indigo-700">{o.badgeNumber}</p>
                          <p className="text-xs text-slate-500">{o.rank}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">
                          {o.thanaName}, {o.district}
                        </td>
                        <td className="py-3 pr-4 font-semibold text-slate-700">{o.queryCount}</td>
                        <td className="py-3 pr-4">{verificationBadge(o.verificationStatus)}</td>
                        <td className="py-3 text-right">
                          <div className="inline-flex gap-1.5">
                            {o.verificationStatus !== 'Verified' && (
                              <Button
                                size="sm"
                                variant="success"
                                disabled={officerMutation.isPending}
                                onClick={() => officerMutation.mutate({ profileId: o.id, status: 'Verified' })}
                              >
                                <Check className="h-3.5 w-3.5 mr-1" /> Verify
                              </Button>
                            )}
                            {o.verificationStatus !== 'Rejected' && (
                              <Button
                                size="sm"
                                variant="danger"
                                disabled={officerMutation.isPending}
                                onClick={() => officerMutation.mutate({ profileId: o.id, status: 'Rejected' })}
                              >
                                <X className="h-3.5 w-3.5 mr-1" /> Reject
                              </Button>
                            )}
                          </div>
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

      {tab === 'tenants' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Tenant NID Profiles &amp; Uploaded Documents</h2>
          </CardHeader>
          <CardBody>
            {tenLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : tenants.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No tenant NID profiles submitted yet.</p>
            ) : (
              <div className="space-y-4">
                {tenants.map((t) => (
                  <div
                    key={t.userId}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-800">{t.fullName}</span>
                        {verificationBadge(t.verificationStatus)}
                        <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                          NID: {t.nidNumber}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {t.email} &middot; {t.phone} &middot; Emergency: {t.emergencyContactPhone || 'N/A'}
                      </p>
                      <p className="text-xs text-slate-600">Permanent Address: {t.permanentAddress || 'N/A'}</p>
                      {t.documents.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {t.documents.map((d) => (
                            <a
                              key={d.id}
                              href={resolveMediaUrl(d.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                            >
                              {d.documentType} ({d.verificationStatus})
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {t.verificationStatus !== 'Verified' && (
                        <Button
                          size="sm"
                          variant="success"
                          disabled={tenantMutation.isPending}
                          onClick={() => tenantMutation.mutate({ userId: t.userId, status: 'Verified' })}
                        >
                          <Check className="h-3.5 w-3.5 mr-1" /> Verify NID
                        </Button>
                      )}
                      {t.verificationStatus !== 'Rejected' && (
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={tenantMutation.isPending}
                          onClick={() => tenantMutation.mutate({ userId: t.userId, status: 'Rejected' })}
                        >
                          <X className="h-3.5 w-3.5 mr-1" /> Reject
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

      {tab === 'logs' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold text-slate-800">Immutable Police Verification Audit Trail</h2>
          </CardHeader>
          <CardBody>
            {logLoading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
              </div>
            ) : logs.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No Police lookup queries logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Timestamp</th>
                      <th className="py-3 pr-4">Officer &amp; Badge</th>
                      <th className="py-3 pr-4">Scope &amp; Query</th>
                      <th className="py-3 pr-4">Case &amp; Justification</th>
                      <th className="py-3 text-right">Matches</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          {l.accessedAt ? format(new Date(l.accessedAt), 'dd MMM yyyy HH:mm') : 'N/A'}
                        </td>
                        <td className="py-3 pr-4">
                          <p className="font-mono text-xs font-bold text-indigo-700">{l.badgeNumber}</p>
                          <p className="text-xs text-slate-500">{l.officerEmail} &middot; {l.thanaName}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="info">{l.queryType}</Badge>
                          <p className="font-mono text-xs text-slate-800 mt-1">{l.searchQuery}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600 max-w-sm">{l.reason}</td>
                        <td className="py-3 text-right font-bold text-indigo-700">{l.matchedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  )
}
