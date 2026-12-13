import React from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  PlusCircle,
  Scale,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface SecurityDepositRecord {
  id: string;
  propertyId: string;
  propertyTitle: string;
  tenantId: string;
  tenantName: string;
  ownerId: string;
  ownerName: string;
  initialAmount: number;
  proposedDeduction: number;
  refundedAmount: number;
  netPayableRefund: number;
  status: 'Held' | 'DeductionProposed' | 'Disputed' | 'Refunded' | 'ResolvedByAdmin';
  deductionReason?: string;
  ownerProofImages: string[];
  disputeReason?: string;
  tenantProofImages: string[];
  adminAwardedRefund?: number;
  adminDecisionNote?: string;
  createdAt: string;
}

interface DepositsPageProps {
  mode: 'tenant' | 'owner';
}

export const DepositsPage: React.FC<DepositsPageProps> = ({ mode }) => {
  const { user } = useAuthStore();
  const [loading, setLoading] = React.useState(true);
  const [items, setItems] = React.useState<SecurityDepositRecord[]>([]);

  // Owner propose modal
  const [settleTarget, setSettleTarget] = React.useState<SecurityDepositRecord | null>(null);
  const [deductionAmt, setDeductionAmt] = React.useState('0');
  const [deductionReason, setDeductionReason] = React.useState('');
  const [ownerProofs, setOwnerProofs] = React.useState<string[]>([]);

  // Tenant dispute modal
  const [disputeTarget, setDisputeTarget] = React.useState<SecurityDepositRecord | null>(null);
  const [disputeReason, setDisputeReason] = React.useState('');
  const [tenantProofs, setTenantProofs] = React.useState<string[]>([]);

  // Manual create modal
  const [createOpen, setCreateOpen] = React.useState(false);
  const [propOptions, setPropOptions] = React.useState<{ id: string; title: string; baseRent: number }[]>([]);
  const [newPropId, setNewPropId] = React.useState('');
  const [newTenantId, setNewTenantId] = React.useState('');
  const [tenantOptions, setTenantOptions] = React.useState<{ tenantUserId?: string; propertyId: string; tenantFullName: string }[]>([]);
  const [newAmount, setNewAmount] = React.useState('6500');

  const [busy, setBusy] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);

  const loadData = React.useCallback(async () => {
    try {
      setLoading(true);
      const endpoint = mode === 'owner' ? '/client/deposits/owner' : '/client/deposits/tenant';
      const res = await apiClient.get(endpoint);
      setItems(res.data?.data ?? res.data ?? []);
      if (mode === 'owner' && user?.id) {
        const pRes = await apiClient.get(`/client/properties/owner/${user.id}`).catch(() => ({ data: [] }));
        const props = pRes.data?.data ?? pRes.data ?? [];
        setPropOptions(props);
        if (props[0]) {
          setNewPropId((prev) => prev || props[0].id);
        }
        const tRes = await apiClient.get('/client/tenant-compliance/owner/tenants').catch(() => ({ data: [] }));
        setTenantOptions(tRes.data?.data ?? tRes.data ?? []);
      }
    } catch {
      toast.error('Failed to load security deposit tracker.');
    } finally {
      setLoading(false);
    }
  }, [mode, user?.id]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUploadProof = async (file: File, targetSide: 'owner' | 'tenant') => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      setUploading(true);
      const res = await apiClient.post('/client/deposits/upload-proof', fd);
      const url = res.data?.data?.url;
      if (url) {
        if (targetSide === 'owner') setOwnerProofs((p) => [...p, url]);
        else setTenantProofs((p) => [...p, url]);
        toast.success('Evidence photo attached.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleProposeSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    try {
      setBusy(true);
      await apiClient.post(`/client/deposits/${settleTarget.id}/propose-settlement`, {
        deductionAmount: Number(deductionAmt) || 0,
        reason: deductionReason.trim(),
        proofImages: ownerProofs,
      });
      toast.success('Settlement proposed and sent to tenant!');
      setSettleTarget(null);
      setDeductionAmt('0');
      setDeductionReason('');
      setOwnerProofs([]);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save settlement.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmRefund = async (id: string) => {
    try {
      setBusy(true);
      await apiClient.post(`/client/deposits/${id}/confirm`);
      toast.success('Deposit settlement confirmed & closed!');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Confirmation failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget) return;
    try {
      setBusy(true);
      await apiClient.post(`/client/deposits/${disputeTarget.id}/dispute`, {
        reason: disputeReason.trim(),
        proofImages: tenantProofs,
      });
      toast.success('Dispute opened & sent to StaySpace Admin for mediation!');
      setDisputeTarget(null);
      setDisputeReason('');
      setTenantProofs([]);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not submit dispute.');
    } finally {
      setBusy(false);
    }
  };

  // A tenant who stayed twice appears twice in the list, and tenants without an account have no id.
  const propTenants = tenantOptions.filter(
    (t, i, all) =>
      t.tenantUserId &&
      t.propertyId === newPropId &&
      all.findIndex((o) => o.tenantUserId === t.tenantUserId && o.propertyId === t.propertyId) === i,
  );
  const chosenTenantId = propTenants.some((t) => t.tenantUserId === newTenantId)
    ? newTenantId
    : propTenants[0]?.tenantUserId;

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPropId || !chosenTenantId) return;
    try {
      setBusy(true);
      await apiClient.post('/client/deposits', {
        propertyId: newPropId,
        tenantId: chosenTenantId,
        initialAmount: Number(newAmount) || 5000,
      });
      toast.success('Deposit tracker entry added!');
      setCreateOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to add deposit entry.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600 mb-3" />
        <p className="text-sm text-slate-500">Loading security deposits &amp; disputes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Security Deposit Tracker &amp; Disputes</h1>
          <p className="text-sm text-slate-500 mt-1">
            Transparent ledger of deposit held, itemized deductions with photo proof, refunds, and Admin dispute mediation.
          </p>
        </div>
        {mode === 'owner' && propOptions.length > 0 && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <PlusCircle className="h-4 w-4" /> Track Deposit Entry
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          <CardBody className="py-16 text-center space-y-2">
            <Wallet className="h-10 w-10 text-slate-300 mx-auto" />
            <h2 className="font-bold text-slate-700">No Security Deposits Found</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Deposits from signed rental agreements sync here automatically once an active residency starts.
            </p>
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((d) => (
            <Card key={d.id}>
              <CardBody className="space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-800">{d.propertyTitle}</h3>
                      <Badge
                        variant={
                          d.status === 'Disputed'
                            ? 'danger'
                            : d.status === 'Refunded' || d.status === 'ResolvedByAdmin'
                              ? 'success'
                              : d.status === 'DeductionProposed'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {d.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tenant: {d.tenantName} • Landlord: {d.ownerName}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Held Deposit</p>
                    <p className="text-lg font-black text-teal-700">৳{d.initialAmount.toLocaleString()}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-center">
                  <div>
                    <span className="text-slate-400 block">Initial</span>
                    <strong className="text-slate-800">৳{d.initialAmount.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Deduction</span>
                    <strong className="text-amber-700">৳{d.proposedDeduction.toLocaleString()}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Refundable</span>
                    <strong className="text-emerald-700">
                      ৳{(d.status === 'Refunded' || d.status === 'ResolvedByAdmin' ? d.refundedAmount : d.netPayableRefund).toLocaleString()}
                    </strong>
                  </div>
                </div>

                {d.deductionReason && (
                  <p className="text-xs text-slate-600 bg-amber-50/70 rounded-xl px-3 py-2 border border-amber-100">
                    <strong>Landlord Settlement Note:</strong> {d.deductionReason}
                  </p>
                )}

                {d.disputeReason && (
                  <p className="text-xs text-rose-800 bg-rose-50 rounded-xl px-3 py-2 border border-rose-100">
                    <strong>Tenant Dispute Reason:</strong> {d.disputeReason}
                  </p>
                )}

                {d.adminDecisionNote && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 rounded-xl px-3 py-2 border border-emerald-200 flex items-start gap-1.5">
                    <Scale className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>Admin Mediation Ruling:</strong> Refund ৳{(d.adminAwardedRefund ?? d.refundedAmount).toLocaleString()} — {d.adminDecisionNote}
                    </span>
                  </p>
                )}

                {(d.ownerProofImages.length > 0 || d.tenantProofImages.length > 0) && (
                  <div className="flex flex-wrap gap-2">
                    {d.ownerProofImages.map((img, i) => (
                      <a key={`o-${i}`} href={resolveMediaUrl(img)} target="_blank" rel="noreferrer">
                        <img src={resolveMediaUrl(img)} alt="Owner proof" className="h-14 w-20 object-cover rounded-lg border border-slate-200" />
                      </a>
                    ))}
                    {d.tenantProofImages.map((img, i) => (
                      <a key={`t-${i}`} href={resolveMediaUrl(img)} target="_blank" rel="noreferrer">
                        <img src={resolveMediaUrl(img)} alt="Tenant proof" className="h-14 w-20 object-cover rounded-lg border border-rose-200" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {mode === 'owner' && (d.status === 'Held' || d.status === 'DeductionProposed') && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        setSettleTarget(d);
                        setDeductionAmt(String(d.proposedDeduction || 0));
                        setDeductionReason(d.deductionReason || '');
                        setOwnerProofs(d.ownerProofImages || []);
                      }}
                    >
                      Propose Refund / Deduction
                    </Button>
                  )}

                  {mode === 'tenant' && (d.status === 'Held' || d.status === 'DeductionProposed') && (
                    <>
                      {d.status === 'DeductionProposed' && (
                        <Button size="sm" variant="primary" loading={busy} onClick={() => handleConfirmRefund(d.id)}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Accept Refund (৳{d.netPayableRefund.toLocaleString()})
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-rose-600 border-rose-200 hover:bg-rose-50"
                        onClick={() => {
                          setDisputeTarget(d);
                          setDisputeReason('');
                          setTenantProofs([]);
                        }}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Open Dispute
                      </Button>
                    </>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Owner Propose Settlement Modal */}
      <Modal
        isOpen={!!settleTarget}
        onClose={() => setSettleTarget(null)}
        title="Propose Security Deposit Settlement"
      >
        <form onSubmit={handleProposeSettlement} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deduction Amount (BDT, 0 for full refund)</label>
            <input
              type="number"
              min="0"
              max={settleTarget?.initialAmount || 0}
              value={deductionAmt}
              onChange={(e) => setDeductionAmt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Itemized Reason / Inspection Notes</label>
            <textarea
              rows={2}
              value={deductionReason}
              onChange={(e) => setDeductionReason(e.target.value)}
              placeholder="e.g., Full deposit refunded / Paint touchup ৳500"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Attach Photo Proof (optional)</label>
            <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer hover:bg-slate-50">
              <Camera className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Upload Evidence Image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleUploadProof(e.target.files[0], 'owner')}
              />
            </label>
            {ownerProofs.length > 0 && (
              <p className="text-[11px] text-emerald-700 mt-1">{ownerProofs.length} image(s) attached</p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setSettleTarget(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Send to Tenant</Button>
          </div>
        </form>
      </Modal>

      {/* Tenant Dispute Modal */}
      <Modal
        isOpen={!!disputeTarget}
        onClose={() => setDisputeTarget(null)}
        title="Open Deposit Dispute for Admin Mediation"
      >
        <form onSubmit={handleOpenDispute} className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>StaySpace SuperAdmin will review both parties&apos; uploaded photos and issue a binding refund ruling.</span>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dispute Explanation</label>
            <textarea
              rows={3}
              required
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Explain why the deduction is unfair or share room handover status..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Upload Move-Out Photo Proof (optional)</label>
            <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 cursor-pointer hover:bg-slate-50">
              <Camera className="h-4 w-4" />
              {uploading ? 'Uploading...' : 'Upload Evidence Image'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleUploadProof(e.target.files[0], 'tenant')}
              />
            </label>
            {tenantProofs.length > 0 && (
              <p className="text-[11px] text-emerald-700 mt-1">{tenantProofs.length} image(s) attached</p>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDisputeTarget(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Submit Dispute to Admin</Button>
          </div>
        </form>
      </Modal>

      {/* Manual Deposit Entry Modal (Owner) */}
      <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Track Security Deposit">
        <form onSubmit={handleCreateRecord} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Property</label>
            <select
              value={newPropId}
              onChange={(e) => setNewPropId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {propOptions.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="deposit-tenant" className="block text-xs font-semibold text-slate-700 mb-1">Tenant</label>
            <select
              id="deposit-tenant"
              value={chosenTenantId ?? ''}
              onChange={(e) => setNewTenantId(e.target.value)}
              disabled={propTenants.length === 0}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {propTenants.length === 0 && <option value="">No tenant in this property yet</option>}
              {propTenants.map((t) => (
                <option key={t.tenantUserId} value={t.tenantUserId}>{t.tenantFullName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Deposit Amount (BDT)</label>
            <input
              type="number"
              min="500"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy} disabled={!chosenTenantId}>Create Tracker</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
