import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  FileText,
  Download,
  QrCode,
  ShieldCheck,
  Plus,
  Loader2,
  CheckCircle2,
  XCircle,
  KeyRound,
  ExternalLink,
} from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';

interface AgreementVersion {
  id: string;
  versionNumber: number;
  monthlyRent: number;
  securityDeposit: number;
  documentHash: string;
  changeSummary: string;
  createdAt: string;
}

interface DigitalAgreement {
  id: string;
  propertyId?: string;
  propertyTitle: string;
  propertyArea: string;
  propertyCity: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  tenantId: string;
  tenantName: string;
  tenantEmail: string;
  agreementNumber: string;
  status: string;
  versionNumber: number;
  documentHash: string;
  qrVerificationCode: string;
  monthlyRent: number;
  securityDeposit: number;
  startDate: string;
  endDate: string;
  termsAndConditions?: string;
  ownerResponsibilities?: string;
  tenantResponsibilities?: string;
  isSignedByOwner: boolean;
  ownerSignedAt?: string;
  isSignedByTenant: boolean;
  tenantSignedAt?: string;
  isSigned: boolean;
  signedAt?: string;
  revokedAt?: string;
  revocationReason?: string;
  createdAt: string;
  versions: AgreementVersion[];
  legalDisclaimer: string;
}

interface OwnerPropertyOption {
  id: string;
  title: string;
  baseRent: number;
}

const statusBadge = (status: string) => {
  if (status === 'Active' || status === 'FullySigned') return <Badge variant="success">{status}</Badge>;
  if (status === 'PartiallySigned' || status === 'PendingSignature') return <Badge variant="warning">{status}</Badge>;
  if (status === 'Cancelled' || status === 'Expired') return <Badge variant="danger">{status}</Badge>;
  return <Badge variant="neutral">{status}</Badge>;
};

