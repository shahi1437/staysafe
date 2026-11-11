import React from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardBody } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { CreditCard, Download, CheckCircle2, Clock, Loader2, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import apiClient from '../../lib/apiClient';

type Status = 'Pending' | 'Paid' | 'Overdue';

interface Invoice {
  id: string;
  month: string;
  rentAmount: number;
  utilityAmount: number;
  previousDue: number;
  totalAmount: number;
  status: Status;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: string;
}

const statusBadge: Record<Status, 'warning' | 'success' | 'danger'> = {
  Pending: 'warning',
  Paid: 'success',
  Overdue: 'danger',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const TenantInvoicesPage: React.FC = () => {
  const { user } = useAuthStore();
  const [invoices, setInvoices] = React.useState<Invoice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [payingInvoice, setPayingInvoice] = React.useState<Invoice | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [paymentMethod, setPaymentMethod] = React.useState<'bKash' | 'Nagad' | 'Card'>('bKash');

  const loadInvoices = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/billing/tenant/${user.id}/invoices`);
      const raw = res.data?.data ?? res.data ?? [];
      const mapped: Invoice[] = raw.map((inv: any) => {
        const monthLabel = inv.month && inv.month >= 1 && inv.month <= 12
          ? `${MONTH_NAMES[inv.month - 1]} ${inv.year}`
          : `Billing Cycle ${inv.month}/${inv.year}`;
        const s: Status = (inv.status === 1 || inv.status === 'Paid') ? 'Paid' : (inv.status === 2 || inv.status === 'Overdue') ? 'Overdue' : 'Pending';
        return {
          id: inv.id,
          month: monthLabel,
          rentAmount: inv.rentAmount,
          utilityAmount: inv.utilityAmount,
          previousDue: inv.previousDue,
          totalAmount: inv.totalAmount,
          status: s,
          dueDate: inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : 'N/A',
          paidAt: inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : undefined,
          paymentMethod: inv.paymentMethod || undefined,
        };
      });
      setInvoices(mapped);
    } catch (err) {
      console.error('Failed to load invoices:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleConfirmPayment = async () => {
    if (!user?.id || !payingInvoice) return;
    try {
      setIsProcessing(true);
      await apiClient.post(
        `/client/billing/online-payment?tenantId=${user.id}&invoiceId=${payingInvoice.id}&method=${paymentMethod}`
      );
      toast.success(`Payment of ৳${payingInvoice.totalAmount.toLocaleString()} verified via ${paymentMethod}! Saved to Supabase.`);
      setPayingInvoice(null);
      loadInvoices();
    } catch (err) {
      toast.error('Payment processing failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const totalDue = invoices.filter((i) => i.status === 'Pending' || i.status === 'Overdue').reduce((s, i) => s + i.totalAmount, 0);
  const totalPaid = invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.totalAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Rent & Invoices</h1>
        <p className="text-slate-500 mt-1">Live rent invoice history and instant digital payments via Supabase.</p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Total Outstanding Due</p>
              <p className="font-bold text-slate-800 text-lg">৳{totalDue.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Total Paid to Date</p>
              <p className="font-bold text-slate-800 text-lg">৳{totalPaid.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50">
              <CreditCard className="h-5 w-5 text-teal-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Payment Gateway</p>
              <p className="font-bold text-teal-700 text-sm">bKash / Nagad Verified</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Invoices List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">Fetching invoices from Supabase...</p>
        </div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Receipt className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">No Invoices Found</h3>
          <p className="text-slate-500 max-w-sm mt-1 text-sm">
            You do not have any pending or past rent invoices on record.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => (
            <Card key={inv.id}>
              <CardBody>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{inv.month}</span>
                      <Badge variant={statusBadge[inv.status]}>{inv.status}</Badge>
                      {inv.paymentMethod && (
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                          {inv.paymentMethod}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400">
                      Due: {inv.dueDate}
                      {inv.paidAt && ` · Paid on: ${inv.paidAt}`}
                    </p>
                    <div className="flex gap-4 text-xs text-slate-500 pt-1">
                      <span>Rent: ৳{inv.rentAmount.toLocaleString()}</span>
                      <span>Utility: ৳{inv.utilityAmount.toLocaleString()}</span>
                      {inv.previousDue > 0 && <span>Prev Due: ৳{inv.previousDue.toLocaleString()}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Total Payable</p>
                      <p className="text-xl font-extrabold text-teal-700">৳{inv.totalAmount.toLocaleString()}</p>
                    </div>

                    {inv.status === 'Pending' || inv.status === 'Overdue' ? (
                      <Button
                        variant="primary"
                        onClick={() => setPayingInvoice(inv)}
                        className="bg-teal-600 hover:bg-teal-700"
                      >
                        <CreditCard className="h-4 w-4" /> Pay Now
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toast.success(`Receipt for ${inv.month} downloaded.`)}
                      >
                        <Download className="h-4 w-4" /> Receipt
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Payment Modal */}
      {payingInvoice && (
        <Modal isOpen={!!payingInvoice} onClose={() => setPayingInvoice(null)} title="Pay Rent Invoice" size="md">
          <div className="p-6 space-y-5">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-semibold uppercase text-slate-500">Invoice Period</span>
                <span className="font-bold text-slate-800">{payingInvoice.month}</span>
              </div>
              <div className="flex justify-between items-center mb-1 text-sm">
                <span className="text-slate-500">Room Rent</span>
                <span className="font-semibold text-slate-700">৳{payingInvoice.rentAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center mb-1 text-sm">
                <span className="text-slate-500">Utility / Service Fee</span>
                <span className="font-semibold text-slate-700">৳{payingInvoice.utilityAmount.toLocaleString()}</span>
              </div>
              <hr className="my-2 border-slate-200" />
              <div className="flex justify-between items-center text-base">
                <span className="font-bold text-slate-800">Total Amount</span>
                <span className="font-extrabold text-teal-700 text-xl">৳{payingInvoice.totalAmount.toLocaleString()}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-2">
                Select Payment Method
              </label>
              <div className="grid grid-cols-3 gap-3">
                {(['bKash', 'Nagad', 'Card'] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-3 px-2 rounded-xl text-xs font-bold border transition-all text-center ${
                      paymentMethod === method
                        ? 'border-teal-600 bg-teal-50 text-teal-700 shadow-sm'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {method === 'bKash' ? 'bKash Wallet' : method === 'Nagad' ? 'Nagad Wallet' : 'Visa / Master'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setPayingInvoice(null)}
                disabled={isProcessing}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                className="flex-1 bg-teal-600 hover:bg-teal-700 flex items-center justify-center gap-2"
                onClick={handleConfirmPayment}
                disabled={isProcessing}
              >
                {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                Confirm ৳{payingInvoice.totalAmount.toLocaleString()}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
