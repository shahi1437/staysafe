import React from 'react';
import { useTr } from '../../lib/tr';
import {
  CalendarCheck,
  CheckCircle,
  XCircle,
  UserCheck,
  FileText,
  MapPin,
  Phone,
  Mail,
  Filter,
  Loader2,
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import type { BookingStatus } from '../../types/property.types';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface BookingEntry {
  id: string;
  applicantName: string;
  applicantPhone: string;
  applicantEmail: string;
  propertyTitle: string;
  roomNumber: string;
  seatLabel: string;
  moveInDate: string;
  depositAmount: number;
  isDepositPaid: boolean;
  monthlyRent: number;
  status: BookingStatus;
  createdAt: string;
}

const statusVariant: Record<BookingStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral'> = {
  Pending: 'warning',
  Approved: 'info',
  CheckedIn: 'success',
  Rejected: 'danger',
  Cancelled: 'neutral',
  Completed: 'neutral',
};

export const OwnerBookingsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [bookings, setBookings] = React.useState<BookingEntry[]>([]);
  const [filter, setFilter] = React.useState<string>('All');
  const [loading, setLoading] = React.useState(true);

  const loadBookings = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/bookings/owner/${user.id}`);
      const raw = res.data?.data ?? res.data ?? [];
      const mapped: BookingEntry[] = raw.map((b: any) => ({
        id: b.id,
        applicantName: b.applicantName || 'Applicant (Seeker)',
        applicantPhone: b.applicantPhone || 'N/A',
        applicantEmail: b.applicantEmail || 'N/A',
        propertyTitle: b.propertyTitle || 'Property',
        roomNumber: b.roomNumber || 'N/A',
        seatLabel: b.seatLabel || 'Whole Unit',
        moveInDate: b.moveInDate ? new Date(b.moveInDate).toLocaleDateString() : 'N/A',
        depositAmount: b.bookingFee || 2000,
        isDepositPaid: Boolean(b.isDepositPaid),
        monthlyRent: b.monthlyRent || 6000,
        status: (b.status || 'Pending') as BookingStatus,
        createdAt: b.createdAt ? new Date(b.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
      }));
      setBookings(mapped);
    } catch (err) {
      console.error('Failed to load owner bookings', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleUpdateStatus = async (id: string, newStatus: 'Approved' | 'Rejected') => {
    try {
      await apiClient.patch(`/client/bookings/${id}/status?status=${newStatus}`);
      toast.success(`Booking request marked as ${newStatus}.`);
      loadBookings();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to update booking status."));
    }
  };

  const handleCheckIn = async (id: string) => {
    try {
      await apiClient.post(`/client/bookings/${id}/check-in`);
      toast.success(tr("Tenant checked in successfully! Seat marked Occupied."));
      loadBookings();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to execute check-in."));
    }
  };

  const filtered = filter === 'All' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Booking Applications")}</h1>
          <p className="text-slate-500 mt-1">
            {tr("Review seeker rental requests, verify deposit payments, approve agreements, and check in tenants.")}
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {['All', 'Pending', 'Approved', 'CheckedIn', 'Completed', 'Rejected'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                filter === s
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Fetching booking applications...")}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <CalendarCheck className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Applications Found")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 text-sm">
            {filter === 'All'
              ? tr("No booking applications have been submitted yet.")
              : `No requests with status '${filter}'.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => (
            <Card key={b.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <CardBody className="p-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Applicant & Unit */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 font-bold">
                        {b.applicantName.charAt(0)}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-slate-800">{b.applicantName}</h3>
                          <Badge variant={statusVariant[b.status]}>{b.status}</Badge>
                          <Badge variant={b.isDepositPaid ? 'success' : 'warning'}>
                            {b.isDepositPaid ? tr("Deposit Paid") : tr("Deposit Unpaid")}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3 text-slate-400" />
                            {b.applicantPhone}
                          </span>
                          <span className="flex items-center gap-1">
                            <Mail className="h-3 w-3 text-slate-400" />
                            {b.applicantEmail}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div>
                        <p className="text-slate-400">{tr("Target Property")}</p>
                        <p className="font-semibold text-slate-800 mt-0.5">{b.propertyTitle}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Allocated Unit")}</p>
                        <p className="font-semibold text-teal-700 mt-0.5">{tr("Room")}{' '} {b.roomNumber} ({b.seatLabel})</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Move-In Date")}</p>
                        <p className="font-semibold text-slate-700 mt-0.5">{b.moveInDate}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Agreed Rent")}</p>
                        <p className="font-semibold text-slate-800 mt-0.5">৳{b.monthlyRent.toLocaleString()} /mo</p>
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-row lg:flex-col items-end justify-between gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <span className="text-xs text-slate-400">{tr("Applied:")}{' '} {b.createdAt}</span>

                    <div className="flex gap-2">
                      {b.status === 'Pending' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => handleUpdateStatus(b.id, 'Approved')}
                          >
                            <CheckCircle className="h-4 w-4" /> {' '}{tr("Approve")}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 hover:bg-rose-50"
                            onClick={() => handleUpdateStatus(b.id, 'Rejected')}
                          >
                            <XCircle className="h-4 w-4" /> {' '}{tr("Reject")}
                          </Button>
                        </>
                      )}

                      {b.status === 'Approved' && (
                        <Button
                          variant="primary"
                          size="sm"
                          className="bg-teal-600 hover:bg-teal-700"
                          onClick={() => handleCheckIn(b.id)}
                        >
                          <UserCheck className="h-4 w-4" /> {' '}{tr("Complete Check-In")}
                        </Button>
                      )}

                      {b.status === 'Completed' && (
                        <span className="text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                          {tr("Moved out")}
                        </span>
                      )}

                      {b.status === 'CheckedIn' && (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100 flex items-center gap-1.5">
                          <CheckCircle className="h-3.5 w-3.5" /> {' '}{tr("Checked-In & Resident")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
