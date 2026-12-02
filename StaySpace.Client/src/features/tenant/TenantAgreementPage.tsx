import React from 'react';
import { FileText, Download, CheckCircle2, Loader2, AlertCircle, PenLine, Clock } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface AgreementData {
  id: string;
  agreementNumber: string;
  propertyName: string;
  propertyAddress: string;
  tenantName: string;
  ownerName: string;
  roomNumber: string;
  seatLabel: string;
  monthlyRent: number;
  securityDeposit: number;
  startDate: string;
  endDate: string;
  isSignedByOwner: boolean;
  isSignedByTenant: boolean;
  isSigned: boolean;
  signedAt?: string;
  termsAndConditions: string;
}

export const TenantAgreementPage: React.FC = () => {
  const { user } = useAuthStore();
  const [agreement, setAgreement] = React.useState<AgreementData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [signing, setSigning] = React.useState(false);

  const loadAgreement = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/billing/tenant/${user.id}/agreement`);
      const d = res.data?.data ?? res.data;
      if (d && d.agreementNumber) {
        setAgreement({
          id: d.id,
          agreementNumber: d.agreementNumber,
          propertyName: d.propertyName || d.propertyTitle || 'Managed Property',
          propertyAddress: d.propertyAddress || 'Bangladesh',
          tenantName: d.tenantName || user.fullName || 'Tenant',
          ownerName: d.ownerName || 'Property Owner',
          roomNumber: d.roomNumber || 'N/A',
          seatLabel: d.seatLabel || 'Unit',
          monthlyRent: d.monthlyRent || 0,
          securityDeposit: d.securityDeposit || 0,
          startDate: d.startDate ? new Date(d.startDate).toLocaleDateString() : 'N/A',
          endDate: d.endDate ? new Date(d.endDate).toLocaleDateString() : 'N/A',
          isSignedByOwner: Boolean(d.isSignedByOwner ?? true),
          isSignedByTenant: Boolean(d.isSignedByTenant ?? d.isSigned),
          isSigned: Boolean(d.isSigned),
          signedAt: d.signedAt ? new Date(d.signedAt).toLocaleDateString() : undefined,
          termsAndConditions:
            d.termsAndConditions ||
            '1. Rent payable by the 5th of each month. 2. 30 days prior move-out notice required. 3. Refundable security deposit upon clearance.',
        });
      }
    } catch (err) {
      console.error('Failed to load agreement', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.fullName]);

  React.useEffect(() => {
    loadAgreement();
  }, [loadAgreement]);

  const handleSignAgreement = async () => {
    if (!agreement) return;
    try {
      setSigning(true);
      await apiClient.post(`/client/billing/agreements/${agreement.id}/sign`);
      toast.success('Agreement digitally signed & executed!');
      await loadAgreement();
    } catch {
      toast.error('Failed to digitally sign agreement.');
    } finally {
      setSigning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
        <p className="text-slate-500 font-medium">Loading your legal tenancy agreement...</p>
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
        <AlertCircle className="h-12 w-12 text-slate-300 mb-3" />
        <h3 className="text-lg font-bold text-slate-700">No Active Rental Agreement</h3>
        <p className="text-slate-500 max-w-sm mt-1 mb-6 text-sm">
          Once your booking application is approved and you check in, your digital tenancy agreement will appear here for review and signature.
        </p>
      </div>
    );
  }

  const termsList = agreement.termsAndConditions.split(/\d+\.\s*/).filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Rental Agreement</h1>
          <p className="text-slate-500 mt-1">Review terms and manage digital consent with your property owner.</p>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors"
        >
          <Download className="h-4 w-4" /> Print / Save PDF
        </button>
      </div>

      {/* Agreement Status Banner */}
      {agreement.isSigned ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-6 py-4">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800">Agreement Active & Signed</p>
            <p className="text-sm text-emerald-600 mt-0.5">
              Digitally executed on {agreement.signedAt || 'file'} by both Owner and Tenant.
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <Clock className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <p className="font-semibold text-amber-900">Pending Tenant Digital Consent</p>
              <p className="text-sm text-amber-700 mt-0.5">
                Please carefully review the rent, deposit, and terms below and sign to activate full execution.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            loading={signing}
            onClick={handleSignAgreement}
            className="shrink-0"
          >
            <PenLine className="h-4 w-4" /> Sign & Accept Terms
          </Button>
        </div>
      )}

      {/* Agreement Document */}
      <Card>
        <div className="border-b border-slate-100 px-8 py-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50">
            <FileText className="h-6 w-6 text-teal-600" />
          </div>
          <div>
            <h2 className="font-bold text-slate-800 text-lg">RENTAL TENANCY AGREEMENT</h2>
            <p className="text-sm text-slate-500">Agreement No: {agreement.agreementNumber}</p>
          </div>
        </div>

        <CardBody className="space-y-6">
          {/* Parties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Property Owner (Lessor)</p>
              <p className="font-semibold text-slate-800">{agreement.ownerName}</p>
            </div>
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-5">
              <p className="text-xs font-semibold text-teal-500 uppercase tracking-wider mb-3">Tenant (Lessee)</p>
              <p className="font-semibold text-slate-800">{agreement.tenantName}</p>
            </div>
          </div>

          {/* Property Details */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Property Details</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: 'Property', value: agreement.propertyName },
                { label: 'Address', value: agreement.propertyAddress },
                { label: 'Room', value: `Room ${agreement.roomNumber}` },
                { label: 'Seat/Bed', value: agreement.seatLabel },
                { label: 'Start Date', value: agreement.startDate },
                { label: 'End Date', value: agreement.endDate },
              ].map((f) => (
                <div key={f.label}>
                  <p className="text-xs text-slate-400">{f.label}</p>
                  <p className="font-medium text-slate-800 text-sm mt-0.5">{f.value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Financial Terms */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Financial Terms</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-teal-100 bg-teal-50 p-5 text-center">
                <p className="text-xs text-teal-500">Monthly Rent</p>
                <p className="text-2xl font-extrabold text-teal-700 mt-1">৳{agreement.monthlyRent.toLocaleString()}</p>
                <p className="text-xs text-teal-500 mt-0.5">Due by 5th of every month</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-5 text-center">
                <p className="text-xs text-slate-400">Security Deposit</p>
                <p className="text-2xl font-extrabold text-slate-700 mt-1">৳{agreement.securityDeposit.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-0.5">Refundable on move-out</p>
              </div>
            </div>
          </div>

          {/* Terms */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Terms & Conditions</h3>
            <ol className="space-y-2">
              {termsList.map((term, i) => (
                <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 text-xs font-bold mt-0.5">
                    {i + 1}
                  </span>
                  {term.trim()}
                </li>
              ))}
            </ol>
          </div>

          {/* Signature */}
          <div className="mt-6 grid grid-cols-2 gap-6 border-t border-slate-100 pt-6">
            <div className="text-center">
              <div className={`h-12 border-b-2 mb-2 flex items-center justify-center text-xs font-mono ${agreement.isSignedByOwner ? 'border-teal-400 text-teal-600' : 'border-slate-300 text-slate-400'}`}>
                {agreement.isSignedByOwner ? '[Digitally Verified Signature]' : '[Awaiting Owner Signature]'}
              </div>
              <p className="text-xs text-slate-500">Owner Signature</p>
              <p className="text-sm font-medium text-slate-700 mt-0.5">{agreement.ownerName}</p>
            </div>
            <div className="text-center">
              <div className={`h-12 border-b-2 mb-2 flex items-center justify-center text-xs font-mono ${agreement.isSignedByTenant ? 'border-teal-400 text-teal-600' : 'border-amber-300 text-amber-600'}`}>
                {agreement.isSignedByTenant ? '[Digitally Signed by Tenant]' : '[Pending Tenant Consent]'}
              </div>
              <p className="text-xs text-slate-500">Tenant Signature</p>
              <p className="text-sm font-medium text-slate-700 mt-0.5">{agreement.tenantName}</p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
};
