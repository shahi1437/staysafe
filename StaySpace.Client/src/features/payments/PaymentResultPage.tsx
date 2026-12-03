import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowLeft,
  ShieldCheck,
  Printer,
  Home,
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

const PURPOSE_LABELS: Record<string, string> = {
  RentInvoice: 'Monthly Rent Invoice',
  BookingDeposit: 'Booking Security Deposit',
  AdBoost: 'Advertisement Boost Plan',
  AdPublish: 'Advertisement Listing Package',
};

const PURPOSE_FALLBACK_ROUTES: Record<string, { path: string; label: string }> = {
  RentInvoice: { path: '/portal/tenant/invoices', label: 'Back to Rent Invoices' },
  BookingDeposit: { path: '/portal/tenant/bookings', label: 'Back to My Bookings' },
  AdBoost: { path: '/portal/owner/ads', label: 'Back to Ad Manager' },
  AdPublish: { path: '/portal/owner/ads', label: 'Back to Ad Manager' },
};

function sanitizeReturnPath(raw: string | null, purpose: string | null): { path: string; label: string } {
  const fallback = (purpose && PURPOSE_FALLBACK_ROUTES[purpose]) || {
    path: '/',
    label: 'Return to StaySpace',
  };

  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  return {
    path: trimmed,
    label: fallback.label,
  };
}

export const PaymentResultPage: React.FC = () => {
  const [searchParams] = useSearchParams();

  const status = searchParams.get('status') || 'Failed';
  const succeeded = searchParams.get('succeeded') === 'true' || status.toLowerCase() === 'succeeded';
  const isCancelled = status.toLowerCase() === 'cancelled';

  const orderId = searchParams.get('orderId') || '—';
  const tranId = searchParams.get('tranId') || '—';
  const receipt = searchParams.get('receipt');
  const purpose = searchParams.get('purpose');
  const currency = searchParams.get('currency') || 'BDT';
  const rawAmount = Number(searchParams.get('amount') || '0');
  const formattedAmount = Number.isFinite(rawAmount) ? rawAmount.toLocaleString() : '0';
  const message =
    searchParams.get('message') ||
    (succeeded
      ? 'Your SSLCommerz sandbox transaction has been verified and applied to your account.'
      : isCancelled
        ? 'You cancelled the payment before authorization.'
        : 'The payment could not be verified.');

  const destination = sanitizeReturnPath(searchParams.get('returnTo'), purpose);

  return (
    <div className="min-h-[75vh] bg-slate-50 px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-slate-200 shadow-lg overflow-hidden">
        <div
          className={`px-6 py-8 text-center ${
            succeeded
              ? 'bg-gradient-to-br from-emerald-700 to-teal-700 text-white'
              : isCancelled
                ? 'bg-gradient-to-br from-amber-600 to-orange-600 text-white'
                : 'bg-gradient-to-br from-rose-700 to-red-700 text-white'
          }`}
        >
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs">
            {succeeded ? (
              <CheckCircle2 className="h-8 w-8 text-white" />
            ) : isCancelled ? (
              <AlertTriangle className="h-8 w-8 text-white" />
            ) : (
              <XCircle className="h-8 w-8 text-white" />
            )}
          </div>
          <p className="text-xs font-bold uppercase tracking-widest opacity-85">
            SSLCommerz Sandbox Gateway
          </p>
          <h1 className="text-2xl font-black mt-1">
            {succeeded
              ? 'Payment Verified!'
              : isCancelled
                ? 'Payment Cancelled'
                : 'Payment Not Completed'}
          </h1>
          <p className="text-sm opacity-90 mt-1.5 max-w-md mx-auto">{message}</p>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Status</span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  succeeded
                    ? 'bg-emerald-100 text-emerald-800'
                    : isCancelled
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {status}
              </span>
            </div>

            {purpose && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Payment For</span>
                <span className="font-semibold text-slate-800">
                  {PURPOSE_LABELS[purpose] || purpose}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="text-slate-500">Order ID</span>
              <span className="font-mono font-semibold text-slate-800">{orderId}</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500">Gateway TrxID</span>
              <span className="font-mono text-slate-700 break-all text-right max-w-[60%]">{tranId}</span>
            </div>

            {receipt && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Receipt Number</span>
                <span className="font-mono font-bold text-emerald-700">{receipt}</span>
              </div>
            )}

            <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between">
              <span className="font-semibold text-slate-700">Amount</span>
              <span className="text-lg font-black text-slate-900">
                ৳{formattedAmount} {currency}
              </span>
            </div>
          </div>

          {succeeded && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-100 px-3.5 py-2.5 text-[11px] text-emerald-800 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>
                Verified server-side via SSLCommerz validationserverAPI and recorded in StaySpace ledger.
              </span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <Link to={destination.path} className="flex-1">
              <Button variant="primary" className="w-full">
                <ArrowLeft className="h-4 w-4" />
                {destination.label}
              </Button>
            </Link>

            {succeeded ? (
              <Button variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Receipt
              </Button>
            ) : (
              <Link to="/">
                <Button variant="outline" className="w-full">
                  <Home className="h-4 w-4" />
                  Home
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
