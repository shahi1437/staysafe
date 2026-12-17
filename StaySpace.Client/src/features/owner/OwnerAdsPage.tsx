import React from 'react';
import { useTr } from '../../lib/tr';
import { Link, useNavigate } from 'react-router-dom';
import {
  Megaphone,
  Plus,
  Sparkles,
  CalendarPlus,
  Pencil,
  Trash2,
  Receipt,
  RefreshCw,
  Loader2,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Building2,
  ArrowRight,
  BookOpenCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { PaymentGatewayModal } from '../../components/payments/PaymentGatewayModal';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import type { Advertisement, AdvertisementPayment, RefundRecord } from '../../types/property.types';

interface OwnerPropertyOption {
  id: string;
  title: string;
  description: string;
  baseRent: number;
  gasBill?: number;
  waterBill?: number;
  termsAndConditions?: string;
  area: string;
  city: string;
  isApproved: boolean;
}

const BOOST_TIERS = [
  {
    planName: 'Vacancy Boost (7 Days)',
    days: 7,
    cost: 299,
    priority: '+10 Priority',
    desc: 'Matches our ৳299 Vacancy Boost pack—highlights your flat, room, or seat near top city search for 7 days.',
  },
  {
    planName: 'Featured Banner',
    days: 14,
    cost: 899,
    priority: '+20 Priority',
    desc: 'Promoted amber badge + upper search placement for 14 days.',
  },
  {
    planName: 'Top National',
    days: 30,
    cost: 1499,
    priority: '+30 Priority',
    desc: 'Maximum visibility nationwide across Search & Marketplace for 30 days.',
  },
];

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70';

const adStatusVariant = (status: string): 'success' | 'warning' | 'danger' | 'neutral' => {
  if (status === 'Active') return 'success';
  if (status === 'PendingModeration') return 'warning';
  if (status === 'Rejected' || status === 'Removed') return 'danger';
  return 'neutral';
};

export const OwnerAdsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const [tab, setTab] = React.useState<'ads' | 'payments' | 'refunds'>('ads');
  const [loading, setLoading] = React.useState(true);
  const [ads, setAds] = React.useState<Advertisement[]>([]);
  const [payments, setPayments] = React.useState<AdvertisementPayment[]>([]);
  const [refunds, setRefunds] = React.useState<RefundRecord[]>([]);
  const [properties, setProperties] = React.useState<OwnerPropertyOption[]>([]);

  // Create / Edit modal state
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingAd, setEditingAd] = React.useState<Advertisement | null>(null);
  const [savingAd, setSavingAd] = React.useState(false);
  const [formState, setFormState] = React.useState({
    propertyId: '',
    title: '',
    description: '',
    monthlyRent: 6500,
    gasBill: 500,
    waterBill: 300,
    securityDeposit: 6500,
    termsAndConditions: '',
    durationDays: 30,
  });

  // Extend modal state
  const [extendTarget, setExtendTarget] = React.useState<Advertisement | null>(null);
  const [additionalDays, setAdditionalDays] = React.useState(15);
  const [extending, setExtending] = React.useState(false);

  // Boost selection + Gateway modal state
  const [boostTarget, setBoostTarget] = React.useState<Advertisement | null>(null);
  const [selectedTier, setSelectedTier] = React.useState(BOOST_TIERS[1]);
  const [creatingBoost, setCreatingBoost] = React.useState(false);
  const [gatewayState, setGatewayState] = React.useState<{
    open: boolean;
    referenceId: string;
    title: string;
    amount: number;
  }>({ open: false, referenceId: '', title: '', amount: 0 });

  // Remove & pro-rata refund modal state
  const [removeTarget, setRemoveTarget] = React.useState<Advertisement | null>(null);
  const [removeReason, setRemoveReason] = React.useState('Unit occupied / owner requested early removal');
  const [removing, setRemoving] = React.useState(false);

  const fetchAll = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const [propsRes, adsRes, payRes, refRes] = await Promise.all([
        apiClient.get(`/client/properties/owner/${user.id}`),
        apiClient.get('/client/advertisements/owner/me'),
        apiClient.get('/client/advertisements/payments/my'),
        apiClient.get('/client/advertisements/refunds/my'),
      ]);

      const propList = propsRes.data?.data ?? propsRes.data ?? [];
      setProperties(
        propList.map((p: any) => ({
          id: p.id,
          title: p.title,
          description: p.description || '',
          baseRent: Number(p.baseRent ?? 6500),
          gasBill: Number(p.gasBill ?? 500),
          waterBill: Number(p.waterBill ?? 300),
          termsAndConditions: p.termsAndConditions || '',
          area: p.area || '',
          city: p.city || '',
          isApproved: Boolean(p.isApproved),
        })),
      );

      setAds(adsRes.data?.data ?? adsRes.data ?? []);
      setPayments(payRes.data?.data ?? payRes.data ?? []);
      setRefunds(refRes.data?.data ?? refRes.data ?? []);
    } catch {
      toast.error(tr("Failed to load advertisement workspace."));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const applyPropertyDefaults = (propId: string) => {
    const picked = properties.find((p) => p.id === propId);
    if (!picked) return;
    setFormState((prev) => ({
      ...prev,
      propertyId: picked.id,
      title: `${picked.title} — Now Renting`,
      description: picked.description || `${picked.title} in ${picked.area}, ${picked.city}.`,
      monthlyRent: picked.baseRent,
      gasBill: picked.gasBill ?? 500,
      waterBill: picked.waterBill ?? 300,
      securityDeposit: picked.baseRent,
      termsAndConditions:
        picked.termsAndConditions ||
        '1 month security deposit required. Monthly rent payable by the 5th.',
    }));
  };

  const openCreateModal = () => {
    setEditingAd(null);
    if (properties.length > 0) {
      const first = properties[0];
      setFormState({
        propertyId: first.id,
        title: `${first.title} — Now Renting`,
        description: first.description || `${first.title} in ${first.area}, ${first.city}.`,
        monthlyRent: first.baseRent,
        gasBill: first.gasBill ?? 500,
        waterBill: first.waterBill ?? 300,
        securityDeposit: first.baseRent,
        termsAndConditions: first.termsAndConditions || '1 month advance security deposit required.',
        durationDays: 30,
      });
    } else {
      setFormState({
        propertyId: '',
        title: '',
        description: '',
        monthlyRent: 6500,
        gasBill: 500,
        waterBill: 300,
        securityDeposit: 6500,
        termsAndConditions: '',
        durationDays: 30,
      });
    }
    setFormOpen(true);
  };

  const openEditModal = (ad: Advertisement) => {
    setEditingAd(ad);
    setFormState({
      propertyId: ad.propertyId,
      title: ad.title,
      description: ad.description,
      monthlyRent: ad.monthlyRent,
      gasBill: ad.gasBill,
      waterBill: ad.waterBill,
      securityDeposit: ad.securityDeposit,
      termsAndConditions: ad.termsAndConditions || '',
      durationDays: ad.durationDays,
    });
    setFormOpen(true);
  };

  const handleSaveAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.propertyId) {
      toast.error(tr("Please add a property before creating an advertisement."));
      return;
    }
    try {
      setSavingAd(true);
      const payload = {
        ...formState,
        monthlyRent: Number(formState.monthlyRent),
        gasBill: Number(formState.gasBill || 0),
        waterBill: Number(formState.waterBill || 0),
        securityDeposit: Number(formState.securityDeposit || 0),
        durationDays: Number(formState.durationDays || 30),
      };
      if (editingAd) {
        await apiClient.put(`/client/advertisements/${editingAd.id}`, payload);
        toast.success(tr("Advertisement updated."));
      } else {
        await apiClient.post('/client/advertisements', payload);
        toast.success(tr("Advertisement created and submitted for Admin moderation!"));
      }
      setFormOpen(false);
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to save advertisement."));
    } finally {
      setSavingAd(false);
    }
  };

  const handleExtend = async () => {
    if (!extendTarget) return;
    try {
      setExtending(true);
      await apiClient.post(`/client/advertisements/${extendTarget.id}/extend`, {
        additionalDays: Number(additionalDays),
      });
      toast.success(`Extended "${extendTarget.title}" by ${additionalDays} days.`);
      setExtendTarget(null);
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to extend advertisement."));
    } finally {
      setExtending(false);
    }
  };

  const handleProceedBoostPayment = async () => {
    if (!boostTarget) return;
    try {
      setCreatingBoost(true);
      const res = await apiClient.post(`/client/advertisements/${boostTarget.id}/boost`, {
        boostPlanName: selectedTier.planName,
        boostDays: selectedTier.days,
      });
      const boostId = res.data?.data ?? res.data;
      if (!boostId) {
        toast.error(tr("Failed to initiate boost order."));
        return;
      }
      const targetTitle = boostTarget.title;
      setBoostTarget(null);
      setGatewayState({
        open: true,
        referenceId: boostId,
        title: `Boost Ad: ${targetTitle} (${selectedTier.planName})`,
        amount: selectedTier.cost,
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not create boost order."));
    } finally {
      setCreatingBoost(false);
    }
  };

  const handleRemoveAd = async () => {
    if (!removeTarget) return;
    try {
      setRemoving(true);
      const res = await apiClient.post(`/client/advertisements/${removeTarget.id}/remove`, {
        reason: removeReason,
      });
      const refund: RefundRecord | undefined = res.data?.data;
      toast.success(
        refund && refund.refundAmount > 0
          ? `Ad removed. Pro-rata refund of ৳${refund.refundAmount.toLocaleString()} queued for Admin processing.`
          : tr("Advertisement removed."),
      );
      setRemoveTarget(null);
      await fetchAll();
      if (refund && refund.refundAmount > 0) {
        setTab('refunds');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to remove advertisement."));
    } finally {
      setRemoving(false);
    }
  };

  const approvedPropertyCount = properties.filter((p) => p.isApproved).length;
  const eligibleAds = ads.filter((a) => a.status !== 'Removed' && a.status !== 'Rejected');

  const handleQuickTierClick = (tier: (typeof BOOST_TIERS)[number]) => {
    setSelectedTier(tier);
    if (properties.length === 0) {
      toast(tr("Step 1: Add at least one property free before boosting."), { icon: '🏠' });
      navigate('/portal/owner/properties/new');
      return;
    }
    if (eligibleAds.length === 0) {
      toast(tr("Step 2: Create a free advertisement first, then pay for your selected boost pack."), { icon: '📢' });
      openCreateModal();
      return;
    }
    setBoostTarget(eligibleAds[0]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Advertisements & Boost Marketplace")}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Publish promotional property ads free (৳0), optionally purchase Boost packs via Digital Payment, extend duration, or claim early-removal refunds.
          </p>
        </div>
        {properties.length === 0 ? (
          <Link to="/portal/owner/properties/new">
            <Button>
              <Building2 className="h-4 w-4" /> {' '}{tr("Add Property First (Free)")}
            </Button>
          </Link>
        ) : (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Create Advertisement (৳0)
          </Button>
        )}
      </div>

      {/* Live 4-Step Activation Roadmap */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            num: '01',
            title: 'List Property (৳0)',
            done: properties.length > 0,
            status: properties.length > 0 ? `${properties.length} property listed` : 'Required first step',
            actionLabel: properties.length === 0 ? 'Add Property →' : undefined,
            onAction: properties.length === 0 ? () => navigate('/portal/owner/properties/new') : undefined,
          },
          {
            num: '02',
            title: tr("Admin Approval"),
            done: approvedPropertyCount > 0,
            status:
              properties.length === 0
                ? 'Waiting for Step 01'
                : approvedPropertyCount > 0
                  ? `${approvedPropertyCount}/${properties.length} approved`
                  : `${properties.length} pending Admin review`,
          },
          {
            num: '03',
            title: 'Create Ad Draft (৳0)',
            done: ads.length > 0,
            status: ads.length > 0 ? `${ads.length} ad(s) created` : properties.length > 0 ? 'Ready to draft free ad' : 'Needs 1 property',
            actionLabel: ads.length === 0 && properties.length > 0 ? 'Create Free Ad →' : undefined,
            onAction: ads.length === 0 && properties.length > 0 ? openCreateModal : undefined,
          },
          {
            num: '04',
            title: 'Purchase Boost (৳299+)',
            done: ads.some((a) => a.isBoosted),
            status: ads.some((a) => a.isBoosted)
              ? `${ads.filter((a) => a.isBoosted).length} active boost`
              : 'Optional when vacant',
          },
        ].map((step) => (
          <div
            key={step.num}
            className={`rounded-2xl border p-4 transition-colors ${
              step.done ? 'border-emerald-200 bg-emerald-50/50' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{tr("Step")}{' '} {step.num}</span>
              {step.done ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <Clock className="h-4 w-4 text-amber-500" />
              )}
            </div>
            <p className="text-sm font-bold text-slate-800 mt-1">{step.title}</p>
            <p className="text-xs text-slate-500 mt-0.5">{step.status}</p>
            {step.actionLabel && step.onAction && (
              <button
                type="button"
                onClick={step.onAction}
                className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline cursor-pointer"
              >
                {step.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'ads' as const, label: `My Advertisements (${ads.length})`, icon: Megaphone },
          { id: 'payments' as const, label: `Ad Payments (${payments.length})`, icon: Receipt },
          { id: 'refunds' as const, label: `Refund Requests (${refunds.length})`, icon: RefreshCw },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              tab === item.id
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-300'
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : tab === 'ads' ? (
        ads.length === 0 ? (
          <Card>
            <CardBody className="py-12 px-6 text-center space-y-4">
              <Megaphone className="h-10 w-10 text-teal-400 mx-auto" />
              <div className="space-y-1.5">
                <p className="font-bold text-base text-slate-800">
                  {properties.length === 0
                    ? tr("Add your first property to start boosting")
                    : tr("No advertisements created yet")}
                </p>
                <p className="text-xs text-slate-500 max-w-lg mx-auto leading-relaxed">
                  {properties.length === 0
                    ? 'To purchase a Vacancy Boost (from ৳299), first list your flat, room, or hostel free (৳0). Once listed, you can create an advertisement draft and choose any Boost pack below.'
                    : 'Creating an advertisement is ৳0. Draft your ad for any listed property, then click "Boost Ad" to unlock top search ranking.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {properties.length === 0 ? (
                  <>
                    <Link to="/portal/owner/properties/new">
                      <Button>
                        <Building2 className="h-4 w-4" /> {' '}{tr("Add Your First Property (Free)")}
                      </Button>
                    </Link>
                    <Link to="/portal/owner/properties">
                      <Button variant="outline">{tr("View My Properties")}</Button>
                    </Link>
                  </>
                ) : (
                  <Button onClick={openCreateModal}>
                    <Plus className="h-4 w-4" /> {' '}{tr("Create First Advertisement (Free)")}
                  </Button>
                )}
              </div>
            </CardBody>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {ads.map((ad) => (
              <Card
                key={ad.id}
                className={ad.isBoosted ? 'border-amber-300 ring-1 ring-amber-200' : undefined}
              >
                <div className="relative h-44 bg-slate-100 overflow-hidden rounded-t-2xl">
                  <img
                    src={resolveMediaUrl(ad.coverImageUrl) || PLACEHOLDER_IMG}
                    alt={ad.title}
                    className="h-full w-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
                  />
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                    <Badge variant={adStatusVariant(ad.status)}>{ad.status}</Badge>
                    {ad.isBoosted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white shadow">
                        <Sparkles className="h-3 w-3" /> {' '}{tr("Boosted (")}{ad.boostPriority})
                      </span>
                    )}
                    {ad.isApprovedByAdmin ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> {' '}{tr("Admin Approved")}
                      </Badge>
                    ) : (
                      <Badge variant="warning">
                        <Clock className="h-3 w-3" /> {' '}{tr("Awaiting Moderation")}
                      </Badge>
                    )}
                  </div>
                </div>

                <CardBody className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-800">{ad.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {ad.propertyTitle} {' '}{tr("·")}{' '} {ad.propertyArea}, {ad.propertyCity}
                    </p>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-2">{ad.description}</p>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-center text-xs">
                    <div>
                      <p className="text-slate-400">{tr("Rent")}</p>
                      <p className="font-bold text-teal-700 mt-0.5">৳{ad.monthlyRent.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">{tr("Gas / Water")}</p>
                      <p className="font-semibold text-slate-700 mt-0.5">
                        ৳{ad.gasBill} / ৳{ad.waterBill}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">{tr("Deposit")}</p>
                      <p className="font-semibold text-slate-700 mt-0.5">৳{ad.securityDeposit.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">{tr("Time Left")}</p>
                      <p className="font-bold text-slate-800 mt-0.5">
                        {ad.remainingDays}d / {ad.durationDays}d
                      </p>
                    </div>
                  </div>

                  {ad.status !== 'Removed' && (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <Button variant="outline" size="sm" onClick={() => openEditModal(ad)}>
                        <Pencil className="h-3.5 w-3.5" /> {' '}{tr("Edit")}
                      </Button>
                      {ad.status !== 'Rejected' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAdditionalDays(15);
                              setExtendTarget(ad);
                            }}
                          >
                            <CalendarPlus className="h-3.5 w-3.5" /> {' '}{tr("Extend")}
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            className="bg-amber-600 hover:bg-amber-700"
                            onClick={() => {
                              setSelectedTier(BOOST_TIERS[1]);
                              setBoostTarget(ad);
                            }}
                          >
                            <Sparkles className="h-3.5 w-3.5" /> {ad.isBoosted ? tr("Extend Boost") : tr("Boost Ad")}
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 ml-auto"
                        onClick={() => setRemoveTarget(ad)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {' '}{tr("Remove & Refund")}
                      </Button>
                    </div>
                  )}
                </CardBody>
              </Card>
            ))}
          </div>
        )
      ) : tab === 'payments' ? (
        <Card>
          <CardBody>
            {payments.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">{tr("No advertisement or boost payments recorded yet.")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">{tr("Advertisement")}</th>
                      <th className="py-3 pr-4">{tr("Type")}</th>
                      <th className="py-3 pr-4">{tr("Method")}</th>
                      <th className="py-3 pr-4">{tr("Amount")}</th>
                      <th className="py-3 pr-4">{tr("Transaction ID")}</th>
                      <th className="py-3">{tr("Paid At")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-medium text-slate-800">{p.advertisementTitle}</td>
                        <td className="py-3 pr-4">
                          <Badge variant="teal">{p.paymentType}</Badge>
                        </td>
                        <td className="py-3 pr-4 text-slate-600">{p.paymentMethod}</td>
                        <td className="py-3 pr-4 font-bold text-emerald-700">৳{p.amount.toLocaleString()}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-500">{p.transactionId}</td>
                        <td className="py-3 text-xs text-slate-500">{new Date(p.paidAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      ) : (
        <Card>
          <CardBody>
            {refunds.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">{tr("No early-removal refund claims submitted yet.")}</p>
            ) : (
              <div className="space-y-3">
                {refunds.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{r.advertisementTitle}</span>
                        <Badge
                          variant={
                            r.status === 'Processed'
                              ? 'success'
                              : r.status === 'Rejected'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Paid: ৳{r.totalPaidAmount.toLocaleString()} {' '}{tr("· Unused")}{' '} {r.remainingDays}/{r.totalDays} {' '}{tr("days · Reason:")}{' '} {r.reason}
                      </p>
                      {r.adminNote && (
                        <p className="text-xs text-slate-600 italic">{tr("Admin Note:")}{' '} {r.adminNote}</p>
                      )}
                    </div>
                    <div className="text-left sm:text-right shrink-0">
                      <p className="text-xs text-slate-400">{tr("Pro-Rata Refund")}</p>
                      <p className="text-lg font-extrabold text-teal-700">৳{r.refundAmount.toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {/* Boost Packages & Platform Rules Always Visible */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        <Card className="lg:col-span-2">
          <CardBody className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-800">{tr("Vacancy Boost Packages & Direct Purchase")}</h2>
                <p className="text-xs text-slate-500">
                  {tr("All packs pay via Digital Payment Gateway (bKash / Nagad / Card sandbox) and activate top search placement.")}
                </p>
              </div>
              <Badge variant="teal">{tr("Zero Auto-Renewal")}</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {BOOST_TIERS.map((tier) => (
                <div
                  key={tier.planName}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-amber-700">{tier.days} {' '}{tr("Days")}</span>
                      <span className="text-[11px] font-semibold text-slate-500">{tier.priority}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-800 mt-1">{tier.planName}</p>
                    <p className="text-2xl font-black text-teal-700 mt-1">৳{tier.cost}</p>
                    <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{tier.desc}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant={tier.cost === 299 ? 'primary' : 'outline'}
                    onClick={() => handleQuickTierClick(tier)}
                    className="w-full"
                  >
                    <span>
                      {properties.length === 0
                        ? tr("Add Property First")
                        : eligibleAds.length === 0
                          ? tr("Create Ad to Buy")
                          : `Buy ৳${tier.cost} Boost`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-3">
            <div className="flex items-center gap-2 text-slate-800">
              <BookOpenCheck className="h-4 w-4 text-teal-600 shrink-0" />
              <h2 className="text-base font-bold">{tr("Rules & Refund Policy")}</h2>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>
                <strong className="text-slate-800">{tr("1. Eligibility & Moderation:")}</strong> {' '}{tr("New properties and advertisements begin as")}{' '} <code className="text-teal-700">{tr("PendingModeration")}</code> {' '}{tr("and require Admin approval to appear in public Search.")}
              </li>
              <li>
                <strong className="text-slate-800">{tr("2. Blocked Statuses:")}</strong> {' '}{tr("Ads marked")}{' '} <code className="text-rose-600">{tr("Rejected")}</code> {' '}{tr("or")}{' '} <code className="text-rose-600">{tr("Removed")}</code> {' '}{tr("cannot purchase new boosts.")}
              </li>
              <li>
                <strong className="text-slate-800">{tr("3. Early-Rental Pro-Rata Refund:")}</strong> {' '}{tr("Unit rented before boost expiry? Use")}{' '} <strong>{tr("Remove & Refund")}</strong> {' '}{tr("on the ad to queue an automatic refund for unused days (")}<code className="text-slate-700">{tr("Paid × Remaining / Total")}</code>).
              </li>
              <li>
                <strong className="text-slate-800">{tr("4. Zero Rent Commission:")}</strong> {' '}{tr("Monthly cash or direct bank rent tracking carries 0% platform deduction.")}
              </li>
            </ul>
          </CardBody>
        </Card>
      </div>

      {/* Create / Edit Advertisement Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAd ? tr("Edit Advertisement") : tr("Create Property Advertisement")}
        size="lg"
      >
        <form onSubmit={handleSaveAd} className="space-y-4">
          {!editingAd && (
            <Select
              label={tr("Select Your Property")}
              value={formState.propertyId}
              options={properties.map((p) => ({
                value: p.id,
                label: `${p.title} (${p.area}, ${p.city})`,
              }))}
              onChange={(e) => applyPropertyDefaults(e.target.value)}
            />
          )}

          <Input
            label={tr("Advertisement Headline")}
            value={formState.title}
            onChange={(e) => setFormState({ ...formState, title: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Input
              label="Monthly Rent (৳)"
              type="number"
              value={formState.monthlyRent}
              onChange={(e) => setFormState({ ...formState, monthlyRent: Number(e.target.value) })}
              required
            />
            <Input
              label="Gas Bill (৳)"
              type="number"
              value={formState.gasBill}
              onChange={(e) => setFormState({ ...formState, gasBill: Number(e.target.value) })}
            />
            <Input
              label="Water Bill (৳)"
              type="number"
              value={formState.waterBill}
              onChange={(e) => setFormState({ ...formState, waterBill: Number(e.target.value) })}
            />
            <Input
              label="Security Deposit (৳)"
              type="number"
              value={formState.securityDeposit}
              onChange={(e) => setFormState({ ...formState, securityDeposit: Number(e.target.value) })}
            />
          </div>

          {!editingAd && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <Input
                label={tr("Campaign Duration (Days)")}
                type="number"
                min={7}
                max={365}
                value={formState.durationDays}
                onChange={(e) => setFormState({ ...formState, durationDays: Number(e.target.value) })}
              />
              <div className="rounded-xl bg-teal-50 border border-teal-100 px-3 py-2 text-xs text-teal-800">
                <strong>৳0 Ad Creation:</strong> Submitting an ad draft is free. Purchase an optional Boost (৳299 / ৳899 / ৳1,499) once created.
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">{tr("Advertisement Description")}</label>
            <textarea
              rows={3}
              className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-slate-700">{tr("Terms & House Rules")}</label>
            <textarea
              rows={2}
              className="w-full rounded-xl border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              value={formState.termsAndConditions}
              onChange={(e) => setFormState({ ...formState, termsAndConditions: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              {tr("Cancel")}
            </Button>
            <Button type="submit" disabled={savingAd}>
              {savingAd ? tr("Saving...") : editingAd ? tr("Update Advertisement") : tr("Submit Advertisement")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Extend Duration Modal */}
      <Modal
        isOpen={!!extendTarget}
        onClose={() => setExtendTarget(null)}
        title={tr("Extend Advertisement Duration")}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {tr("Extend active campaign duration for")}{' '} <strong>{extendTarget?.title}</strong>.
          </p>
          <div className="flex gap-2">
            {[7, 15, 30, 60].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setAdditionalDays(days)}
                className={`flex-1 rounded-xl border py-2 text-sm font-semibold transition-all ${
                  additionalDays === days
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 text-slate-600 hover:border-teal-300'
                }`}
              >
                +{days} {' '}{tr("Days")}
              </button>
            ))}
          </div>
          <Input
            label={tr("Custom Additional Days")}
            type="number"
            min={1}
            max={180}
            value={additionalDays}
            onChange={(e) => setAdditionalDays(Number(e.target.value))}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExtendTarget(null)}>{tr("Cancel")}</Button>
            <Button onClick={handleExtend} disabled={extending}>
              {extending ? tr("Extending...") : `Confirm +${additionalDays} Days`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Boost Package Picker Modal */}
      <Modal
        isOpen={!!boostTarget}
        onClose={() => setBoostTarget(null)}
        title={tr("Boost Advertisement Visibility")}
        size="lg"
      >
        <div className="space-y-4">
          {eligibleAds.length > 1 && boostTarget ? (
            <Select
              label={tr("Select Advertisement to Boost")}
              value={boostTarget.id}
              options={eligibleAds.map((a) => ({
                value: a.id,
                label: `${a.title} (${a.status})`,
              }))}
              onChange={(e) => {
                const picked = eligibleAds.find((a) => a.id === e.target.value);
                if (picked) setBoostTarget(picked);
              }}
            />
          ) : (
            <p className="text-sm text-slate-600">
              {tr("Promote")}{' '} <strong>{boostTarget?.title}</strong> {' '}{tr("to rank above non-boosted properties in search results.")}
            </p>
          )}
          {boostTarget && !boostTarget.isApprovedByAdmin && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              <strong>{tr("Moderation Notice:")}</strong> {' '}{tr("This advertisement is awaiting Admin approval. Your paid boost priority will appear in public search immediately after Admin approves it.")}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {BOOST_TIERS.map((tier) => {
              const active = selectedTier.planName === tier.planName;
              return (
                <button
                  key={tier.planName}
                  type="button"
                  onClick={() => setSelectedTier(tier)}
                  className={`rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? 'border-amber-500 bg-amber-50/70 ring-1 ring-amber-400'
                      : 'border-slate-200 hover:border-amber-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-amber-700">{tier.days} {' '}{tr("Days")}</span>
                    <span className="text-[11px] font-semibold text-slate-500">{tier.priority}</span>
                  </div>
                  <p className="font-bold text-slate-800 mt-1">{tier.planName}</p>
                  <p className="text-2xl font-extrabold text-amber-600 mt-2">৳{tier.cost}</p>
                  <p className="text-xs text-slate-500 mt-2">{tier.desc}</p>
                </button>
              );
            })}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setBoostTarget(null)}>{tr("Cancel")}</Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700"
              onClick={handleProceedBoostPayment}
              disabled={creatingBoost}
            >
              <Sparkles className="h-4 w-4" />
              {creatingBoost ? tr("Creating Order...") : `Pay ৳${selectedTier.cost} via Gateway`}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Remove & Refund Confirmation Modal */}
      <Modal
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        title={tr("Remove Advertisement & Claim Pro-Rata Refund")}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-bold">{tr("Automatic Pro-Rata Refund Calculation")}</p>
              <p className="mt-1">
                {tr("If paid boost or campaign days remain unused (")}{removeTarget?.remainingDays ?? 0} {' '}{tr("days left), StaySpace calculates")}{' '}
                <code>{tr("TotalPaid × RemainingDays / TotalDays")}</code> {' '}{tr("and queues your refund for Admin disbursement.")}
              </p>
            </div>
          </div>
          <Input
            label={tr("Reason for Early Removal")}
            value={removeReason}
            onChange={(e) => setRemoveReason(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRemoveTarget(null)}>{tr("Cancel")}</Button>
            <Button variant="danger" onClick={handleRemoveAd} disabled={removing}>
              {removing ? tr("Processing...") : tr("Confirm Remove Ad")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Signed Payment Gateway Modal */}
      <PaymentGatewayModal
        isOpen={gatewayState.open}
        onClose={() => setGatewayState((s) => ({ ...s, open: false }))}
        purpose="AdBoost"
        referenceId={gatewayState.referenceId}
        title={gatewayState.title}
        amount={gatewayState.amount}
        onVerifiedSuccess={() => {
          setGatewayState((s) => ({ ...s, open: false }));
          fetchAll();
        }}
      />
    </div>
  );
};
