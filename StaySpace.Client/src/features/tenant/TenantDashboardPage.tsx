import React from 'react';
import { useTr } from '../../lib/tr';
import { BedDouble, CreditCard, FileText, Home, TrendingUp, Wrench, Loader2, MapPin, DoorOpen } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { TenancyInvites } from './TenancyInvites';
import { RentAlertBanner } from '../../components/billing/RentAlertBanner';
import { useAuthStore } from '../../store/authStore';
import { Link } from 'react-router-dom';
import apiClient from '../../lib/apiClient';

interface ActiveTenancy {
  id: string;
  propertyTitle: string;
  area: string;
  roomNumber: string;
  seatLabel: string;
  monthlyRent: number;
  moveInDate: string;
  status: string;
}

interface InvoiceSummary {
  id: string;
  month: string;
  amount: number;
  status: 'Pending' | 'Paid' | 'Overdue';
  dueDate: string;
  paidAt?: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const TenantDashboardPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [activeTenancy, setActiveTenancy] = React.useState<ActiveTenancy | null>(null);
  const [invoices, setInvoices] = React.useState<InvoiceSummary[]>([]);
  const [pendingDue, setPendingDue] = React.useState(0);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function loadDashboard() {
      if (!user?.id) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        // Load bookings and manual residency check-ins
        const [bRes, compRes] = await Promise.all([
          apiClient.get(`/client/bookings/tenant/${user.id}`).catch(() => ({ data: [] })),
          apiClient.get('/client/tenant-compliance/me').catch(() => ({ data: null })),
        ]);
        const bookings = bRes.data?.data ?? bRes.data ?? [];
        const compliance = compRes.data?.data ?? compRes.data;
        const activeManual = (compliance?.residencyHistory ?? []).find(
          (h: any) => h.status === 'Active',
        );
        const activeBooking =
          bookings.find((b: any) => b.status === 'CheckedIn') ||
          bookings.find((b: any) => b.status === 'Approved') ||
          bookings.find((b: any) => b.status === 'Pending');

        if (activeBooking) {
          setActiveTenancy({
            id: activeBooking.id,
            propertyTitle: activeBooking.propertyTitle || 'StaySpace Residence',
            area: activeBooking.propertyArea || 'Dhaka',
            roomNumber: activeBooking.roomNumber || 'N/A',
            seatLabel: activeBooking.seatLabel || 'Bed A',
            monthlyRent: activeBooking.monthlyRent || 0,
            moveInDate: activeBooking.moveInDate ? new Date(activeBooking.moveInDate).toLocaleDateString() : 'N/A',
            status: activeBooking.status || 'CheckedIn',
          });
        } else if (activeManual) {
          setActiveTenancy({
            id: activeManual.id,
            propertyTitle: activeManual.propertyTitle || 'StaySpace Residence',
            area: activeManual.propertyArea || activeManual.thana || 'Dhaka',
            roomNumber: activeManual.roomNumber || 'N/A',
            seatLabel: activeManual.seatLabel || 'Active Residency',
            monthlyRent: activeManual.monthlyRent || 0,
            moveInDate: activeManual.moveInDate ? new Date(activeManual.moveInDate).toLocaleDateString() : 'N/A',
            status: 'CheckedIn',
          });
        } else {
          setActiveTenancy(null);
        }

        // Load invoices
        const iRes = await apiClient.get(`/client/billing/tenant/${user.id}/invoices`);
        const rawInvs = iRes.data?.data ?? iRes.data ?? [];
        const mapped: InvoiceSummary[] = rawInvs.map((inv: any) => ({
          id: inv.id,
          month: inv.month && inv.month <= 12 ? `${MONTH_NAMES[inv.month - 1]} ${inv.year}` : `Cycle ${inv.month}/${inv.year}`,
          amount: inv.totalAmount,
          status: (inv.status === 1 || inv.status === 'Paid') ? 'Paid' : (inv.status === 2 || inv.status === 'Overdue') ? 'Overdue' : 'Pending',
          dueDate: inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : 'N/A',
          paidAt: inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : undefined,
        }));
        setInvoices(mapped);
        const due = mapped.filter((i) => i.status !== 'Paid').reduce((s, i) => s + i.amount, 0);
        setPendingDue(due);
      } catch (err) {
        console.error('Failed to load tenant dashboard', err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, [user?.id]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
        <p className="text-slate-500 font-medium">{tr("Loading your tenant portal...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          {tr("Good morning,")}{' '} {user?.fullName?.split(' ')[0] || tr("Tenant")}
        </h1>
        <p className="text-slate-500 mt-1">{tr("Here is your verified accommodation portal.")}</p>
      </div>

      {/* Automated 1st-5th Monthly Rent Reminder Banner */}
      <RentAlertBanner />
      <TenancyInvites />

      {/* Current Tenancy Card */}
      {activeTenancy ? (
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-teal-600 to-teal-700 px-6 py-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-teal-100 text-sm">{tr("Current Active Tenancy")}</p>
                <h2 className="text-xl font-bold text-white mt-1">{activeTenancy.propertyTitle}</h2>
                <p className="text-teal-200 text-sm mt-1 flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {activeTenancy.area}
                </p>
              </div>
              <Badge variant={activeTenancy.status === 'CheckedIn' ? 'success' : 'info'}>
                {activeTenancy.status}
              </Badge>
            </div>
          </div>
          <CardBody>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Room")}</p>
                <p className="font-semibold text-slate-800 mt-1">{tr("Room")}{' '} {activeTenancy.roomNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Seat / Bed")}</p>
                <p className="font-semibold text-slate-800 mt-1">{activeTenancy.seatLabel}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Monthly Rent")}</p>
                <p className="font-semibold text-teal-700 mt-1">৳{activeTenancy.monthlyRent.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Move-In Date")}</p>
                <p className="font-semibold text-slate-800 mt-1">{activeTenancy.moveInDate}</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/portal/tenant/invoices" className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors">
                <CreditCard className="h-4 w-4" /> {' '}{tr("Pay Rent")}
              </Link>
              <Link to="/portal/tenant/leave-notice" className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-5 py-2.5 text-sm font-medium text-amber-800 hover:bg-amber-100 transition-colors">
                <DoorOpen className="h-4 w-4" /> {' '}{tr("Leave Form (1-Month Notice)")}
              </Link>
              <Link to="/portal/tenant/complaints" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors">
                <Wrench className="h-4 w-4" /> {' '}{tr("Report Issue")}
              </Link>
              <Link to="/portal/tenant/agreement" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors">
                <FileText className="h-4 w-4" /> {' '}{tr("View Agreement")}
              </Link>
            </div>
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardBody className="py-10 text-center">
            <Home className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-bold text-slate-700">{tr("No Active Tenancy Found")}</h3>
            <p className="text-sm text-slate-500 max-w-sm mx-auto mt-1 mb-4">
              {tr("You are currently registered as a seeker/tenant. Find a hostel or mess and submit a booking request.")}
            </p>
            <Link to="/search" className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700">
              {tr("Find Accommodations")}
            </Link>
          </CardBody>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Pending Due")}</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">৳{pendingDue.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Monthly Rent")}</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">৳{(activeTenancy?.monthlyRent || 0).toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Home className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Status")}</p>
              <p className="text-lg font-bold text-emerald-700 mt-0.5">{activeTenancy?.status || tr("Active Member")}</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Recent Invoices */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-slate-800">{tr("Recent Invoices")}</h2>
          <Link to="/portal/tenant/invoices" className="text-sm font-medium text-teal-600 hover:text-teal-700">
            {tr("View All →")}
          </Link>
        </div>
        <div className="space-y-3">
          {invoices.length === 0 ? (
            <p className="text-sm text-slate-400 py-4">{tr("No recent billing activity.")}</p>
          ) : (
            invoices.slice(0, 3).map((inv) => (
              <Card key={inv.id}>
                <CardBody className="py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-800">{inv.month}</p>
                      <p className="text-xs text-slate-400">{tr("Due:")}{' '} {inv.dueDate}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-slate-800">৳{inv.amount.toLocaleString()}</span>
                      <Badge variant={inv.status === 'Paid' ? 'success' : 'warning'}>{inv.status}</Badge>
                    </div>
                  </div>
                </CardBody>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
