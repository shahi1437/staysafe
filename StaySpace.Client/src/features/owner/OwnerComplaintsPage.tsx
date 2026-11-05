import React from 'react';
import { Wrench, CheckCircle2, Clock, AlertCircle, Phone, MessageSquare } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';

interface ComplaintTicket {
  id: string;
  tenantName: string;
  tenantPhone: string;
  property: string;
  room: string;
  category: string;
  title: string;
  description: string;
  status: 'Pending' | 'InProgress' | 'Resolved';
  createdAt: string;
}

const INITIAL_TICKETS: ComplaintTicket[] = [
  {
    id: 'TICK-101',
    tenantName: 'Shahidur Rahman',
    tenantPhone: '01933-445566',
    property: 'Dhanmondi Boys Hostel & Mess',
    room: 'Room 204',
    category: 'Plumbing',
    title: 'Bathroom tap leaking continuously',
    description: 'The cold water tap in bathroom has been leaking for 3 days and needs gasket replacement.',
    status: 'InProgress',
    createdAt: '2026-10-25',
  },
  {
    id: 'TICK-102',
    tenantName: 'Mahmudul Hasan',
    tenantPhone: '01712-345678',
    property: 'Dhanmondi Boys Hostel & Mess',
    room: 'Floor 1',
    category: 'Internet',
    title: 'Common WiFi router restart needed',
    description: 'The second floor repeater is dropping signal intermittently during evening study hours.',
    status: 'Pending',
    createdAt: '2026-10-28',
  },
  {
    id: 'TICK-098',
    tenantName: 'Siam Ahmed',
    tenantPhone: '01812-456789',
    property: 'Dhanmondi Boys Hostel & Mess',
    room: 'Room 101',
    category: 'Electrical',
    title: 'Ceiling fan regulator replacement',
    description: 'Fan regulator was running at top speed only. New capacitor/regulator installed.',
    status: 'Resolved',
    createdAt: '2026-10-14',
  },
];

const statusStyles = {
  Pending: { badge: 'warning', icon: Clock, color: 'text-amber-600 bg-amber-50' },
  InProgress: { badge: 'info', icon: AlertCircle, color: 'text-sky-600 bg-sky-50' },
  Resolved: { badge: 'success', icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
} as const;

export const OwnerComplaintsPage: React.FC = () => {
  const [tickets, setTickets] = React.useState<ComplaintTicket[]>(INITIAL_TICKETS);
  const [filter, setFilter] = React.useState<string>('All');

  const updateStatus = (id: string, newStatus: ComplaintTicket['status']) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, status: newStatus } : t))
    );
    toast.success(`Complaint status updated to ${newStatus}`);
  };

  const filtered = filter === 'All' ? tickets : tickets.filter((t) => t.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Tenant Maintenance Requests</h1>
          <p className="text-slate-500 mt-1">
            Resolve facility and room maintenance tickets directly to keep tenants satisfied.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {['All', 'Pending', 'InProgress', 'Resolved'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                filter === s
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket List */}
      <div className="space-y-4">
        {filtered.map((t) => {
          const cfg = statusStyles[t.status];
          const Icon = cfg.icon;
          return (
            <Card key={t.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <CardBody className="py-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${cfg.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-800 text-base">{t.title}</h3>
                        <Badge variant={cfg.badge}>{t.status}</Badge>
                        <span className="text-xs text-teal-700 bg-teal-50 border border-teal-100 px-2 py-0.5 rounded-md font-medium">
                          {t.category}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Reported by <span className="font-semibold text-slate-700">{t.tenantName}</span> · {t.property} ({t.room})
                      </p>

                      <p className="text-sm text-slate-600 mt-2.5 leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                        {t.description}
                      </p>

                      <p className="text-xs text-slate-400 mt-2">Submitted on {t.createdAt}</p>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-end lg:items-center gap-2 shrink-0">
                    <a
                      href={`tel:${t.tenantPhone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-teal-700 hover:border-teal-300"
                    >
                      <Phone className="h-3.5 w-3.5" /> Call Tenant
                    </a>

                    {t.status === 'Pending' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => updateStatus(t.id, 'InProgress')}
                      >
                        Start Progress
                      </Button>
                    )}

                    {t.status === 'InProgress' && (
                      <Button
                        size="sm"
                        variant="primary"
                        className="bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => updateStatus(t.id, 'Resolved')}
                      >
                        <CheckCircle2 className="h-4 w-4" /> Mark Resolved
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

