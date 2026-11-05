import { useQuery } from '@tanstack/react-query'
import { Users, Building2, DollarSign, BarChart3 } from 'lucide-react'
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

const mockAnalytics: SystemAnalytics = {
  totalOwners: 1240, totalProperties: 3892, totalActiveTenants: 8104,
  totalRevenueThisMonth: 4210500, occupancyRate: 78.4,
  pendingKycCount: 14, pendingModerationCount: 9,
}

const mockKyc: OwnerKycRecord[] = [
  { id: '1', ownerName: 'Rashed Karim', email: 'rashed@mail.com', phone: '01700000001', businessName: 'Karim Properties', nidNumber: '1234567890', nidDocumentUrl: '', propertyCount: 3, verificationStatus: 'Pending', submittedAt: '2026-10-28T10:00:00Z' },
  { id: '2', ownerName: 'Fariha Noor', email: 'fariha@mail.com', phone: '01700000002', businessName: 'Noor Estates', nidNumber: '0987654321', nidDocumentUrl: '', propertyCount: 1, verificationStatus: 'Pending', submittedAt: '2026-10-27T09:00:00Z' },
  { id: '3', ownerName: 'Sohel Rana', email: 'sohel@mail.com', phone: '01700000003', businessName: 'Rana Homes', nidNumber: '1122334455', nidDocumentUrl: '', propertyCount: 5, verificationStatus: 'Pending', submittedAt: '2026-10-26T08:00:00Z' },
]

const mockProperties: PropertyModerationItem[] = [
  { id: '1', title: 'Luxury Flat, Gulshan-2', ownerName: 'Rashed Karim', propertyType: 'Apartment', area: 'Gulshan', city: 'Dhaka', coverImageUrl: '', submittedAt: '2026-10-28T11:00:00Z', status: 'Pending' },
  { id: '2', title: 'Studio Room, Mirpur', ownerName: 'Fariha Noor', propertyType: 'Studio', area: 'Mirpur', city: 'Dhaka', coverImageUrl: '', submittedAt: '2026-10-27T10:00:00Z', status: 'Pending' },
]

const revenueData = [
  { month: 'Jan', revenue: 2100000 }, { month: 'Feb', revenue: 2450000 },
  { month: 'Mar', revenue: 2800000 }, { month: 'Apr', revenue: 3100000 },
  { month: 'May', revenue: 2900000 }, { month: 'Jun', revenue: 3500000 },
  { month: 'Jul', revenue: 3800000 }, { month: 'Aug', revenue: 3600000 },
  { month: 'Sep', revenue: 4000000 }, { month: 'Oct', revenue: 4210500 },
]

async function fetchAnalytics(): Promise<SystemAnalytics> {
  try {
    const res = await apiClient.get('/admin/analytics')
    return res.data
  } catch { return mockAnalytics }
}

export default function DashboardPage() {
  const { data: analytics } = useQuery({ queryKey: ['analytics'], queryFn: fetchAnalytics, initialData: mockAnalytics })

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold text-slate-900">Dashboard Overview</h1>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Owners" value={analytics.totalOwners.toLocaleString()} change={8.2} icon={<Building2 className="h-5 w-5" />} color="indigo" />
        <StatCard title="Active Tenants" value={analytics.totalActiveTenants.toLocaleString()} change={5.4} icon={<Users className="h-5 w-5" />} color="emerald" />
        <StatCard title="Monthly Revenue (BDT)" value={`৳${(analytics.totalRevenueThisMonth / 1000000).toFixed(1)}M`} change={12.7} icon={<DollarSign className="h-5 w-5" />} color="amber" />
        <StatCard title="Occupancy Rate" value={`${analytics.occupancyRate}%`} change={-2.1} icon={<BarChart3 className="h-5 w-5" />} color="sky" />
      </div>

      {/* Revenue Chart */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold text-slate-700">Monthly Revenue Trend (BDT)</h2>
        </CardHeader>
        <CardBody>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={revenueData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `৳${(v / 1000000).toFixed(1)}M`} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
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
              {mockKyc.map((kyc) => (
                <div key={kyc.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{kyc.ownerName}</p>
                    <p className="text-xs text-slate-400">{kyc.businessName} · {kyc.propertyCount} properties</p>
                  </div>
                  <Link to="/admin/kyc">
                    <Button variant="secondary" size="sm">Review</Button>
                  </Link>
                </div>
              ))}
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
              {mockProperties.map((prop) => (
                <div key={prop.id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{prop.title}</p>
                    <p className="text-xs text-slate-400">{prop.ownerName} · {prop.city}</p>
                  </div>
                  <Link to="/admin/moderation">
                    <Button variant="secondary" size="sm">Review</Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  )
}