export const AgreementsPage: React.FC = () => {
  const { user } = useAuthStore();
  const isOwner = user?.role === 'Owner' || user?.role === 'SuperAdmin';

  const [agreements, setAgreements] = useState<DigitalAgreement[]>([]);
  const [ownerProperties, setOwnerProperties] = useState<OwnerPropertyOption[]>([]);
  const [selected, setSelected] = useState<DigitalAgreement | null>(null);
  const [qrBlobUrl, setQrBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Create form (Owner)
  const [showCreate, setShowCreate] = useState(false);
  const [propertyId, setPropertyId] = useState('');
  const [tenantEmail, setTenantEmail] = useState('');
  const [monthlyRent, setMonthlyRent] = useState('12000');
  const [securityDeposit, setSecurityDeposit] = useState('12000');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [terms, setTerms] = useState(
    'Rent is payable by the 5th of each month. Both parties agree to 30 days written notice before vacating.',
  );
  const [ownerResp, setOwnerResp] = useState('Maintain structural safety, water supply, and agreed utilities.');
  const [tenantResp, setTenantResp] = useState('Pay monthly rent on time and keep the premises clean and lawful.');

  // OTP Signing state
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  const loadAgreements = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/client/agreements/my');
      setAgreements(res.data?.data ?? res.data ?? []);
      if (isOwner && user?.id) {
        const pRes = await apiClient.get(`/client/properties/owner/${user.id}`);
        const props = (pRes.data?.data ?? pRes.data ?? []).map((p: { id: string; title: string; baseRent?: number }) => ({
          id: p.id,
          title: p.title,
          baseRent: Number(p.baseRent ?? 10000),
        }));
        setOwnerProperties(props);
        if (props.length > 0 && !propertyId) {
          setPropertyId(props[0].id);
          setMonthlyRent(String(props[0].baseRent));
        }
      }
    } catch {
      toast.error('Failed to load rental agreements.');
    } finally {
      setLoading(false);
    }
  }, [isOwner, user?.id, propertyId]);

  useEffect(() => {
    loadAgreements();
  }, [loadAgreements]);

  useEffect(() => {
    return () => {
      if (qrBlobUrl) URL.revokeObjectURL(qrBlobUrl);
    };
  }, [qrBlobUrl]);

  const openDetails = async (id: string) => {
    try {
      setBusy(true);
      setOtpRequested(false);
      setOtpCode('');
      if (qrBlobUrl) {
        URL.revokeObjectURL(qrBlobUrl);
        setQrBlobUrl(null);
      }
      const res = await apiClient.get(`/client/agreements/${id}`);
      const detail: DigitalAgreement = res.data?.data ?? res.data;
      setSelected(detail);

      try {
        const qrRes = await apiClient.get(`/client/agreements/${id}/qr`, { responseType: 'blob' });
        setQrBlobUrl(URL.createObjectURL(qrRes.data));
      } catch {
        // Non-fatal if QR image fails to preview
      }
    } catch {
      toast.error('Could not load agreement details.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId || !tenantEmail.trim()) {
      toast.error('Select a property and enter the tenant email address.');
      return;
    }
    try {
      setBusy(true);
      const res = await apiClient.post('/client/agreements', {
        propertyId,
        tenantEmail: tenantEmail.trim(),
        monthlyRent: Number(monthlyRent),
        securityDeposit: Number(securityDeposit),
        startDate,
        endDate,
        termsAndConditions: terms.trim(),
        ownerResponsibilities: ownerResp.trim() || undefined,
        tenantResponsibilities: tenantResp.trim() || undefined,
        sendForSignatureImmediately: true,
      });
      const created: DigitalAgreement = res.data?.data ?? res.data;
      toast.success(`Agreement ${created.agreementNumber} created.`);
      setShowCreate(false);
      setTenantEmail('');
      await loadAgreements();
      await openDetails(created.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create agreement.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (agr: DigitalAgreement) => {
    try {
      setBusy(true);
      const res = await apiClient.get(`/client/agreements/${agr.id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${agr.agreementNumber}-v${agr.versionNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to download agreement PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!selected) return;
    try {
      setBusy(true);
      const res = await apiClient.post(`/client/agreements/${selected.id}/otp/request`);
      const data = res.data?.data ?? res.data;
      setOtpRequested(true);
      toast.success(data?.deliveryDetail || 'Signing OTP sent to your email.');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not issue signing OTP.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !otpCode.trim()) return;
    try {
      setBusy(true);
      const res = await apiClient.post(`/client/agreements/${selected.id}/otp/verify`, {
        otpCode: otpCode.trim(),
        expectedVersionNumber: selected.versionNumber,
        expectedDocumentHash: selected.documentHash,
      });
      const updated: DigitalAgreement = res.data?.data ?? res.data;
      setSelected(updated);
      setOtpRequested(false);
      setOtpCode('');
      toast.success(`Signature confirmed! Status: ${updated.status}`);
      await loadAgreements();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'OTP verification failed.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (agr: DigitalAgreement) => {
    try {
      setBusy(true);
      await apiClient.post(`/client/agreements/${agr.id}/cancel`, {
        status: 'Cancelled',
        reason: 'Cancelled by property owner.',
      });
      toast.success('Agreement cancelled and QR verification revoked.');
      await loadAgreements();
      await openDetails(agr.id);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Could not cancel agreement.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  const canCurrentUserSign =
    selected &&
    selected.status !== 'Cancelled' &&
    selected.status !== 'Expired' &&
    ((selected.ownerId === user?.id && !selected.isSignedByOwner) ||
      (selected.tenantId === user?.id && !selected.isSignedByTenant));

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <FileText className="h-6 w-6 text-teal-600" />
            Digital Rental Agreements
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Versioned rental agreements with PDF export, QR authenticity verification, and Email OTP signature confirmation.
          </p>
        </div>
        {isOwner && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" /> {showCreate ? 'Close Form' : 'Create Agreement'}
          </Button>
        )}
      </div>

      {showCreate && isOwner && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-bold text-slate-800">Create New Digital Rental Agreement</h2>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Property</label>
                  <select
                    value={propertyId}
                    onChange={(e) => setPropertyId(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800"
                  >
                    <option value="">Select a property</option>
                    {ownerProperties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  label="Tenant Registered Email"
                  type="email"
                  placeholder="tenant@example.com"
                  value={tenantEmail}
                  onChange={(e) => setTenantEmail(e.target.value)}
                  required
                />
                <Input
                  label="Monthly Rent (BDT)"
                  type="number"
                  min={1}
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                  required
                />
                <Input
                  label="Security Deposit (BDT)"
                  type="number"
                  min={0}
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(e.target.value)}
                  required
                />
                <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                <Input label="End Date" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Terms &amp; Conditions</label>
                <textarea
                  rows={3}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Owner Responsibilities</label>
                  <textarea
                    rows={2}
                    value={ownerResp}
                    onChange={(e) => setOwnerResp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Tenant Responsibilities</label>
                  <textarea
                    rows={2}
                    value={tenantResp}
                    onChange={(e) => setTenantResp(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {busy ? 'Creating...' : 'Create & Send for Signature'}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Agreement List */}
        <div className="lg:col-span-5 space-y-3">
          {agreements.length === 0 ? (
            <Card>
              <CardBody className="py-12 text-center text-sm text-slate-500">
                No digital rental agreements found yet.
              </CardBody>
            </Card>
          ) : (
            agreements.map((agr) => (
              <div
                key={agr.id}
                onClick={() => openDetails(agr.id)}
                className={`cursor-pointer rounded-2xl border p-4 bg-white transition-all ${
                  selected?.id === agr.id
                    ? 'border-teal-600 ring-2 ring-teal-500/20 shadow-sm'
                    : 'border-slate-200 hover:border-teal-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-teal-700">{agr.agreementNumber}</span>
                  {statusBadge(agr.status)}
                </div>
                <h3 className="font-bold text-slate-800 mt-1">{agr.propertyTitle}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  BDT {agr.monthlyRent.toLocaleString()}/mo · v{agr.versionNumber} · {new Date(agr.startDate).toLocaleDateString()} –{' '}
                  {new Date(agr.endDate).toLocaleDateString()}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Selected Agreement Details */}
        <div className="lg:col-span-7">
          {!selected ? (
            <Card>
              <CardBody className="py-16 text-center text-sm text-slate-500">
                Select an agreement to inspect terms, download PDF, view QR verification, or sign via Email OTP.
              </CardBody>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-slate-800">{selected.agreementNumber}</h2>
                    {statusBadge(selected.status)}
                    <Badge variant="neutral">v{selected.versionNumber}</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selected.propertyTitle} ({selected.propertyArea}, {selected.propertyCity})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => handleDownloadPdf(selected)}>
                    <Download className="h-3.5 w-3.5" /> PDF
                  </Button>
                  <Link
                    to={`/agreements/verify/${encodeURIComponent(selected.qrVerificationCode)}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Public Verify
                  </Link>
                  {selected.ownerId === user?.id && selected.status !== 'Cancelled' && (
                    <Button variant="danger" size="sm" disabled={busy} onClick={() => handleCancel(selected)}>
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardBody className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                  <div>
                    <p className="font-bold text-slate-700">Owner: {selected.ownerName}</p>
                    <p className="text-slate-500">{selected.ownerEmail}</p>
                    <p className={`mt-1 font-semibold ${selected.isSignedByOwner ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {selected.isSignedByOwner
                        ? `Signed ${selected.ownerSignedAt ? new Date(selected.ownerSignedAt).toLocaleString() : ''}`
                        : 'Pending Owner OTP Signature'}
                    </p>
                  </div>
                  <div>
                    <p className="font-bold text-slate-700">Tenant: {selected.tenantName}</p>
                    <p className="text-slate-500">{selected.tenantEmail}</p>
                    <p className={`mt-1 font-semibold ${selected.isSignedByTenant ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {selected.isSignedByTenant
                        ? `Signed ${selected.tenantSignedAt ? new Date(selected.tenantSignedAt).toLocaleString() : ''}`
                        : 'Pending Tenant OTP Signature'}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <span className="text-slate-400 block">Monthly Rent</span>
                    <strong className="text-slate-800">৳{selected.monthlyRent.toLocaleString()}</strong>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <span className="text-slate-400 block">Deposit</span>
                    <strong className="text-slate-800">৳{selected.securityDeposit.toLocaleString()}</strong>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <span className="text-slate-400 block">Start</span>
                    <strong className="text-slate-800">{new Date(selected.startDate).toLocaleDateString()}</strong>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-2.5">
                    <span className="text-slate-400 block">End</span>
                    <strong className="text-slate-800">{new Date(selected.endDate).toLocaleDateString()}</strong>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <p className="font-bold text-slate-700">Terms &amp; Conditions</p>
                  <p className="text-slate-600 whitespace-pre-line">{selected.termsAndConditions}</p>
                  {selected.ownerResponsibilities && (
                    <p className="text-slate-600">
                      <strong>Owner Responsibilities:</strong> {selected.ownerResponsibilities}
                    </p>
                  )}
                  {selected.tenantResponsibilities && (
                    <p className="text-slate-600">
                      <strong>Tenant Responsibilities:</strong> {selected.tenantResponsibilities}
                    </p>
                  )}
                </div>

                {/* Email OTP Signing Panel */}
                {canCurrentUserSign && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-4 space-y-3">
                    <div className="flex items-center gap-2 text-teal-900 font-bold text-xs">
                      <KeyRound className="h-4 w-4" /> Confirm Signature via Email OTP (v{selected.versionNumber})
                    </div>
                    <p className="text-[11px] text-slate-600">{selected.legalDisclaimer}</p>
                    {!otpRequested ? (
                      <Button size="sm" disabled={busy} onClick={handleRequestOtp}>
                        Send Signing OTP to My Email
                      </Button>
                    ) : (
                      <form onSubmit={handleVerifyOtp} className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value)}
                          placeholder="Enter 6-digit OTP"
                          required
                          className="w-40 rounded-xl border border-teal-300 bg-white px-3 py-2 text-sm font-mono tracking-widest"
                        />
                        <Button type="submit" size="sm" disabled={busy}>
                          <CheckCircle2 className="h-4 w-4" /> Verify &amp; Sign
                        </Button>
                      </form>
                    )}
                  </div>
                )}

                {/* QR & Hash */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-xl border border-slate-200 p-3.5 text-xs">
                  {qrBlobUrl ? (
                    <img src={qrBlobUrl} alt="Agreement Verification QR" className="h-24 w-24 rounded-lg border border-slate-200" />
                  ) : (
                    <div className="h-24 w-24 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                      <QrCode className="h-8 w-8" />
                    </div>
                  )}
                  <div className="space-y-1 min-w-0 flex-1">
                    <p className="font-bold text-slate-800 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-teal-600" /> Document Integrity &amp; QR Verification
                    </p>
                    <p className="text-slate-500 break-all font-mono text-[11px]">SHA-256: {selected.documentHash}</p>
                    <p className="text-slate-500 text-[11px]">
                      QR scan verifies authenticity, status, and hash only — never exposes private phone, email, or NID.
                    </p>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AgreementsPage;
