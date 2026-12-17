import React from 'react';
import { useTr } from '../../lib/tr';
import { KeyProgress } from '../../components/ui/KeyProgress';
import { openReceipt } from '../../lib/receipt';
import { TenancyInvites } from './TenancyInvites';
import { Link } from 'react-router-dom';
import { CalendarCheck, MapPin, ArrowRight, XCircle, CreditCard, Download, Loader2 } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PaymentGatewayModal } from '../../components/payments/PaymentGatewayModal';
import toast from 'react-hot-toast';
import type { BookingStatus } from '../../types/property.types';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface BookingItem {
  id: string;
  propertyTitle: string;
  propertyArea: string;
  propertyCoverUrl: string;
  roomNumber: string;
  seatLabel: string;
  moveInDate: string;
  status: BookingStatus;
  bookingFee: number;
  isDepositPaid: boolean;
  depositTransactionId?: string;
  monthlyRent: number;
  createdAt: string;
}

const statusVariant: Record<BookingStatus, 'success' | 'warning' | 'info' | 'danger' | 'neutral'> = {
  CheckedIn: 'success',
  Approved: 'info',
  Pending: 'warning',
  Cancelled: 'neutral',
  Completed: 'neutral',
  Rejected: 'danger',
};

export const TenantBookingsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [bookings, setBookings] = React.useState<BookingItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [payingDepositBooking, setPayingDepositBooking] = React.useState<BookingItem | null>(null);

  const fetchBookings = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/bookings/tenant/${user.id}`);
      const rawList = res.data?.data ?? res.data ?? [];
      const mapped: BookingItem[] = rawList.map((b: any) => ({
        id: b.id,
        propertyTitle: b.propertyTitle || 'StaySpace Residence',
        propertyArea: b.propertyArea || 'Dhaka',
        propertyCoverUrl: b.coverImageUrl || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70',
        roomNumber: b.roomNumber || 'N/A',
        seatLabel: b.seatLabel || 'Whole Unit',
        moveInDate: b.moveInDate ? new Date(b.moveInDate).toLocaleDateString() : 'Immediate',
        status: (b.status || 'Pending') as BookingStatus,
        bookingFee: b.bookingFee || 0,
        isDepositPaid: Boolean(b.isDepositPaid),
        depositTransactionId: b.depositTransactionId || undefined,
        monthlyRent: b.monthlyRent || 0,
        createdAt: b.createdAt ? new Date(b.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
      }));
      setBookings(mapped);
    } catch (err) {
      console.error('Failed to load bookings from API', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancel = async (id: string) => {
    try {
      await apiClient.patch(`/client/bookings/${id}/status?status=Cancelled`);
      toast.success(tr("Booking request cancelled."));
      fetchBookings();
    } catch {
      toast.error(tr("Failed to cancel booking."));
    }
  };

  return (
    <div className="space-y-6">
      <TenancyInvites />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("My Booking Requests")}</h1>
          <p className="text-slate-500 mt-1">
            {tr("Track your accommodation applications, check-in statuses, and advance deposits.")}
          </p>
        </div>
        <Link to="/search">
          <Button variant="outline" size="md">
            {tr("Explore More Places")}{' '} <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Bookings List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Loading your bookings...")}</p>
        </div>
      ) : bookings.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <CalendarCheck className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Booking Requests Found")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 mb-6 text-sm">
            {tr("You haven't submitted any booking requests yet. Browse verified family flats, rooms, sublets, and hostels across Bangladesh.")}
          </p>
          <Link to="/search">
            <Button variant="primary">{tr("Browse Accommodations")}</Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <Card key={b.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <div className="flex flex-col md:flex-row">
                {/* Thumbnail */}
                <div className="md:w-60 h-44 md:h-auto relative overflow-hidden bg-slate-100 shrink-0">
                  <img
                    src={b.propertyCoverUrl}
                    alt={b.propertyTitle}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant={statusVariant[b.status]}>{b.status}</Badge>
                  </div>
                </div>

                {/* Body */}
                <CardBody className="flex-1 flex flex-col justify-between py-5">
                  <div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-mono text-slate-400">{tr("ID:")}{' '} {b.id}</span>
                        <h3 className="text-lg font-bold text-slate-800 hover:text-teal-700 transition-colors">
                          {b.propertyTitle}
                        </h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                          <MapPin className="h-3 w-3 text-teal-600" />
                          {b.propertyArea}
                        </p>
                      </div>

                      <div className="text-right">
                        <span className="text-xl font-extrabold text-teal-700">৳{b.monthlyRent.toLocaleString()}</span>
                        <span className="text-xs text-slate-400"> /month</span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/80 rounded-xl p-3 border border-slate-100 text-xs">
                      <div>
                        <p className="text-slate-400">{tr("Unit / Room")}</p>
                        <p className="font-semibold text-slate-700 mt-0.5">{tr("Room")}{' '} {b.roomNumber}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Bed / Seat")}</p>
                        <p className="font-semibold text-slate-700 mt-0.5">{b.seatLabel}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Move-in Date")}</p>
                        <p className="font-semibold text-slate-700 mt-0.5">{b.moveInDate}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">{tr("Deposit Fee")}</p>
                        <p className={`font-semibold mt-0.5 ${b.isDepositPaid ? 'text-emerald-700' : 'text-amber-700'}`}>
                          ৳{b.bookingFee.toLocaleString()} {b.isDepositPaid ? tr("(Paid)") : tr("(Pending)")}
                        </p>
                      </div>
                    </div>
                  </div>

                  <KeyProgress status={b.status} depositPaid={Boolean(b.isDepositPaid)} />

                  {/* Actions */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <span className="text-xs text-slate-400">
                      {tr("Applied on")}{' '} {b.createdAt}
                      {b.depositTransactionId && ` · Deposit Trx: ${b.depositTransactionId}`}
                    </span>
                    <div className="flex gap-2">
                      {b.status === 'Pending' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCancel(b.id)}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-4 w-4" /> {' '}{tr("Cancel")}
                        </Button>
                      )}
                      {b.status === 'Approved' && !b.isDepositPaid && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setPayingDepositBooking(b)}
                        >
                          <CreditCard className="h-4 w-4" /> Pay Deposit (৳{b.bookingFee.toLocaleString()})
                        </Button>
                      )}
                      {b.status === 'CheckedIn' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            openReceipt(
                              b.createdAt,
                              [
                                { label: tr("Booking ID"), value: b.id },
                                { label: tr("Home"), value: b.propertyTitle },
                                { label: tr("Applied on"), value: b.createdAt },
                                { label: tr("Status"), value: 'Checked in' },
                                ...(b.depositTransactionId ? [{ label: tr("Deposit transaction"), value: b.depositTransactionId }] : []),
                              ],
                              `BDT ${b.bookingFee.toLocaleString()}`,
                              { title: 'StaySpace Booking Voucher', totalLabel: 'Booking deposit' },
                            )
                          }
                        >
                          <Download className="h-4 w-4" /> {' '}{tr("Booking Voucher")}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardBody>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Signed Deposit Payment Gateway Modal */}
      {payingDepositBooking && (
        <PaymentGatewayModal
          isOpen={!!payingDepositBooking}
          onClose={() => setPayingDepositBooking(null)}
          purpose="BookingDeposit"
          referenceId={payingDepositBooking.id}
          title={`Booking Advance Deposit — ${payingDepositBooking.propertyTitle}`}
          amount={payingDepositBooking.bookingFee}
          onVerifiedSuccess={() => fetchBookings()}
        />
      )}
    </div>
  );
};
