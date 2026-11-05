import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, MapPin, BedDouble, ArrowRight, XCircle, CreditCard, Download } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import type { BookingStatus } from '../../types/property.types';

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
  monthlyRent: number;
  createdAt: string;
}

const MOCK_BOOKINGS: BookingItem[] = [
  {
    id: 'BK-1084',
    propertyTitle: 'Dhanmondi Boys Hostel & Mess',
    propertyArea: 'Road 8, Dhanmondi, Dhaka',
    propertyCoverUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70',
    roomNumber: '204',
    seatLabel: 'Bed B',
    moveInDate: '2026-01-01',
    status: 'CheckedIn',
    bookingFee: 2000,
    monthlyRent: 6500,
    createdAt: '2025-12-24',
  },
  {
    id: 'BK-1099',
    propertyTitle: 'Bashundhara Student Residence',
    propertyArea: 'Block C, Bashundhara R/A, Dhaka',
    propertyCoverUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=500&q=70',
    roomNumber: '301',
    seatLabel: 'Corner Bed',
    moveInDate: '2026-11-15',
    status: 'Pending',
    bookingFee: 1500,
    monthlyRent: 7200,
    createdAt: '2026-10-27',
  },
  {
    id: 'BK-0942',
    propertyTitle: 'Mirpur Executive Bachelor Mess',
    propertyArea: 'Section 2, Mirpur, Dhaka',
    propertyCoverUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=500&q=70',
    roomNumber: '102',
    seatLabel: 'Single Room',
    moveInDate: '2025-08-01',
    status: 'Cancelled',
    bookingFee: 1000,
    monthlyRent: 8500,
    createdAt: '2025-07-20',
  },
];

const statusVariant: Record<BookingStatus, 'success' | 'warning' | 'info' | 'danger' | 'neutral'> = {
  CheckedIn: 'success',
  Approved: 'info',
  Pending: 'warning',
  Cancelled: 'neutral',
  Rejected: 'danger',
};

export const TenantBookingsPage: React.FC = () => {
  const [bookings, setBookings] = React.useState(MOCK_BOOKINGS);

  const handleCancel = (id: string) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: 'Cancelled' as BookingStatus } : b))
    );
    toast.success('Booking request cancelled.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Booking Requests</h1>
          <p className="text-slate-500 mt-1">
            Track your accommodation applications, check-in statuses, and advance deposits.
          </p>
        </div>
        <Link to="/search">
          <Button variant="outline" size="md">
            Explore More Places <ArrowRight className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {/* Bookings List */}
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
                      <span className="text-xs font-mono text-slate-400">ID: {b.id}</span>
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
                      <p className="text-slate-400">Unit / Room</p>
                      <p className="font-semibold text-slate-700 mt-0.5">Room {b.roomNumber}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Bed / Seat</p>
                      <p className="font-semibold text-slate-700 mt-0.5">{b.seatLabel}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Move-in Date</p>
                      <p className="font-semibold text-slate-700 mt-0.5">{b.moveInDate}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">Deposit Fee</p>
                      <p className="font-semibold text-emerald-700 mt-0.5">৳{b.bookingFee.toLocaleString()} (Paid)</p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-400">Applied on {b.createdAt}</span>
                  <div className="flex gap-2">
                    {b.status === 'Pending' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleCancel(b.id)}
                        className="text-rose-600 hover:bg-rose-50"
                      >
                        <XCircle className="h-4 w-4" /> Cancel
                      </Button>
                    )}
                    {b.status === 'Approved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => toast.success('Redirecting to advance deposit payment...')}
                      >
                        <CreditCard className="h-4 w-4" /> Pay Deposit
                      </Button>
                    )}
                    {b.status === 'CheckedIn' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toast.success('Downloading booking receipt voucher...')}
                      >
                        <Download className="h-4 w-4" /> Booking Voucher
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};

