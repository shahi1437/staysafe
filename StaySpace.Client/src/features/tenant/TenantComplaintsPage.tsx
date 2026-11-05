import React from 'react';
import { useForm } from 'react-hook-form';
import { Wrench, CheckCircle2, Clock, AlertCircle, PlusCircle, X } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';

interface Complaint {
  id: string;
  category: string;
  title: string;
  description: string;
  status: 'Pending' | 'InProgress' | 'Resolved';
  createdAt: string;
  resolvedAt?: string;
}

const MOCK_COMPLAINTS: Complaint[] = [
  { id: '1', category: 'Plumbing', title: 'Bathroom tap leaking', description: 'The cold water tap in bathroom has been leaking for 3 days.', status: 'InProgress', createdAt: '2026-10-25' },
  { id: '2', category: 'Electrical', title: 'Tube light not working', description: 'The tube light in Room 204 stopped working.', status: 'Resolved', createdAt: '2026-10-10', resolvedAt: '2026-10-12' },
  { id: '3', category: 'Cleaning', title: 'Common area not cleaned', description: 'Ground floor hallway has not been swept for 2 days.', status: 'Pending', createdAt: '2026-10-28' },
];

const statusBadge = { Pending: 'warning', InProgress: 'info', Resolved: 'success' } as const;
const statusIcon = { Pending: Clock, InProgress: AlertCircle, Resolved: CheckCircle2 };

const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Internet', 'Furniture', 'Security', 'Other'];

export const TenantComplaintsPage: React.FC = () => {
  const [modal, setModal] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<{
    category: string;
    title: string;
    description: string;
  }>();

  const onSubmit = async (data: { category: string; title: string; description: string }) => {
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 900));
    setSubmitting(false);
    reset();
    setModal(false);
    toast.success('Complaint submitted! Your owner will be notified.');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Maintenance & Complaints</h1>
          <p className="text-slate-500 mt-1">Report issues and track resolution directly with your owner.</p>
        </div>
        <button
          onClick={() => setModal(true)}
          className="flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors"
        >
          <PlusCircle className="h-4 w-4" /> Report Issue
        </button>
      </div>

      {/* Complaint List */}
      <div className="space-y-4">
        {MOCK_COMPLAINTS.map((c) => {
          const Icon = statusIcon[c.status];
          return (
            <Card key={c.id}>
              <CardBody>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      c.status === 'Resolved' ? 'bg-emerald-50' : c.status === 'InProgress' ? 'bg-sky-50' : 'bg-amber-50'
                    }`}>
                      <Icon className={`h-5 w-5 ${
                        c.status === 'Resolved' ? 'text-emerald-600' : c.status === 'InProgress' ? 'text-sky-600' : 'text-amber-600'
                      }`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-800">{c.title}</h3>
                        <Badge variant={statusBadge[c.status]}>{c.status}</Badge>
                      </div>
                      <p className="text-xs text-teal-600 font-medium mt-0.5">{c.category}</p>
                      <p className="text-sm text-slate-600 mt-2">{c.description}</p>
                      <p className="text-xs text-slate-400 mt-2">Submitted: {c.createdAt}</p>
                      {c.resolvedAt && <p className="text-xs text-emerald-600 mt-0.5">Resolved: {c.resolvedAt}</p>}
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>

      {/* New Complaint Modal */}
      <Modal isOpen={modal} onClose={() => setModal(false)} title="Report a Maintenance Issue" size="md">
        <form onSubmit={handleSubmit(onSubmit)} className="px-6 py-6 space-y-5">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Category</label>
            <select
              {...register('category', { required: 'Select a category' })}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">Select category...</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {errors.category && <p className="text-xs text-rose-500">{errors.category.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Issue Title</label>
            <input
              {...register('title', { required: 'Title is required' })}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder="Short description of the issue"
            />
            {errors.title && <p className="text-xs text-rose-500">{errors.title.message}</p>}
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">Detailed Description</label>
            <textarea
              {...register('description', { required: 'Description is required' })}
              rows={4}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              placeholder="Explain the problem in detail..."
            />
            {errors.description && <p className="text-xs text-rose-500">{errors.description.message}</p>}
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => setModal(false)} className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 transition-colors"
            >
              {submitting && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
              Submit Complaint
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

