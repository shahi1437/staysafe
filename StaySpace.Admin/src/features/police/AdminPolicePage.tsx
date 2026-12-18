import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { Shield, IdCard, ClipboardList, Check, X, Loader2, UserPlus } from 'lucide-react'
import { Card, CardBody, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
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
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<{ id: string; email: string } | null>(null)
  const [officerForm, setOfficerForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    badgeNumber: '',
    rank: 'Sub-Inspector',
    thanaName: '',
    district: 'Dhaka',
  })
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

  const emailMutation = useMutation({
    mutationFn: (v: { id: string; email: string }) => apiClient.put(`/admin/police/officers/${v.id}/email`, { email: v.email }),
    onSuccess: () => {
      toast.success('Email saved. Sign-in codes now go there.')
      setEditing(null)
      qc.invalidateQueries({ queryKey: ['admin-police-officers'] })
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'The email was not saved.'),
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

  const createOfficerMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/admin/police/officers', { ...officerForm, autoVerify: true })
    },
    onSuccess: () => {
      toast.success('Police Officer account created & verified!')
      setCreateOpen(false)
      setOfficerForm({
        fullName: '',
        email: '',
        phone: '',
        password: '',
        badgeNumber: '',
        rank: 'Sub-Inspector',
        thanaName: '',
        district: 'Dhaka',
      })
      qc.invalidateQueries({ queryKey: ['admin-police-officers'] })
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to provision Police Officer.')
    },
  })

  const pendingOfficers = officers.filter((o) => o.verificationStatus === 'Pending').length
  const pendingTenants = tenants.filter((t) => t.verificationStatus === 'Pending').length

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Police Verification &amp; Tenant NID Trust</h1>
          <p className="text-sm text-slate-500 mt-1">
            Provision law-enforcement accounts, moderate Tenant NID submissions, and inspect every Police lookup audit log.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <UserPlus className="h-4 w-4" /> Provision Police Officer
        </Button>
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
                          {editing?.id === o.id ? (
                            <form
                              className="mt-1 flex flex-wrap items-center gap-2"
                              onSubmit={(e) => {
                                e.preventDefault()
                                emailMutation.mutate(editing)
                              }}
                            >
                              <input
                                type="email"
                                required
                                autoFocus
                                aria-label="Officer email"
                                maxLength={150}
                                className="h-8 w-56 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900"
                                value={editing.email}
                                onChange={(e) => setEditing({ id: o.id, email: e.target.value })}
                              />
                              <Button size="sm" type="submit" disabled={emailMutation.isPending}>Save</Button>
                              <button type="button" className="text-xs font-semibold text-slate-600 cursor-pointer" onClick={() => setEditing(null)}>Cancel</button>
                            </form>
                          ) : (
                            <p className="text-xs text-slate-500">
                              {o.email} &middot; {o.phone}{' '}
                              <button type="button" className="font-semibold text-indigo-700 hover:underline cursor-pointer" onClick={() => setEditing({ id: o.id, email: o.email })}>
                                Change email
                              </button>
                            </p>
                          )}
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

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setCreateOpen(false)} />
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Provision Police Officer Account</h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">Use the officer's real email. Every sign-in needs a code that is sent there.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                createOfficerMutation.mutate()
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Officer Full Name"
                  placeholder="e.g. SI Rafiqul Islam"
                  value={officerForm.fullName}
                  onChange={(e) => setOfficerForm({ ...officerForm, fullName: e.target.value })}
                  required
                />
                <Input
                  label="Official Email"
                  type="email"
                  placeholder="officer@police.gov.bd"
                  value={officerForm.email}
                  onChange={(e) => setOfficerForm({ ...officerForm, email: e.target.value })}
                  required
                />
                <Input
                  label="Phone Number"
                  placeholder="017XXXXXXXX"
                  value={officerForm.phone}
                  onChange={(e) => setOfficerForm({ ...officerForm, phone: e.target.value })}
                  required
                />
                <Input
                  label="Password (min 6 chars)"
                  type="password"
                  value={officerForm.password}
                  onChange={(e) => setOfficerForm({ ...officerForm, password: e.target.value })}
                  required
                />
                <Input
                  label="Badge / BP No."
                  placeholder="e.g. DMP-BP-4012"
                  value={officerForm.badgeNumber}
                  onChange={(e) => setOfficerForm({ ...officerForm, badgeNumber: e.target.value })}
                  required
                />
                <Input
                  label="Rank"
                  value={officerForm.rank}
                  onChange={(e) => setOfficerForm({ ...officerForm, rank: e.target.value })}
                  required
                />
                <Input
                  label="Thana / Police Station"
                  placeholder="e.g. Dhanmondi Model Thana"
                  value={officerForm.thanaName}
                  onChange={(e) => setOfficerForm({ ...officerForm, thanaName: e.target.value })}
                  required
                />
                <Input
                  label="District"
                  value={officerForm.district}
                  onChange={(e) => setOfficerForm({ ...officerForm, district: e.target.value })}
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" isLoading={createOfficerMutation.isPending}>
                  Create &amp; Verify Account
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
