import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, Loader2, ArrowLeft, FileCheck2 } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { Badge } from '../../components/ui/Badge';

interface PublicAgreementVerification {
  isAuthentic: boolean;
  agreementNumber: string;
  status: string;
  versionNumber: number;
  documentHash: string;
  isRevoked: boolean;
  revokedAt?: string;
  issuedAt: string;
  startDate: string;
  endDate: string;
  isFullySigned: boolean;
  signedAt?: string;
  propertyTitle?: string;
  propertyArea?: string;
}

export const PublicAgreementVerifyPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const [data, setData] = useState<PublicAgreementVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!code) {
      setError('Invalid agreement verification code.');
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    setRateLimited(false);

    apiClient
      .get(`/client/agreements/verify/${encodeURIComponent(code)}`)
      .then((res) => {
        if (active) setData(res.data?.data ?? res.data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 429) {
          setRateLimited(true);
          setError('Too many verification requests. Please wait a moment and try again.');
        } else {
          setError('No authentic StaySpace agreement matches this QR verification code.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [code, retryTick]);

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full rounded-2xl bg-white border border-slate-200 p-8 text-center shadow-sm space-y-4">
          <ShieldAlert className="h-10 w-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-800">
            {rateLimited ? 'Temporarily Rate Limited' : 'Verification Failed'}
          </h1>
          <p className="text-sm text-slate-500">{error}</p>
          {rateLimited && (
            <button
              type="button"
              onClick={() => setRetryTick((t) => t + 1)}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
            >
              Retry Now
            </button>
          )}
          <div>
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" /> Return to StaySpace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-10">
      <div className="max-w-lg w-full rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className={`px-6 py-5 text-white flex items-center gap-3 ${data.isAuthentic ? 'bg-teal-700' : 'bg-rose-700'}`}>
          {data.isAuthentic ? <ShieldCheck className="h-7 w-7 shrink-0" /> : <ShieldAlert className="h-7 w-7 shrink-0" />}
          <div>
            <h1 className="text-lg font-bold">
              {data.isAuthentic ? 'Authentic StaySpace Agreement' : 'Revoked / Cancelled Agreement'}
            </h1>
            <p className="text-xs opacity-90">Agreement No: {data.agreementNumber} · Version v{data.versionNumber}</p>
          </div>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={data.isRevoked ? 'danger' : data.isFullySigned ? 'success' : 'warning'}>{data.status}</Badge>
            {data.isFullySigned && <Badge variant="success">Fully Signed</Badge>}
            {data.isRevoked && <Badge variant="danger">Revoked</Badge>}
          </div>

          {data.propertyTitle && (
            <div>
              <p className="text-xs text-slate-400">Property</p>
              <p className="font-bold text-slate-800">{data.propertyTitle}</p>
              {data.propertyArea && <p className="text-xs text-slate-500">{data.propertyArea}</p>}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-slate-400 block">Issued Date</span>
              <strong className="text-slate-800">{new Date(data.issuedAt).toLocaleDateString()}</strong>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <span className="text-slate-400 block">Lease Term</span>
              <strong className="text-slate-800">
                {new Date(data.startDate).toLocaleDateString()} – {new Date(data.endDate).toLocaleDateString()}
              </strong>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
            <p className="font-semibold text-slate-700 flex items-center gap-1.5">
              <FileCheck2 className="h-4 w-4 text-teal-600" /> Document SHA-256 Hash
            </p>
            <p className="font-mono text-[11px] text-slate-600 break-all">{data.documentHash}</p>
          </div>

          <p className="text-[11px] text-slate-500">
            Privacy notice: Public QR verification confirms document authenticity, status, and hash only. Personal phone numbers,
            emails, NIDs, and private addresses are never exposed.
          </p>
        </div>
      </div>
    </div>
  );
};

export default PublicAgreementVerifyPage;
