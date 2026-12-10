import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Shield, Loader2, CheckCircle2 } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';

interface PoliceVerificationState {
  status: string;
  isVerifiedActive: boolean;
  isExpired: boolean;
  submissionNote?: string;
  verifiedAt?: string;
  expiresAt?: string;
  reviewNote?: string;
  disclaimer: string;
}

export const PropertyPoliceVerificationCard: React.FC<{ propertyId: string }> = ({ propertyId }) => {
  const [record, setRecord] = useState<PoliceVerificationState | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/client/police-verification/properties/${propertyId}`)
      .then((res) => {
        if (!active) return;
        const d = res.data?.data ?? res.data;
        if (d) {
          setRecord(d);
          setNote(d.submissionNote ?? '');
        }
      })
      .catch(() => {
        // Not submitted yet
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const res = await apiClient.post(`/client/police-verification/properties/${propertyId}/submit`, {
        submissionNote: note.trim() || undefined,
      });
      setRecord(res.data?.data ?? res.data);
      toast.success('Police verification request submitted for review.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Submission failed.';
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-800">Police Verification Request</h2>
        </div>
        {record && (
          <Badge variant={record.isVerifiedActive ? 'success' : record.status === 'PendingReview' ? 'warning' : 'danger'}>
            {record.status}
          </Badge>
        )}
      </CardHeader>
      <CardBody className="space-y-3 text-sm">
        {loading ? (
          <div className="py-4 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
          </div>
        ) : (
          <>
            {record?.isVerifiedActive && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Verified on {record.verifiedAt ? new Date(record.verifiedAt).toLocaleDateString() : 'N/A'}
                  {record.expiresAt ? ` · Valid until ${new Date(record.expiresAt).toLocaleDateString()}` : ''}
                </span>
              </div>
            )}
            {record?.reviewNote && <p className="text-xs text-slate-600 italic">Reviewer Note: {record.reviewNote}</p>}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verification Note / Local Station Reference (Optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Provide local thana reference or house verification details..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Only authorized platform Police Officers or SuperAdmins can approve verification. Private documents are never shown on public listings.
              </p>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Submitting...' : record ? 'Resubmit for Verification' : 'Request Police Verification'}
              </Button>
            </form>
          </>
        )}
      </CardBody>
    </Card>
  );
};
