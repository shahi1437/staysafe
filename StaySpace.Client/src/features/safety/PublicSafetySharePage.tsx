import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, Clock, MapPin, AlertTriangle, Loader2, ArrowLeft } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { Badge } from '../../components/ui/Badge';

interface PublicSafetyShare {
  visitTitle: string;
  status: string;
  propertyTitle?: string;
  propertyArea?: string;
  expectedCheckInAt: string;
  lastStatusUpdateAt: string;
  locationShared: boolean;
  latitude?: number;
  longitude?: number;
  disclaimer: string;
}

export const PublicSafetySharePage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<PublicSafetyShare | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!token) {
      setError('Invalid share link.');
      setRateLimited(false);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    setRateLimited(false);
    apiClient
      .get(`/client/safety/share/${encodeURIComponent(token)}`)
      .then((res) => {
        if (!active) return;
        setData(res.data?.data ?? res.data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 429) {
          setRateLimited(true);
          setError('Too many requests in a short time. Please wait a moment and try again.');
        } else {
          setRateLimited(false);
          setError('This safety share link is invalid, expired, or has been revoked.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, retryTick]);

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
          <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-800">
            {rateLimited ? 'Temporarily Rate Limited' : 'Safety Link Unavailable'}
          </h1>
          <p className="text-sm text-slate-500">{error}</p>
          {rateLimited && (
            <div>
              <button
                type="button"
                onClick={() => setRetryTick((t) => t + 1)}
                className="inline-flex items-center justify-center rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                Retry Now
              </button>
            </div>
          )}
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Return to StaySpace
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] bg-slate-50 px-4 py-12 flex items-center justify-center">
      <div className="max-w-lg w-full rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-6 w-6 text-teal-400" />
            <div>
              <p className="text-[11px] uppercase tracking-widest text-teal-300 font-bold">StaySpace Safety Check-In</p>
              <h1 className="text-lg font-bold">{data.visitTitle}</h1>
            </div>
          </div>
          <Badge
            variant={
              data.status === 'Safe' || data.status === 'Resolved'
                ? 'success'
                : data.status === 'SosTriggered'
                ? 'danger'
                : data.status === 'Overdue'
                ? 'warning'
                : 'info'
            }
          >
            {data.status}
          </Badge>
        </div>

        <div className="p-6 space-y-4 text-sm">
          {data.propertyTitle && (
            <div className="rounded-xl bg-slate-50 border border-slate-100 p-3.5">
              <p className="text-xs text-slate-400">Associated Property</p>
              <p className="font-bold text-slate-800">{data.propertyTitle}</p>
              {data.propertyArea && <p className="text-xs text-slate-500">{data.propertyArea}</p>}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Expected Check-In
              </p>
              <p className="font-semibold text-slate-800 mt-1">{new Date(data.expectedCheckInAt).toLocaleString()}</p>
            </div>
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="text-slate-400">Last Status Update</p>
              <p className="font-semibold text-slate-800 mt-1">{new Date(data.lastStatusUpdateAt).toLocaleString()}</p>
            </div>
          </div>

          {data.locationShared && data.latitude != null && data.longitude != null && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-teal-900">
                <MapPin className="h-4 w-4 text-teal-600 shrink-0" />
                <span>Consented check-in coordinates shared</span>
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${data.latitude}&mlon=${data.longitude}#map=16/${data.latitude}/${data.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-teal-700 hover:underline shrink-0"
              >
                Open Map
              </a>
            </div>
          )}

          <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100">{data.disclaimer}</p>
        </div>
      </div>
    </div>
  );
};
