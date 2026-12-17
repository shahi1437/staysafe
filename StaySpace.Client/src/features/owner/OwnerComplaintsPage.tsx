import React from 'react';
import { useTr } from '../../lib/tr';
import { Wrench, CheckCircle2, Clock, AlertCircle, Phone, Loader2 } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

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

const statusBadge = { Pending: 'warning', InProgress: 'info', Resolved: 'success' } as const;

export const OwnerComplaintsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [tickets, setTickets] = React.useState<ComplaintTicket[]>([]);
  const [loading, setLoading] = React.useState(true);

  const loadComplaints = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/complaints/owner/${user.id}`);
      const raw = res.data?.data ?? res.data ?? [];
      const mapped: ComplaintTicket[] = raw.map((c: any) => ({
        id: c.id,
        tenantName: c.tenantName || 'Resident Tenant',
        tenantPhone: c.tenantPhone || '01933-XXXXXX',
        property: c.propertyTitle || 'StaySpace Property',
        room: c.roomSeatInfo || 'Room 204',
        category: c.category || 'General',
        title: c.title,
        description: c.description,
        status: (c.status === 0 || c.status === 'Pending') ? 'Pending' : (c.status === 1 || c.status === 'InProgress') ? 'InProgress' : 'Resolved',
        createdAt: c.createdAt ? new Date(c.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
      }));
      setTickets(mapped);
    } catch (err) {
      console.error('Failed to load owner complaints', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  const updateStatus = async (id: string, newStatus: 'InProgress' | 'Resolved') => {
    try {
      await apiClient.patch(`/client/complaints/${id}/status?status=${newStatus}`);
      toast.success(`Complaint status marked as ${newStatus}.`);
      loadComplaints();
    } catch (err) {
      toast.error(tr("Failed to update complaint status."));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{tr("Maintenance Tickets")}</h1>
        <p className="text-slate-500 mt-1">
          {tr("Review, assign, and resolve tenant maintenance complaints across your properties.")}
        </p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Fetching maintenance tickets...")}</p>
        </div>
      ) : tickets.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Wrench className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Open Complaints")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 text-sm">
            {tr("All maintenance tickets across your managed properties are resolved!")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((t) => (
            <Card key={t.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <CardBody className="p-5">
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-md font-mono">
                        {t.category}
                      </span>
                      <span className="text-xs text-slate-400">{tr("Reported on")}{' '} {t.createdAt}</span>
                      <Badge variant={statusBadge[t.status]}>{t.status}</Badge>
                    </div>

                    <h3 className="text-base font-bold text-slate-800">{t.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{t.description}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span>{tr("Property:")}{' '} <strong className="text-slate-700">{t.property}</strong></span>
                      <span>{tr("Unit:")}{' '} <strong className="text-slate-700">{t.room}</strong></span>
                      <span className="flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" />
                        {tr("Tenant:")}{' '} {t.tenantName} ({t.tenantPhone})
                      </span>
                    </div>
                  </div>

                  <div className="flex md:flex-col items-end gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    {t.status === 'Pending' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => updateStatus(t.id, 'InProgress')}
                      >
                        {tr("Start Investigation")}
                      </Button>
                    )}
                    {t.status !== 'Resolved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => updateStatus(t.id, 'Resolved')}
                      >
                        <CheckCircle2 className="h-4 w-4" /> {' '}{tr("Mark Resolved")}
                      </Button>
                    )}
                    {t.status === 'Resolved' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-100">
                        <CheckCircle2 className="h-3.5 w-3.5" /> {' '}{tr("Resolved")}
                      </span>
                    )}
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
