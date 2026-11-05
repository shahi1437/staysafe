import React from 'react';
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
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import type { BookingStatus } from '../../types/property.types';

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
  monthlyRent: number;
  status: BookingStatus;
  createdAt: string;
}

const MOCK_BOOKINGS: BookingEntry[] = [
  {
    id: 'BK-1084',
    applicantName: 'Tanvir Hossain',
    applicantPhone: '01711-223344',
    applicantEmail: 'tanvir@student.diu.edu.bd',
    propertyTitle: 'Dhanmondi Boys Hostel & Mess',
    roomNumber: '204',
    seatLabel: 'Bed B',
    moveInDate: '2026-11-01',
    depositAmount: 2000,
    monthlyRent: 6500,
    status: 'Pending',
    createdAt: '2026-10-27',
  },
  {
    id: 'BK-1085',
    applicantName: 'Ashraful Islam',
    applicantPhone: '01822-334455',
    applicantEmail: 'ashraful@gmail.com',
    propertyTitle: 'Bashundhara Student Residence',
    roomNumber: '102',
    seatLabel: 'Bed A',
    moveInDate: '2026-11-05',
    depositAmount: 2500,
    monthlyRent: 7200,
    status: 'Approved',
    createdAt: '2026-10-26',
  },
  {
    id: 'BK-1070',
    applicantName: 'Shahidur Rahman',
    applicantPhone: '01933-445566',
    applicantEmail: 'shahi@diu.edu.bd',
    propertyTitle: 'Dhanmondi Boys Hostel & Mess',
    roomNumber: '204',
    seatLabel: 'Bed A',
    moveInDate: '2026-01-01',
    depositAmount: 2000,
    monthlyRent: 6500,
    status: 'CheckedIn',
    createdAt: '2025-12-20',
  },
];

const statusVariant: Record<BookingStatus, 'warning' | 'info' | 'success' | 'danger' | 'neutral'> = {
  Pending: 'warning',
  Approved: 'info',
  CheckedIn: 'success',
  Rejected: 'danger',
  Cancelled: 'neutral',
};

export const OwnerBookingsPage: React.FC = () => {
  const [bookings, setBookings] = React.useState(MOCK_BOOKINGS);
  const [filter, setFilter] = React.useState<string>('All');
  const [checkInModal, setCheckInModal] = React.useState<BookingEntry | null>(null);

  const handleStatus = (id: string, newStatus: BookingStatus) => {
    setBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, status: newStatus } : b))
    );
    toast.success(`Booking request marked as ${newStatus}`);
  };

  const handleConfirmCheckIn = () => {
    if (!checkInModal) return;
    setBookings((prev) =>
      prev.map((b) => (b.id === checkInModal.id ? { ...b, status: 'CheckedIn' as BookingStatus } : b))
    );
    toast.success(`Tenant ${checkInModal.applicantName} checked in! Digital Tenancy Agreement generated.`);
    setCheckInModal(null);
  };

  const filtered = filter === 'All' ? bookings : bookings.filter((b) => b.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Booking Applications & Check-in</h1>
          <p className="text-slate-500 mt-1">
            Approve tenant bookings, allocate rooms/beds, and complete formal check-ins.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {['All', 'Pending', 'Approved', 'CheckedIn'].map((status) => (
            <button
              key={status}
              onClick={() => setFilter(status)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filter === status
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Bookings List */}
      <div className="space-y-4">
        {filtered.map((b) => (
          <Card key={b.id} className="overflow-hidden hover:border-teal-200 transition-all">
            <CardBody className="py-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                {/* Left Profile */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-sm shrink-0">
                      {b.applicantName[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-800 text-base">{b.applicantName}</h3>
                        <Badge variant={statusVariant[b.status]}>{b.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-400 font-mono mt-0.5">Booking Ref: {b.id}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3 text-teal-600" /> {b.applicantPhone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="h-3 w-3 text-teal-600" /> {b.applicantEmail}
                    </span>
                  </div>
                </div>

                {/* Middle Unit Info */}
                <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100 text-xs grid grid-cols-2 sm:grid-cols-3 gap-3 min-w-72">
                  <div>
                    <span className="text-slate-400 block">Property</span>
                    <span className="font-semibold text-slate-800 truncate block mt-0.5">{b.propertyTitle}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Assigned Unit</span>
                    <span className="font-semibold text-teal-700 block mt-0.5">Room {b.roomNumber} ({b.seatLabel})</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Move-in Date</span>
                    <span className="font-semibold text-slate-800 block mt-0.5">{b.moveInDate}</span>
                  </div>
                </div>

                {/* Right Financials & Action Buttons */}
                <div className="flex flex-col sm:flex-row items-end lg:items-center gap-3">
                  <div className="text-right sm:mr-3">
                    <span className="text-xs text-slate-400 block">Monthly Rent</span>
                    <span className="font-extrabold text-slate-800 text-base">৳{b.monthlyRent.toLocaleString()}</span>
                    <span className="text-xs text-emerald-600 block">Advance: ৳{b.depositAmount.toLocaleString()}</span>
                  </div>

                  <div className="flex gap-2">
                    {b.status === 'Pending' && (
                      <>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleStatus(b.id, 'Approved')}
                        >
                          <CheckCircle className="h-4 w-4" /> Approve
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleStatus(b.id, 'Rejected')}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-4 w-4" /> Reject
                        </Button>
                      </>
                    )}

                    {b.status === 'Approved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setCheckInModal(b)}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <UserCheck className="h-4 w-4" /> Check-In Tenant
                      </Button>
                    )}

                    {b.status === 'CheckedIn' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toast.success('Tenancy agreement downloaded.')}
                      >
                        <FileText className="h-4 w-4" /> View Agreement
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Check-In Modal */}
      {checkInModal && (
        <Modal
          isOpen={true}
          onClose={() => setCheckInModal(null)}
          title="Complete Tenant Check-in & Sign Agreement"
          size="md"
        >
          <div className="p-6 space-y-4">
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-4 text-xs space-y-1.5">
              <p className="font-bold text-teal-900 text-sm">{checkInModal.applicantName}</p>
              <p className="text-teal-700">{checkInModal.propertyTitle} — Room {checkInModal.roomNumber} ({checkInModal.seatLabel})</p>
              <p className="text-teal-700">Monthly Rent: ৳{checkInModal.monthlyRent.toLocaleString()} · Security Advance: ৳{checkInModal.depositAmount.toLocaleString()}</p>
            </div>

            <div className="space-y-3 text-xs text-slate-600">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded text-teal-600" />
                <span>Tenant National ID (NID) / University Student ID verified physically.</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded text-teal-600" />
                <span>Security advance deposit received and reconciled in ledger.</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded text-teal-600" />
                <span>Room key handed over and house rules explained.</span>
              </label>
            </div>

            <div className="pt-4 flex gap-3 border-t border-slate-100">
              <Button variant="secondary" className="flex-1" onClick={() => setCheckInModal(null)}>
                Cancel
              </Button>
              <Button variant="primary" className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleConfirmCheckIn}>
                Confirm Check-In
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

