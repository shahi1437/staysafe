import React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, ShieldAlert, Search, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';

interface VerificationPayload {
  found: boolean;
  isAuthentic: boolean;
  agreementNumber: string;
  verificationCode: string;
  propertyName: string;
  propertyAddress: string;
  ownerName: string;
  tenantName: string;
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
  documentHash?: string;
  tenantSignedIp?: string;
  ownerSignedIp?: string;
}

export const VerifyAgreementPage: React.FC = () => {
  const { code } = useParams<{ code?: string }>();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = React.useState(code || '');
  const [loading, setLoading] = React.useState(Boolean(code));
  const [result, setResult] = React.useState<VerificationPayload | null>(null);

  React.useEffect(() => {
    if (!code) {
      setResult(null);
      setLoading(false);
      return;
    }
    setInputCode(code);
    let mounted = true;
    setLoading(true);
    apiClient
      .get(`/client/billing/agreements/verify/${encodeURIComponent(code)}`)
      .then((res) => {
        if (!mounted) return;
        setResult(res.data?.data ?? res.data);
      })
      .catch(() => {
        if (!mounted) return;
        setResult({ found: false, isAuthentic: false } as VerificationPayload);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [code]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.trim();
    if (!cleaned) return;
    navigate(`/verify-agreement/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-[75vh] bg-slate-50 px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-xl space-y-5">
        <div className="text-center space-y-1.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-black text-slate-800">StaySpace Agreement QR Verifier</h1>
          <p className="text-xs text-slate-500">
            Verify the authenticity and cryptographic SHA-256 integrity of any printed StaySpace tenancy agreement.
          </p>
        </div>

        <form onSubmit={handleLookup} className="flex gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
          <input
            type="text"
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="Enter Verification Code (e.g. SS-XXXXXXXXXX) or Agreement No..."
            className="flex-1 px-3 py-2 text-sm outline-none bg-transparent"
          />
          <Button type="submit" size="sm">
            <Search className="h-4 w-4" /> Verify
          </Button>
        </form>

        {loading ? (
          <Card>
            <CardBody className="py-12 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-teal-600 mx-auto mb-2" />
              <p className="text-xs text-slate-500">Verifying agreement signature &amp; hash...</p>
            </CardBody>
          </Card>
        ) : result ? (
          <Card>
            <CardBody className="space-y-4">
              {!result.found ? (
                <div className="text-center py-8 space-y-2">
                  <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
                  <h2 className="text-lg font-bold text-slate-800">Agreement Not Found</h2>
                  <p className="text-xs text-slate-500">
                    No active StaySpace agreement matched code <span className="font-mono">{code}</span>.
                  </p>
                </div>
              ) : (
                <>
                  <div
                    className={`rounded-xl p-4 flex items-start gap-3 ${
                      result.isAuthentic ? 'bg-emerald-50 border border-emerald-200' : 'bg-rose-50 border border-rose-200'
                    }`}
                  >
                    {result.isAuthentic ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                    ) : (
                      <ShieldAlert className="h-6 w-6 text-rose-600 shrink-0" />
                    )}
                    <div>
                      <h2 className="font-bold text-sm text-slate-900">
                        {result.isAuthentic
                          ? 'Authentic StaySpace Digital Agreement'
                          : 'Warning: Document Hash Mismatch Detected'}
                      </h2>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {result.isSigned
                          ? `Executed by Owner & Tenant on ${result.signedAt ? new Date(result.signedAt).toLocaleString() : 'record'}`
                          : 'Pending full dual-party signature'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-xl p-4 border border-slate-100">
                    <div>
                      <span className="text-slate-400">Agreement No</span>
                      <p className="font-mono font-bold text-slate-800">{result.agreementNumber}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Verification Code</span>
                      <p className="font-mono font-bold text-teal-700">{result.verificationCode}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Lessor (Owner)</span>
                      <p className="font-semibold text-slate-800">{result.ownerName}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Lessee (Tenant)</span>
                      <p className="font-semibold text-slate-800">{result.tenantName}</p>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400">Property</span>
                      <p className="font-semibold text-slate-800">
                        {result.propertyName} ({result.propertyAddress}) • Room {result.roomNumber}, {result.seatLabel}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Monthly Rent</span>
                      <p className="font-bold text-slate-800">৳{result.monthlyRent.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Security Deposit</span>
                      <p className="font-bold text-slate-800">৳{result.securityDeposit.toLocaleString()}</p>
                    </div>
                  </div>

                  {result.documentHash && (
                    <div className="text-[11px] font-mono text-slate-500 bg-slate-50 rounded-xl p-3 border border-slate-100 break-all">
                      SHA-256 Digest: {result.documentHash}
                      {result.tenantSignedIp && <div className="mt-1">Tenant Audit IP: {result.tenantSignedIp}</div>}
                    </div>
                  )}
                </>
              )}
            </CardBody>
          </Card>
        ) : null}

        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Return to StaySpace
          </Link>
        </div>
      </div>
    </div>
  );
};
