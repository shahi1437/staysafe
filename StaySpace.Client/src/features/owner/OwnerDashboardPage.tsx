import React from 'react';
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
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';

interface BookingRequest {
  id: string;
  applicantName: string;
  propertyTitle: string;
  unit: string;
  moveInDate: string;
  depositAmount: number;
  status: 'Pending' | 'Approved' | 'Rejected';
}

const INITIAL_REQUESTS: BookingRequest[] = [
  {
    id: 'REQ-401',
    applicantName: 'Tanvir Hossain',
    propertyTitle: 'Dhanmondi Boys Hostel',
    unit: 'Room 204 - Bed B',
    moveInDate: '2026-11-01',
    depositAmount: 2000,
    status: 'Pending',
  },
  {
    id: 'REQ-402',
    applicantName: 'Ashraful Islam',
    propertyTitle: 'Bashundhara Student Residence',
    unit: 'Room 102 - Bed A',
    moveInDate: '2026-11-05',
    depositAmount: 2500,
    status: 'Pending',
  },
  {
    id: 'REQ-398',
    applicantName: 'Fahim Shakil',
    propertyTitle: 'Mirpur Executive Bachelor Mess',
    unit: 'Room 305 - Single',
    moveInDate: '2026-11-10',
    depositAmount: 3000,
    status: 'Approved',
  },
];

export const OwnerDashboardPage: React.FC = () => {
  const [requests, setRequests] = React.useState<BookingRequest[]>(INITIAL_REQUESTS);

  const handleAction = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
    );
    toast.success(`Booking request ${newStatus.toLowerCase()} successfully!`);
  };

  return (
    <div className="space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Owner Operations Dashboard</h1>
          <p className="text-slate-500 mt-1">
            Real-time management for your rental inventory, bookings, and cash rent ledger.
          </p>
        </div>
        <div className="flex gap-3">
          <Link to="/portal/owner/properties/new">
            <Button variant="primary" size="md">
              <PlusCircle className="h-4 w-4" /> Add New Property
            </Button>
          </Link>
          <Link to="/portal/owner/invoices">
            <Button variant="outline" size="md">
              <CreditCard className="h-4 w-4" /> Verify Cash Rent
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {[
          { label: 'Active Properties', value: '4', sub: '2 Hostels, 2 Messes', icon: Building2, color: 'bg-teal-50 text-teal-600' },
          { label: 'Total Occupancy', value: '88%', sub: '44 of 50 Seats Occupied', icon: BedDouble, color: 'bg-indigo-50 text-indigo-600' },
          { label: 'Monthly Rent Collected', value: '৳286,000', sub: '92% collection rate', icon: CreditCard, color: 'bg-emerald-50 text-emerald-600' },
          { label: 'Pending Approvals', value: '2', sub: 'Action required', icon: Clock, color: 'bg-amber-50 text-amber-600' },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardBody className="flex items-start justify-between">
              <div>
                <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">{kpi.label}</p>
                <p className="text-2xl font-extrabold text-slate-800 mt-1">{kpi.value}</p>
                <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl shrink-0 ${kpi.color}`}>
                <kpi.icon className="h-6 w-6" />
              </div>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* Occupancy Status Bar */}
      <Card>
        <CardBody className="py-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-3">
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Overall Portfolio Occupancy</h3>
              <p className="text-xs text-slate-500">44 occupied seats · 6 available seats across 4 properties</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Optimal (88%)
            </span>
          </div>
          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
            <div className="bg-teal-600 h-full rounded-full transition-all duration-500" style={{ width: '88%' }} />
          </div>
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Booking Requests Queue */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 text-lg">Booking Requests Queue</h2>
            <Link to="/portal/owner/bookings" className="text-xs font-medium text-teal-600 hover:underline flex items-center gap-1">
              View all requests <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <Card>
            <div className="divide-y divide-slate-100">
              {requests.map((req) => (
                <div key={req.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-slate-800 text-sm">{req.applicantName}</h4>
                      <Badge variant={req.status === 'Approved' ? 'success' : req.status === 'Pending' ? 'warning' : 'danger'}>
                        {req.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 font-medium">{req.propertyTitle}</p>
                    <p className="text-xs text-teal-700 mt-0.5">{req.unit} · Move-in: {req.moveInDate}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right sm:mr-2">
                      <p className="text-xs text-slate-400">Advance Deposit</p>
                      <p className="font-bold text-slate-800 text-sm">৳{req.depositAmount.toLocaleString()}</p>
                    </div>
                    {req.status === 'Pending' && (
                      <div className="flex gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleAction(req.id, 'Approved')}
                        >
                          <CheckCircle className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleAction(req.id, 'Rejected')}
                          className="text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Quick Maintenance & Tenant Action */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-800 text-lg">Active Maintenance</h2>
            <Link to="/portal/owner/complaints" className="text-xs font-medium text-teal-600 hover:underline">
              View all
            </Link>
          </div>

          <Card>
            <CardBody className="space-y-4">
              {[
                { title: 'Bathroom tap leaking', property: 'Dhanmondi Hostel', room: 'Room 204', priority: 'Medium' },
                { title: 'Common WiFi router restart needed', property: 'Mirpur Mess', room: 'Floor 2', priority: 'High' },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <Wrench className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800 truncate">{item.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{item.property} · {item.room}</p>
                  </div>
                  <span className="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                    {item.priority}
                  </span>
                </div>
              ))}
              <Link to="/portal/owner/complaints" className="block text-center text-xs font-medium text-teal-600 hover:underline pt-2">
                Manage all repair requests →
              </Link>
            </CardBody>
          </Card>

          {/* SaaS Plan Badge */}
          <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white">
            <CardBody>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-teal-400">SaaS Plan</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                  PRO TIER
                </span>
              </div>
              <p className="font-bold text-base mt-2">Professional Landlord</p>
              <p className="text-xs text-slate-300 mt-1">4 of 10 Property listings used</p>
              <div className="mt-4 pt-3 border-t border-slate-700/60 flex items-center justify-between text-xs">
                <span className="text-slate-400">Next renewal: Nov 15</span>
                <span className="text-teal-400 font-medium">Auto-renew</span>
              </div>
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
};

