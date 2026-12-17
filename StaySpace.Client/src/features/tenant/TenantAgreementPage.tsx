import React from 'react';
import { useTr } from '../../lib/tr';
import { FileText, Download, CheckCircle2, Loader2, AlertCircle, PenLine, Clock, QrCode, ShieldCheck, MailCheck, ExternalLink } from 'lucide-react';
import QRCode from 'qrcode';
import { Card, CardBody } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { saveElementAsPdf } from '../../lib/elementToPdf';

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
  verificationCode?: string;
  documentHash?: string;
  ownerSignedIp?: string;
  tenantSignedIp?: string;
  ownerSignedAt?: string;
  tenantSignedAt?: string;
}

export const TenantAgreementPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [agreement, setAgreement] = React.useState<AgreementData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [signing, setSigning] = React.useState(false);
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('');
  const [otpPanelOpen, setOtpPanelOpen] = React.useState(false);
  const [signOtp, setSignOtp] = React.useState('');
  const [devOtpPreview, setDevOtpPreview] = React.useState<string | null>(null);
  const [requestingOtp, setRequestingOtp] = React.useState(false);
  const [savingPdf, setSavingPdf] = React.useState(false);
  const documentRef = React.useRef<HTMLDivElement | null>(null);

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
          verificationCode: d.verificationCode,
          documentHash: d.documentHash,
          ownerSignedIp: d.ownerSignedIp,
          tenantSignedIp: d.tenantSignedIp,
          ownerSignedAt: d.ownerSignedAt ? new Date(d.ownerSignedAt).toLocaleString() : undefined,
          tenantSignedAt: d.tenantSignedAt ? new Date(d.tenantSignedAt).toLocaleString() : undefined,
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

  React.useEffect(() => {
    const code = agreement?.verificationCode || agreement?.agreementNumber;
    if (!code || typeof window === 'undefined') return;
    const verifyUrl = `${window.location.origin}/verify-agreement/${encodeURIComponent(code)}`;
    QRCode.toDataURL(verifyUrl, { width: 150, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [agreement?.verificationCode, agreement?.agreementNumber]);

  const handleRequestSignOtp = async () => {
    if (!agreement) return;
    try {
      setRequestingOtp(true);
      const res = await apiClient.post(`/client/billing/agreements/${agreement.id}/request-sign-otp`);
      const data = res.data?.data;
      setDevOtpPreview(data?.devOtpPreview || null);
      setOtpPanelOpen(true);
      toast.success(data?.message || tr("6-digit verification OTP sent to your email!"));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not send signing OTP."));
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleSignAgreement = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!agreement) return;
    try {
      setSigning(true);
      await apiClient.post(`/client/billing/agreements/${agreement.id}/sign`, {
        otpCode: signOtp.trim(),
        requireOtp: true,
      });
      toast.success(tr("Agreement signed via Email OTP & logged with SHA-256 hash!"));
      setOtpPanelOpen(false);
      setSignOtp('');
      setDevOtpPreview(null);
      await loadAgreement();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("OTP verification failed or agreement could not be signed."));
    } finally {
      setSigning(false);
    }
  };

  const handleSavePdf = async () => {
    if (!documentRef.current || !agreement) return;
    try {
      setSavingPdf(true);
      await saveElementAsPdf(documentRef.current, `${agreement.agreementNumber}.pdf`);
    } catch {
      // Printing still lets the browser save a PDF.
      window.print();
    } finally {
      setSavingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
        <p className="text-slate-500 font-medium">{tr("Loading your legal tenancy agreement...")}</p>
      </div>
    );
  }

  if (!agreement) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
        <AlertCircle className="h-12 w-12 text-slate-300 mb-3" />
        <h3 className="text-lg font-bold text-slate-700">{tr("No Active Rental Agreement")}</h3>
        <p className="text-slate-500 max-w-sm mt-1 mb-6 text-sm">
          {tr("Once your booking application is approved and you check in, your digital tenancy agreement will appear here for review and signature.")}
        </p>
      </div>
    );
  }

  const termsList = agreement.termsAndConditions.split(/\d+\.\s*/).filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Rental Agreement")}</h1>
          <p className="text-slate-500 mt-1">{tr("Review terms and manage digital consent with your property owner.")}</p>
        </div>
        <button
          onClick={() => void handleSavePdf()}
          disabled={savingPdf}
          className="flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors"
        >
          <Download className="h-4 w-4" /> {savingPdf ? tr("PDF...") : tr("Download PDF")}
        </button>
      </div>

      {/* Agreement Status Banner */}
      {agreement.isSigned ? (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-6 py-4">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
          <div>
            <p className="font-semibold text-emerald-800">{tr("Agreement Active & Signed")}</p>
            <p className="text-sm text-emerald-600 mt-0.5">
              {tr("Digitally executed on")}{' '} {agreement.signedAt || tr("file")} {' '}{tr("by both Owner and Tenant.")}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <Clock className="h-6 w-6 text-amber-600 shrink-0" />
            <div>
              <p className="font-semibold text-amber-900">{tr("Pending Tenant Digital Consent")}</p>
              <p className="text-sm text-amber-700 mt-0.5">
                {tr("Please carefully review the rent, deposit, and terms below and sign to activate full execution.")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {!agreement.isSignedByTenant && (
              <Button
                variant="primary"
                size="md"
                loading={requestingOtp}
                onClick={handleRequestSignOtp}
                className="shrink-0"
              >
                <PenLine className="h-4 w-4" /> {' '}{tr("Send Email OTP & Sign")}
              </Button>
            )}
          </div>
        </div>
      )}

      {otpPanelOpen && !agreement.isSignedByTenant && (
        <Card className="border-indigo-200 bg-indigo-50/50">
          <CardBody>
            <form onSubmit={handleSignAgreement} className="space-y-3">
              <div className="flex items-center gap-2 text-indigo-900">
                <MailCheck className="h-5 w-5 text-indigo-600" />
                <h3 className="font-bold text-sm">{tr("Enter 6-Digit Email OTP to Legally Sign")}</h3>
              </div>
              <p className="text-xs text-slate-600">
                {tr("Your signature records timestamp, IP address, and SHA-256 document hash in the immutable StaySpace Audit Log.")}
              </p>
              {devOtpPreview && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                  {tr("Sandbox OTP Preview (Brevo key pending):")}{' '} <strong className="font-mono text-sm">{devOtpPreview}</strong>
                </div>
              )}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="flex-1">
                  <Input
                    type="text"
                    maxLength={6}
                    placeholder={tr("Enter 6-digit Email OTP")}
                    value={signOtp}
                    onChange={(e) => setSignOtp(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" loading={signing}>
                  <ShieldCheck className="h-4 w-4" /> {' '}{tr("Verify & Sign Now")}
                </Button>
                <Button type="button" variant="outline" onClick={() => setOtpPanelOpen(false)}>
                  {tr("Cancel")}
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}

      {/* Agreement Document */}
      <div ref={documentRef}>
      <Card>
        <div className="border-b border-slate-100 px-8 py-6 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50">
            <FileText className="h-6 w-6 text-teal-600" />
          </div>
          <div>
            <h2 className="font-bold text-slate-800 text-lg">{tr("RENTAL TENANCY AGREEMENT")}</h2>
            <p className="text-sm text-slate-500">{tr("Agreement No:")}{' '} {agreement.agreementNumber}</p>
          </div>
        </div>

        <CardBody className="space-y-6">
          {/* Parties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">{tr("Property Owner (Lessor)")}</p>
              <p className="font-semibold text-slate-800">{agreement.ownerName}</p>
            </div>
            <div className="rounded-xl bg-teal-50 border border-teal-100 p-5">
              <p className="text-xs font-semibold text-teal-500 uppercase tracking-wider mb-3">{tr("Tenant (Lessee)")}</p>
              <p className="font-semibold text-slate-800">{agreement.tenantName}</p>
            </div>
          </div>

          {/* Property Details */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">{tr("Property Details")}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {[
                { label: tr("Property"), value: agreement.propertyName },
                { label: tr("Address"), value: agreement.propertyAddress },
                { label: tr("Room"), value: `Room ${agreement.roomNumber}` },
                { label: tr("Seat/Bed"), value: agreement.seatLabel },
                { label: tr("Start Date"), value: agreement.startDate },
                { label: tr("End Date"), value: agreement.endDate },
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
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">{tr("Financial Terms")}</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-teal-100 bg-teal-50 p-5 text-center">
                <p className="text-xs text-teal-500">{tr("Monthly Rent")}</p>
                <p className="text-2xl font-extrabold text-teal-700 mt-1">৳{agreement.monthlyRent.toLocaleString()}</p>
                <p className="text-xs text-teal-500 mt-0.5">{tr("Due by 5th of every month")}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-5 text-center">
                <p className="text-xs text-slate-400">{tr("Security Deposit")}</p>
                <p className="text-2xl font-extrabold text-slate-700 mt-1">৳{agreement.securityDeposit.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-0.5">{tr("Refundable on move-out")}</p>
              </div>
            </div>
          </div>

          {/* Terms */}
          <div>
            <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">{tr("Terms & Conditions")}</h3>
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
                {agreement.isSignedByOwner ? tr("[Digitally Verified Signature]") : tr("[Awaiting Owner Signature]")}
              </div>
              <p className="text-xs text-slate-500">{tr("Owner Signature")}</p>
              <p className="text-sm font-medium text-slate-700 mt-0.5">{agreement.ownerName}</p>
            </div>
            <div className="text-center">
              <div className={`h-12 border-b-2 mb-2 flex items-center justify-center text-xs font-mono ${agreement.isSignedByTenant ? 'border-teal-400 text-teal-600' : 'border-amber-300 text-amber-600'}`}>
                {agreement.isSignedByTenant ? tr("[Digitally Signed by Tenant]") : tr("[Pending Tenant Consent]")}
              </div>
              <p className="text-xs text-slate-500">{tr("Tenant Signature")}</p>
              <p className="text-sm font-medium text-slate-700 mt-0.5">{agreement.tenantName}</p>
            </div>
          </div>

          {/* QR Verification Certificate & Cryptographic Hash */}
          {(agreement.verificationCode || agreement.documentHash) && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row items-center gap-4">
              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt={tr("Agreement QR Verification Code")}
                  className="h-28 w-28 rounded-xl border border-slate-200 bg-white p-1.5 shrink-0"
                />
              )}
              <div className="flex-1 space-y-1.5 text-xs min-w-0">
                <div className="flex items-center gap-2 font-bold text-slate-800">
                  <QrCode className="h-4 w-4 text-teal-700" />
                  <span>{tr("QR Tamper-Proof Verification Certificate")}</span>
                </div>
                <p className="text-slate-600">
                  {tr("Verification Code:")}{' '} <strong className="font-mono text-slate-900">{agreement.verificationCode}</strong>
                </p>
                {agreement.documentHash && (
                  <p className="text-slate-500 font-mono text-[11px] break-all">
                    {tr("SHA-256:")}{' '} {agreement.documentHash}
                  </p>
                )}
                {(agreement.tenantSignedIp || agreement.tenantSignedAt) && (
                  <p className="text-slate-500 text-[11px]">
                    {tr("Tenant Audit:")}{' '} {agreement.tenantSignedAt || ''} {agreement.tenantSignedIp ? `• IP ${agreement.tenantSignedIp}` : ''}
                  </p>
                )}
                <Link
                  to={`/verify-agreement/${encodeURIComponent(agreement.verificationCode || agreement.agreementNumber)}`}
                  className="inline-flex items-center gap-1 font-bold text-teal-700 hover:underline pt-1"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> {' '}{tr("Open Public QR Verification Page")}
                </Link>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
      </div>
    </div>
  );
};
