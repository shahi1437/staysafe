import React from 'react';
import { useTr } from '../../lib/tr';
import { useForm } from 'react-hook-form';
import { Wrench, CheckCircle2, Clock, AlertCircle, PlusCircle, Loader2, Sparkles } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { predictComplaintCategory } from '../../lib/aiAssistantEngine';

interface Complaint {
  id: string;
  category: string;
  title: string;
  description: string;
  status: 'Pending' | 'InProgress' | 'Resolved';
  createdAt: string;
  resolvedAt?: string;
}

const statusBadge = { Pending: 'warning', InProgress: 'info', Resolved: 'success' } as const;
const statusIcon = { Pending: Clock, InProgress: AlertCircle, Resolved: CheckCircle2 };

const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Internet', 'Furniture', 'Security', 'Other'];

interface ActiveResidencyOption {
  propertyId: string;
  label: string;
}

export const TenantComplaintsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [complaints, setComplaints] = React.useState<Complaint[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [propertyId, setPropertyId] = React.useState<string | null>(null);
  const [residencies, setResidencies] = React.useState<ActiveResidencyOption[]>([]);
  const [modal, setModal] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm<{
    category: string;
    title: string;
    description: string;
  }>({
    defaultValues: { category: 'Plumbing' },
  });

  const watchedTitle = watch('title') || '';
  const watchedDesc = watch('description') || '';
  const predictedCat = React.useMemo(() => {
    return predictComplaintCategory(watchedTitle + ' ' + watchedDesc);
  }, [watchedTitle, watchedDesc]);

  const loadData = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [bRes, compRes, cRes] = await Promise.all([
        apiClient.get(`/client/bookings/tenant/${user.id}`).catch(() => ({ data: [] })),
        apiClient.get('/client/tenant-compliance/me').catch(() => ({ data: null })),
        apiClient.get(`/client/complaints/tenant/${user.id}`),
      ]);

      const bookings = bRes.data?.data ?? bRes.data ?? [];
      const compliance = compRes.data?.data ?? compRes.data;
      const historyList = compliance?.residencyHistory ?? [];

      const activeMap = new Map<string, ActiveResidencyOption>();
      for (const b of Array.isArray(bookings) ? bookings : []) {
        if (b.status === 'CheckedIn' && b.propertyId && !activeMap.has(b.propertyId)) {
          activeMap.set(b.propertyId, {
            propertyId: b.propertyId,
            label: `${b.propertyTitle || 'Checked-In Residence'}${b.roomNumber ? ` (Room ${b.roomNumber})` : ''}`,
          });
        }
      }
      for (const h of Array.isArray(historyList) ? historyList : []) {
        if (h.status === 'Active' && h.propertyId && !activeMap.has(h.propertyId)) {
          activeMap.set(h.propertyId, {
            propertyId: h.propertyId,
            label: `${h.propertyTitle || 'Active Residence'}${h.roomNumber ? ` (Room ${h.roomNumber})` : ''}`,
          });
        }
      }

      const activeList = Array.from(activeMap.values());
      setResidencies(activeList);
      setPropertyId((prev) =>
        prev && activeMap.has(prev) ? prev : activeList[0]?.propertyId ?? null,
      );

      // Fetch complaints
      const rawList = cRes.data?.data ?? cRes.data ?? [];
      const mapped: Complaint[] = rawList.map((c: any) => ({
        id: c.id,
        category: c.category || 'General',
        title: c.title,
        description: c.description,
        status: (c.status === 0 || c.status === 'Pending') ? 'Pending' : (c.status === 1 || c.status === 'InProgress') ? 'InProgress' : 'Resolved',
        createdAt: c.createdAt ? new Date(c.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
        resolvedAt: c.resolvedAt ? new Date(c.resolvedAt).toLocaleDateString() : undefined,
      }));
      setComplaints(mapped);
    } catch (err) {
      console.error('Failed to load complaints', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const onSubmit = async (data: { category: string; title: string; description: string }) => {
    if (!user?.id) {
      toast.error(tr("Please log in."));
      return;
    }
    if (!propertyId) {
      toast.error(tr("Active check-in residency is required before filing a maintenance ticket."));
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.post(`/client/complaints?tenantId=${user.id}`, {
        propertyId,
        category: data.category,
        title: data.title,
        description: data.description,
      });
      toast.success(tr("Complaint submitted to property owner!"));
      reset();
      setModal(false);
      loadData();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.errors?.[0] ||
        'Failed to submit complaint. Please try again.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Maintenance & Complaints")}</h1>
          <p className="text-slate-500 mt-1">{tr("Report issues and track real-time resolution directly with your owner.")}</p>
        </div>
        <button
          onClick={() => setModal(true)}
          disabled={!propertyId}
          title={!propertyId ? tr("Requires an active Checked-In residency") : tr("Submit maintenance ticket")}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors self-start sm:self-auto"
        >
          <PlusCircle className="h-4 w-4" /> {' '}{tr("Report Issue")}
        </button>
      </div>

      {!loading && !propertyId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {tr("Maintenance tickets can only be submitted once a property owner marks your tenancy as Checked-In / Active.")}
        </div>
      )}

      {/* Complaint List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Loading complaints...")}</p>
        </div>
      ) : complaints.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Wrench className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Complaints Reported")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 mb-6 text-sm">
            {tr("Everything is running smoothly! If you face any maintenance issues, click 'Report Issue' above.")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {complaints.map((c) => {
            const Icon = statusIcon[c.status] || AlertCircle;
            return (
              <Card key={c.id}>
                <CardBody>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                        <Wrench className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-teal-600 uppercase tracking-wide bg-teal-50 px-2 py-0.5 rounded">
                            {c.category}
                          </span>
                          <span className="text-xs text-slate-400">{tr("Filed on")}{' '} {c.createdAt}</span>
                        </div>
                        <h3 className="font-semibold text-slate-800 mt-1">{c.title}</h3>
                        <p className="text-sm text-slate-500 mt-1">{c.description}</p>
                        {c.resolvedAt && (
                          <p className="text-xs text-emerald-600 mt-2 font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {' '}{tr("Resolved on")}{' '} {c.resolvedAt}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant={statusBadge[c.status]}>
                      <Icon className="h-3 w-3 mr-1 inline" />
                      {c.status}
                    </Badge>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}

      {/* New Complaint Modal */}
      <Modal isOpen={modal} onClose={() => setModal(false)} title={tr("Report Maintenance Issue")} size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-6">
          {residencies.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-1.5">
                {tr("Active Residence")}
              </label>
              <select
                value={propertyId ?? ''}
                onChange={(e) => setPropertyId(e.target.value)}
                disabled={residencies.length === 1}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 disabled:bg-slate-50"
              >
                {residencies.map((r) => (
                  <option key={r.propertyId} value={r.propertyId}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{tr("Category")}</label>
              {predictedCat && (
                <button
                  type="button"
                  onClick={() => setValue('category', predictedCat)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full hover:bg-teal-100 transition-colors animate-pulse"
                >
                  <Sparkles className="h-3 w-3 text-teal-600" />
                  {tr("AI Auto-Detect:")}{' '} {predictedCat} {' '}{tr("(Apply)")}
                </button>
              )}
            </div>
            <select
              {...register('category')}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-1.5">{tr("Issue Title")}</label>
            <input
              {...register('title', { required: tr("Title is required") })}
              placeholder={tr("e.g. Bathroom tap leaking")}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {errors.title && <p className="text-xs text-rose-500 mt-1">{errors.title.message}</p>}
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-1.5">{tr("Description")}</label>
            <textarea
              {...register('description', { required: tr("Description is required") })}
              rows={4}
              placeholder={tr("Provide specific details so the property manager can send maintenance staff quickly...")}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
            {errors.description && <p className="text-xs text-rose-500 mt-1">{errors.description.message}</p>}
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModal(false)}
              className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              {tr("Cancel")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {tr("Submit to Owner")}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
