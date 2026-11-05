import React from 'react';
import { BedDouble, CreditCard, FileText, Home, TrendingUp, Wrench } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { useAuthStore } from '../../store/authStore';
import { Link } from 'react-router-dom';

const MOCK_TENANCY = {
  propertyTitle: 'Dhanmondi Boys Hostel',
  area: 'Dhanmondi, Dhaka',
  roomNumber: '204',
  seatLabel: 'Bed B',
  monthlyRent: 6500,
  moveInDate: '2026-01-01',
  nextDueDate: '2026-11-01',
  pendingDue: 0,
};

const RECENT_INVOICES = [
  { month: 'October 2026', amount: 6500, status: 'Pending' as const, dueDate: '2026-11-01' },
  { month: 'September 2026', amount: 6500, status: 'Paid' as const, paidAt: '2026-10-05' },
  { month: 'August 2026', amount: 6500, status: 'Paid' as const, paidAt: '2026-09-03' },
];

export const TenantDashboardPage: React.FC = () => {
  const { user } = useAuthStore();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Good morning, {user?.fullName?.split(' ')[0]} 👋</h1>
        <p className="text-slate-500 mt-1">Here's your tenancy overview.</p>
      </div>

      {/* Current Tenancy Card */}
      <Card className="overflow-hidden">
        <div className="bg-gradient-to-r from-teal-600 to-teal-700 px-6 py-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-teal-100 text-sm">Current Tenancy</p>
              <h2 className="text-xl font-bold text-white mt-1">{MOCK_TENANCY.propertyTitle}</h2>
              <p className="text-teal-200 text-sm mt-1">{MOCK_TENANCY.area}</p>
            </div>
            <Badge variant="success">Active</Badge>
          </div>
        </div>
        <CardBody>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Room</p>
              <p className="font-semibold text-slate-800 mt-1">Room {MOCK_TENANCY.roomNumber}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Seat</p>
              <p className="font-semibold text-slate-800 mt-1">{MOCK_TENANCY.seatLabel}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Monthly Rent</p>
              <p className="font-semibold text-teal-700 mt-1">৳{MOCK_TENANCY.monthlyRent.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">Next Due</p>
              <p className="font-semibold text-slate-800 mt-1">{MOCK_TENANCY.nextDueDate}</p>
            </div>
          </div>
          <div className="mt-5 flex gap-3">
            <Link to="/portal/tenant/invoices" className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors">
              <CreditCard className="h-4 w-4" /> Pay Rent
            </Link>
            <Link to="/portal/tenant/agreement" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
              <FileText className="h-4 w-4" /> View Agreement
            </Link>
          </div>
        </CardBody>
      </Card>

      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Monthly Rent', value: '৳6,500', icon: Home, color: 'bg-teal-50 text-teal-600' },
          { label: 'Due This Month', value: '৳6,500', icon: CreditCard, color: 'bg-amber-50 text-amber-600' },
          { label: 'Total Paid (2026)', value: '৳58,500', icon: TrendingUp, color: 'bg-emerald-50 text-emerald-600' },
          { label: 'Open Complaints', value: '1', icon: Wrench, color: 'bg-rose-50 text-rose-600' },
        ].map((stat) => (
          <Card key={stat.label}>
            <CardBody className="flex items-center gap-4">
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${stat.color}`}>
                <stat.icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400">{stat.label}</p>
                <p className="font-bold text-slate-800">{stat.value}</p>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Recent Invoices */}
      <Card>
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Recent Invoices</h2>
          <Link to="/portal/tenant/invoices" className="text-sm text-teal-600 hover:underline">View all</Link>
        </div>
        <div className="divide-y divide-slate-50">
          {RECENT_INVOICES.map((inv) => (
            <div key={inv.month} className="flex items-center justify-between px-6 py-4">
              <div>
                <p className="font-medium text-slate-800 text-sm">{inv.month}</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {inv.status === 'Paid' ? `Paid on ${inv.paidAt}` : `Due: ${inv.dueDate}`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-semibold text-slate-800">৳{inv.amount.toLocaleString()}</span>
                <Badge variant={inv.status === 'Paid' ? 'success' : 'warning'}>{inv.status}</Badge>
                {inv.status === 'Pending' && (
                  <Link
                    to="/portal/tenant/invoices"
                    className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-700 transition-colors"
                  >
                    Pay Now
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { to: '/portal/tenant/bookings', icon: BedDouble, label: 'My Bookings' },
          { to: '/portal/tenant/invoices', icon: CreditCard, label: 'Pay Rent' },
          { to: '/portal/tenant/agreement', icon: FileText, label: 'My Agreement' },
          { to: '/portal/tenant/complaints', icon: Wrench, label: 'Report Issue' },
        ].map(({ to, icon: Icon, label }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-center gap-3 rounded-2xl border border-slate-100 bg-white p-6 hover:border-teal-200 hover:shadow-md transition-all text-center"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Icon className="h-6 w-6" />
            </div>
            <span className="text-sm font-medium text-slate-700">{label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

