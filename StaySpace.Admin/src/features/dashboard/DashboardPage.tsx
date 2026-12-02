import { useQuery } from '@tanstack/react-query'
import { Users, Building2, DollarSign, BarChart3, Loader2, AlertTriangle } from 'lucide-react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { StatCard } from '../../components/ui/StatCard'
import { Card, CardHeader, CardBody } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Link } from 'react-router-dom'
import apiClient from '../../lib/apiClient'
import type { SystemAnalytics, OwnerKycRecord, PropertyModerationItem } from '../../types/admin.types'

async function fetchAnalytics(): Promise<SystemAnalytics> {
  const res = await apiClient.get('/admin/analytics')
  return res.data?.data ?? res.data
}

async function fetchPendingKyc(): Promise<OwnerKycRecord[]> {
  const res = await apiClient.get('/admin/owner-kyc')
  return (res.data?.data ?? res.data ?? []).filter((k: any) => k.verificationStatus === 'Pending')
}

async function fetchPendingModeration(): Promise<PropertyModerationItem[]> {
  const res = await apiClient.get('/admin/property-moderation')
  return (res.data?.data ?? res.data ?? []).filter((p: any) => p.status === 'Pending')
}

export default function DashboardPage() {
  const { data: analytics, isLoading, isError } = useQuery({
    queryKey: ['analytics'],
    queryFn: fetchAnalytics,
  })

  const { data: pendingKyc = [] } = useQuery({
    queryKey: ['dashboard-pending-kyc'],
    queryFn: fetchPendingKyc,
  })

  const { data: pendingProps = [] } = useQuery({
    queryKey: ['dashboard-pending-props'],
    queryFn: fetchPendingModeration,
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin mr-3" />
        <span className="text-slate-600 font-medium">Loading live analytics...</span>
      </div>
    )
  }

  if (isError || !analytics) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-500 mb-3" />
        <p className="text-slate-700 font-semibold">Unable to load platform analytics from API.</p>
        <p className="text-xs text-slate-500 mt-1">Ensure you are authenticated as SuperAdmin and the backend server is reachable.</p>
      </div>
    )
  }

  const chartData = analytics.monthlyRevenueTrend ?? []

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold text-slate-900">Dashboard Overview</h1>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Owners" value={analytics.totalOwners.toLocaleString()} icon={<Building2 className="h-5 w-5" />} color="indigo" />
        <StatCard title="Active Tenants" value={analytics.totalActiveTenants.toLocaleString()} icon={<Users className="h-5 w-5" />} color="emerald" />
        <StatCard title="Monthly Revenue (BDT)" value={`৳${analytics.totalRevenueThisMonth.toLocaleString()}`} icon={<DollarSign className="h-5 w-5" />} color="amber" />
        <StatCard title="Occupancy Rate" value={`${analytics.occupancyRate}%`} icon={<BarChart3 className="h-5 w-5" />} color="sky" />
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-slate-700">6-Month Collected Revenue Trend (BDT)</h2>
        </CardHeader>
        <CardBody>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `৳${Number(v).toLocaleString()}`} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(v: any) => [`৳${Number(v).toLocaleString()}`, 'Revenue']} />
              <Area type="monotone" dataKey="revenue" stroke="#6366f1" strokeWidth={2} fill="url(#revGradient)" />
            </AreaChart>
          </ResponsiveContainer>
        </CardBody>
      </Card>

      {/* Pending Lists */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Pending KYC Verifications</h2>
            <Badge variant="warning">{analytics.pendingKycCount} pending</Badge>
          </CardHeader>
          <CardBody className="p-0">
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {pendingKyc.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No owners currently waiting for KYC verification.
                </div>
              ) : (
                pendingKyc.map((kyc) => (
                  <div key={kyc.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{kyc.ownerName}</p>
                      <p className="text-xs text-slate-400">{kyc.businessName} · NID: {kyc.nidNumber}</p>
                    </div>
                    <Link to="/admin/kyc">
                      <Button variant="secondary" size="sm">Review</Button>
                    </Link>
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Pending Property Approvals</h2>
            <Badge variant="warning">{analytics.pendingModerationCount} pending</Badge>
          </CardHeader>
          <CardBody className="p-0">
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {pendingProps.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  All properties have been moderated and approved.
                </div>
              ) : (
                pendingProps.map((prop) => (
                  <div key={prop.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{prop.title}</p>
                      <p className="text-xs text-slate-400">{prop.ownerName} · {prop.city}</p>
                    </div>
                    <Link to="/admin/moderation">
                      <Button variant="secondary" size="sm">Review</Button>
                    </Link>
                  </div>
                ))
              )}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
