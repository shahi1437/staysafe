import React from 'react';
import { useTr } from '../../lib/tr';
import { Link } from 'react-router-dom';
import {
  Building2,
  Users,
  CreditCard,
  BedDouble,
  CheckCircle,
  XCircle,
  PlusCircle,
  ArrowUpRight,
  Clock,
  Wrench,
  Loader2,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import { TodayPanel } from './TodayPanel';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface BookingRequest {
  id: string;
  applicantName: string;
  propertyTitle: string;
  unit: string;
  moveInDate: string;
  depositAmount: number;
  status: 'Pending' | 'Approved' | 'Rejected' | 'CheckedIn';
}

export const OwnerDashboardPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [requests, setRequests] = React.useState<BookingRequest[]>([]);
  const [stats, setStats] = React.useState({
    totalProperties: 0,
    totalBeds: 0,
    occupiedBeds: 0,
    monthlyRevenue: 0,
    pendingRequests: 0,
  });
  const [loading, setLoading] = React.useState(true);

  const loadDashboard = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      // Fetch properties
      const pRes = await apiClient.get(`/client/properties/owner/${user.id}`);
      const properties = pRes.data?.data ?? pRes.data ?? [];

      let beds = 0;
      let occupied = 0;
      let revenue = 0;

      properties.forEach((p: any) => {
        const rooms = p.rooms || [];
        rooms.forEach((r: any) => {
          (r.seats || []).forEach((s: any) => {
            beds++;
            if (s.status === 2 || s.status === 'Occupied') {
              occupied++;
              revenue += (s.seatRent || p.baseRent || 0);
            }
          });
        });
        if (rooms.length === 0) {
          const t = p.totalSeatCount || 4;
          const o = Math.max(0, t - (p.availableSeatCount ?? 1));
          beds += t;
          occupied += o;
          revenue += o * (p.baseRent || 6000);
        }
      });

      // Fetch bookings
      const bRes = await apiClient.get(`/client/bookings/owner/${user.id}`);
      const bookings = bRes.data?.data ?? bRes.data ?? [];
      const mappedRequests: BookingRequest[] = bookings.map((b: any) => ({
        id: b.id,
        applicantName: b.applicantName || 'Seeker Applicant',
        propertyTitle: b.propertyTitle || 'Property',
        unit: `Room ${b.roomNumber || 'N/A'} - ${b.seatLabel || 'Seat'}`,
        moveInDate: b.moveInDate ? new Date(b.moveInDate).toLocaleDateString() : 'Immediate',
        depositAmount: b.bookingFee || 2000,
        status: b.status || 'Pending',
      }));

      const pendingCount = mappedRequests.filter((r) => r.status === 'Pending').length;

      setRequests(mappedRequests);
      setStats({
        totalProperties: properties.length,
        totalBeds: beds,
        occupiedBeds: occupied,
        monthlyRevenue: revenue,
        pendingRequests: pendingCount,
      });
    } catch (err) {
      console.error('Failed to load owner dashboard', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleUpdateStatus = async (id: string, newStatus: 'Approved' | 'Rejected') => {
    try {
      await apiClient.patch(`/client/bookings/${id}/status?status=${newStatus}`);
      toast.success(`Booking ${newStatus.toLowerCase()}.`);
      loadDashboard();
    } catch {
      toast.error(tr("Failed to update booking status."));
    }
  };

  const occupancyRate = stats.totalBeds > 0 ? Math.round((stats.occupiedBeds / stats.totalBeds) * 100) : 0;
  const pendingList = requests.filter((r) => r.status === 'Pending');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">
            {tr("Welcome back,")}{' '} {user?.fullName?.split(' ')[0] || tr("Landlord")}
          </h1>
          <p className="text-slate-500 mt-1">
            {tr("Real-time portfolio management and tenant activity.")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/portal/owner/properties/new">
            <Button variant="primary" size="md">
              <PlusCircle className="h-4 w-4" /> {' '}{tr("Add Property")}
            </Button>
          </Link>
        </div>
      </div>

      <TodayPanel pendingBookings={pendingList.length} />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium">{tr("Properties Listed")}</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{stats.totalProperties}</p>
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-0.5 mt-1">
                  {tr("All Active")}
                </span>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                <Building2 className="h-6 w-6" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium">{tr("Bed Occupancy")}</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{occupancyRate}%</p>
                <span className="text-xs text-slate-500 font-medium mt-1 block">
                  {stats.occupiedBeds} / {stats.totalBeds} {' '}{tr("beds")}
                </span>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <BedDouble className="h-6 w-6" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium">{tr("Estimated Revenue")}</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">৳{(stats.monthlyRevenue / 1000).toFixed(0)}k</p>
                <span className="text-xs text-emerald-600 font-medium flex items-center gap-0.5 mt-1">
                  {tr("Active Leases")}
                </span>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CreditCard className="h-6 w-6" />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400 font-medium">{tr("Pending Requests")}</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{stats.pendingRequests}</p>
                <span className="text-xs text-amber-600 font-medium mt-1 block">
                  {tr("Action Required")}
                </span>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                <Clock className="h-6 w-6" />
              </div>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Pending Applications Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-800">{tr("Pending Booking Applications")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {tr("Applicants and residents waiting for your approval to pay deposit.")}
              </p>
            </div>
            <Link to="/portal/owner/bookings" className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
              {tr("View All (")}{requests.length}) <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </CardHeader>
        <CardBody className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 text-teal-600 animate-spin mr-2" />
              <span className="text-sm text-slate-500">{tr("Checking pending requests...")}</span>
            </div>
          ) : pendingList.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              <CheckCircle className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
              {tr("No pending applications! All incoming requests have been processed.")}
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingList.map((req) => (
                <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-sm">{req.applicantName}</span>
                      <Badge variant="warning">{tr("Pending")}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {req.propertyTitle} · <span className="font-medium text-teal-700">{req.unit}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {tr("Move-in:")}{' '} {req.moveInDate} · Advance Deposit: ৳{req.depositAmount.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      variant="primary"
                      size="sm"
                      className="bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => handleUpdateStatus(req.id, 'Approved')}
                    >
                      <CheckCircle className="h-4 w-4" /> {' '}{tr("Approve")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 hover:bg-rose-50"
                      onClick={() => handleUpdateStatus(req.id, 'Rejected')}
                    >
                      <XCircle className="h-4 w-4" /> {' '}{tr("Reject")}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
