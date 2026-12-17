import React, { useState } from 'react';
import { useTr } from '../../lib/tr';
import {
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Lock,
  Wallet,
  ExternalLink,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';
import type { PaymentMethod } from '../../types/property.types';

export interface PaymentVerificationResult {
  succeeded: boolean;
  status: string;
  orderId: string;
  gatewayTransactionId?: string;
  receiptNumber?: string;
  amount: number;
  currency: string;
  message?: string;
}

interface PaymentSessionInfo {
  sessionId: string;
  orderId: string;
  sessionToken: string;
  purpose: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  merchantName: string;
  itemDescription: string;
  expiresAt: string;
  gatewayUrl?: string | null;
  isExternalRedirect?: boolean;
}

type CheckoutChannel = 'SSLCommerz' | 'DigitalPayment' | 'Card';

interface PaymentGatewayModalProps {
  isOpen: boolean;
  onClose: () => void;
  purpose: 'RentInvoice' | 'BookingDeposit' | 'AdBoost';
  referenceId: string;
  title: string;
  amount: number;
  onVerifiedSuccess: (result: PaymentVerificationResult) => void;
}

const GATEWAY_THEMES: Record<'DigitalPayment' | 'Card', { label: string; bg: string; badge: string; hint: string }> = {
  DigitalPayment: {
    label: 'Digital Payment',
    bg: 'bg-teal-700',
    badge: 'StaySpace Digital Wallet Checkout',
    hint: 'Enter your 11+ digit digital wallet / account number and 4–6 digit OTP / PIN',
  },
  Card: {
    label: 'Online Card Payment',
    bg: 'bg-slate-900',
    badge: 'Encrypted Card / NetBanking',
    hint: 'Enter your card / bank account number (11+ digits) and verification OTP',
  },
};

// For presentations only. The server also needs Payments:AllowDemo, otherwise it refuses these payments.
const DEMO_PAYMENTS = import.meta.env.DEV || import.meta.env.VITE_ALLOW_DEMO_PAYMENTS === 'true';

export const PaymentGatewayModal: React.FC<PaymentGatewayModalProps> = ({
  isOpen,
  onClose,
  purpose,
  referenceId,
  title,
  amount,
  onVerifiedSuccess,
}) => {
  const tr = useTr();
  const [selectedMethod, setSelectedMethod] = useState<CheckoutChannel>('SSLCommerz');
  const [stage, setStage] = useState<'select' | 'gateway' | 'receipt'>('select');
  const [session, setSession] = useState<PaymentSessionInfo | null>(null);
  const [walletOrCard, setWalletOrCard] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [receipt, setReceipt] = useState<PaymentVerificationResult | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setStage('select');
      setSession(null);
      setReceipt(null);
      setWalletOrCard('');
      setOtpCode('');
    }
  }, [isOpen, referenceId]);

  const handleInitiate = async () => {
    try {
      setLoading(true);
      const frontendBaseUrl = typeof window !== 'undefined' ? window.location.origin : undefined;
      const returnPath =
        typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/';

      const res = await apiClient.post('/client/payments/initiate', {
        purpose,
        referenceId,
        method: selectedMethod,
        frontendBaseUrl,
        returnPath,
      });
      const data: PaymentSessionInfo = res.data?.data ?? res.data;
      if (data.isExternalRedirect && data.gatewayUrl) {
        toast.success(tr("Redirecting to SSLCommerz Sandbox checkout..."));
        window.location.assign(data.gatewayUrl);
        return;
      }
      setSession(data);
      setStage('gateway');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.errors?.[0] || tr("Could not start checkout session."));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOutcome = async (outcome: 'SUCCESS' | 'FAILED' | 'CANCELLED') => {
    if (!session) return;
    try {
      setLoading(true);
      const res = await apiClient.post('/client/payments/gateway-confirm', {
        sessionId: session.sessionId,
        outcome,
        walletOrCardNumber: walletOrCard,
        otpCode,
        failureReason: outcome === 'FAILED' ? 'Simulated insufficient balance at gateway.' : undefined,
      });
      const result: PaymentVerificationResult = res.data?.data ?? res.data;
      setReceipt(result);
      setStage('receipt');
      toast.success(result.message || tr("Verified transaction completed!"));
      onVerifiedSuccess(result);
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.response?.data?.errors?.[0] || `Payment ${outcome.toLowerCase()}.`;
      toast.error(msg);
      if (outcome !== 'SUCCESS') {
        onClose();
      }
    } finally {
      setLoading(false);
    }
  };

  const theme = selectedMethod === 'Card' ? GATEWAY_THEMES.Card : GATEWAY_THEMES.DigitalPayment;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={tr("StaySpace Digital Checkout")} size="md">
      {stage === 'select' && (
        <div className="p-6 space-y-5">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
            <p className="text-xs text-slate-400 uppercase font-semibold tracking-wider">{tr("Payment Summary")}</p>
            <p className="font-bold text-slate-800 mt-1">{title}</p>
            <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between">
              <span className="text-sm text-slate-600">{tr("Exact Payable")}</span>
              <span className="text-2xl font-black text-teal-700">৳{amount.toLocaleString()}</span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-2.5">
              {tr("Choose Payment Channel")}
            </label>

            <button
              type="button"
              onClick={() => setSelectedMethod('SSLCommerz')}
              className={`w-full mb-3 p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                selectedMethod === 'SSLCommerz'
                  ? 'border-emerald-600 bg-emerald-50/80 ring-1 ring-emerald-600 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 bg-white'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="h-9 w-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <ExternalLink className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-slate-900">{tr("SSLCommerz Sandbox")}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                      {tr("Live Redirect")}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {tr("bKash, Nagad, Rocket, Visa & Mastercard hosted checkout")}
                  </p>
                </div>
              </div>
              <ShieldCheck
                className={`h-4 w-4 shrink-0 ${
                  selectedMethod === 'SSLCommerz' ? 'text-emerald-700' : 'text-slate-300'
                }`}
              />
            </button>

            {DEMO_PAYMENTS && (
            <div className="grid grid-cols-2 gap-3">
              {(['DigitalPayment', 'Card'] as const).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setSelectedMethod(method)}
                  className={`py-3 px-3 rounded-xl text-xs font-bold border transition-all flex flex-col items-center gap-1.5 ${
                    selectedMethod === method
                      ? 'border-teal-600 bg-teal-50 text-teal-800 ring-1 ring-teal-600 shadow-xs'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {method === 'Card' ? <CreditCard className="h-4 w-4" /> : <Wallet className="h-4 w-4" />}
                  <span>{method === 'Card' ? tr("Demo Card") : tr("Demo Wallet")}</span>
                </button>
              ))}
            </div>
            )}
          </div>

          <div className="rounded-xl bg-indigo-50/70 border border-indigo-100 px-3.5 py-2.5 text-[11px] text-indigo-800 flex items-start gap-2">
            <Lock className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
            <span>
              {selectedMethod === 'SSLCommerz'
                ? tr("Redirects to SSLCommerz v4 Sandbox checkout. Payment is verified server-side via SSLCommerz validationserverAPI before settling your ledger.")
                : tr("Demo channel for presentations: no real money moves, but the bill is marked as paid.")}
            </span>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={loading}>
              {tr("Cancel")}
            </Button>
            <Button variant="primary" className="flex-1" loading={loading} onClick={handleInitiate}>
              {selectedMethod === 'SSLCommerz' ? tr("Pay via SSLCommerz") : tr("Proceed to Gateway")}
            </Button>
          </div>
        </div>
      )}

      {stage === 'gateway' && session && (
        <div className="overflow-hidden rounded-b-2xl">
          {/* Simulated Gateway Branded Header */}
          <div className={`${theme.bg} text-white px-6 py-5`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-widest opacity-80">{theme.badge}</p>
                <h3 className="text-lg font-black">{theme.label}</h3>
              </div>
              <div className="text-right">
                <p className="text-[11px] opacity-80">{tr("Total")}</p>
                <p className="text-xl font-black">৳{session.amount.toLocaleString()}</p>
              </div>
            </div>
            <div className="mt-3 pt-3 border-t border-white/20 flex items-center justify-between text-[11px] opacity-90">
              <span>{tr("Merchant:")}{' '} {session.merchantName}</span>
              <span className="font-mono">{tr("Order:")}{' '} {session.orderId}</span>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
              {tr("Demo payment: no real money moves. Any number and PIN will work.")}
            </p>
            <p className="text-xs text-slate-500">{session.itemDescription}</p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {selectedMethod === 'Card' ? tr("Card / Bank Account Number") : tr("Digital Wallet / Account Number")}
              </label>
              <input
                type="text"
                value={walletOrCard}
                onChange={(e) => setWalletOrCard(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {tr("Verification OTP / PIN")}
              </label>
              <input
                type="password"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <p className="text-[11px] text-slate-400 mt-1">{theme.hint}</p>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                className="w-full"
                size="lg"
                loading={loading}
                onClick={() => handleConfirmOutcome('SUCCESS')}
              >
                <ShieldCheck className="h-4 w-4" /> Authorize & Pay ৳{session.amount.toLocaleString()}
              </Button>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleConfirmOutcome('FAILED')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 py-2 text-[11px] font-semibold text-amber-800 transition-colors"
                >
                  <AlertTriangle className="h-3.5 w-3.5" /> {' '}{tr("Simulate Fail")}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleConfirmOutcome('CANCELLED')}
                  className="flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 py-2 text-[11px] font-semibold text-rose-700 transition-colors"
                >
                  <XCircle className="h-3.5 w-3.5" /> {' '}{tr("Cancel Payment")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {stage === 'receipt' && receipt && (
        <div className="p-6 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-800">{tr("Demo Payment Recorded")}</h3>
            <p className="text-xs font-semibold text-amber-700 mt-1">{tr("No real money was charged.")}</p>
            <p className="text-xs text-slate-500 mt-1">{receipt.message}</p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-4 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-400">{tr("Receipt No")}</span>
              <span className="font-mono font-bold text-slate-800">{receipt.receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{tr("Gateway TrxID")}</span>
              <span className="font-mono font-semibold text-teal-700">{receipt.gatewayTransactionId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">{tr("Order ID")}</span>
              <span className="font-mono text-slate-600">{receipt.orderId}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200">
              <span className="font-semibold text-slate-700">{tr("Verified Amount")}</span>
              <span className="font-extrabold text-emerald-700">৳{receipt.amount.toLocaleString()} {' '}{tr("BDT")}</span>
            </div>
          </div>
          <Button className="w-full" onClick={onClose}>
            {tr("Done")}
          </Button>
        </div>
      )}
    </Modal>
  );
};
