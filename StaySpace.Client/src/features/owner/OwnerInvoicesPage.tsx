import React from 'react';
import { useTr } from '../../lib/tr';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Download,
  AlertCircle,
  Receipt,
  Search,
  Loader2,
  DollarSign,
  BellRing,
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import { openReceipt } from '../../lib/receipt';
import { PendingPayments } from './PendingPayments';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface OwnerInvoiceItem {
  id: string;
  tenantName: string;
  tenantPhone: string;
  property: string;
  roomSeat: string;
  month: string;
  amount: number;
  remaining: number;
  paymentMethod?: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  paidAt?: string;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const OwnerInvoicesPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [invoices, setInvoices] = React.useState<OwnerInvoiceItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [cashModalInvoice, setCashModalInvoice] = React.useState<OwnerInvoiceItem | null>(null);
  const [cashReceiver, setCashReceiver] = React.useState('');
  const [isProcessing, setIsProcessing] = React.useState(false);

  const loadInvoices = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/billing/owner/${user.id}/invoices`);
      const raw = res.data?.data ?? res.data ?? [];
      const mapped: OwnerInvoiceItem[] = raw.map((inv: any) => {
        const monthLabel = inv.month && inv.month <= 12
          ? `${MONTH_NAMES[inv.month - 1]} ${inv.year}`
          : `Cycle ${inv.month}/${inv.year}`;
        const s = (inv.status === 2 || inv.status === 'Paid') ? 'Paid' : (inv.status === 4 || inv.status === 'Overdue') ? 'Overdue' : 'Pending';
        return {
          id: inv.id,
          tenantName: inv.tenantName || 'Resident Tenant',
          tenantPhone: inv.tenantPhone || 'Not given',
          property: inv.propertyTitle || 'Managed Property',
          roomSeat: inv.roomSeatInfo || '',
          month: monthLabel,
          amount: inv.totalAmount,
          remaining: inv.remainingAmount ?? inv.totalAmount,
          paymentMethod: inv.paymentMethod || undefined,
          status: s,
          paidAt: inv.paidAt ? new Date(inv.paidAt).toLocaleDateString() : undefined,
        };
      });
      setInvoices(mapped);
    } catch (err) {
      console.error('Failed to load owner invoices', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  const handleRecordCash = async () => {
    if (!user?.id || !cashModalInvoice) return;
    try {
      setIsProcessing(true);
      await apiClient.post('/client/billing/cash-payment', {
        invoiceId: cashModalInvoice.id,
        amount: cashModalInvoice.remaining,
        amountPaid: cashModalInvoice.remaining,
        cashReceivedBy: cashReceiver || user.fullName || 'Property Manager',
      });
      toast.success(`Cash payment of ৳${cashModalInvoice.remaining.toLocaleString()} recorded.`);
      setCashModalInvoice(null);
      setCashReceiver('');
      loadInvoices();
    } catch (err) {
      toast.error(tr("Failed to record cash payment."));
    } finally {
      setIsProcessing(false);
    }
  };

  const [utilityAmount, setUtilityAmount] = React.useState('');

  const handleRunBillingCycle = async () => {
    if (!user?.id) return;
    try {
      const utility = Math.max(0, Number(utilityAmount) || 0);
      const res = await apiClient.post('/client/billing/run-monthly-cycle', null, {
        params: utility > 0 ? { utilityAmount: utility } : undefined,
      });
      setUtilityAmount('');
      toast.success(
        res.data?.message ||
          tr("Monthly billing cycle generated invoices for active tenants."),
      );
      loadInvoices();
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || tr("Failed to run monthly billing cycle."),
      );
    }
  };

  const handleSendRentAlerts = async (simulateWindow: boolean) => {
    try {
      const res = await apiClient.post(`/client/billing/run-rent-alerts?simulateWindow=${simulateWindow}`);
      toast.success(res.data?.message || tr("Rent reminders dispatched cleanly."));
      loadInvoices();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not dispatch rent alerts."));
    }
  };

  const filtered = invoices.filter(
    (i) =>
      i.tenantName.toLowerCase().includes(search.toLowerCase()) ||
      i.property.toLowerCase().includes(search.toLowerCase()) ||
      i.month.toLowerCase().includes(search.toLowerCase())
  );

  const totalCollected = invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.amount, 0);
  const totalPending = invoices.filter((i) => i.status !== 'Paid').reduce((s, i) => s + i.remaining, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Rent Invoices & Cash Ledger")}</h1>
          <p className="text-slate-500 mt-1">
            {tr("Track rental collections, reconcile digital payments, and record on-premise cash handovers.")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            type="number"
            min="0"
            value={utilityAmount}
            onChange={(e) => setUtilityAmount(e.target.value)}
            placeholder="Utility per tenant ৳"
            aria-label={tr("Utility bill per tenant for this month, in taka (optional)")}
            title={tr("Optional: added to this month's unpaid bills of all your tenants")}
            className="w-44 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <Button variant="outline" size="sm" onClick={handleRunBillingCycle}>
            <Clock className="h-4 w-4" /> {' '}{tr("Run Monthly Cycle")}
          </Button>
          <Button variant="primary" size="sm" onClick={() => handleSendRentAlerts(true)}>
            <BellRing className="h-4 w-4" /> {' '}{tr("Send 1–5th Rent Alerts")}
          </Button>
        </div>
      </div>

      <PendingPayments onChanged={loadInvoices} />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Total Collected")}</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">৳{totalCollected.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Pending Receivables")}</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">৳{totalPending.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
              <Receipt className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wide">{tr("Total Invoices")}</p>
              <p className="text-2xl font-bold text-slate-800 mt-0.5">{invoices.length}</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
        <Search className="h-4 w-4 text-slate-400 ml-2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={tr("Filter by tenant name, property or billing month...")}
          className="w-full text-sm outline-none bg-transparent"
        />
      </div>

      {/* Invoices List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Fetching invoices...")}</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Receipt className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Invoices Found")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 text-sm">
            {tr("No invoices match your search. Run the monthly cycle to issue invoices for occupied beds.")}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inv) => (
            <Card key={inv.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <CardBody className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-slate-800 text-base">{inv.tenantName}</span>
                      <Badge variant={inv.status === 'Paid' ? 'success' : 'warning'}>{inv.status}</Badge>
                      {inv.paymentMethod && (
                        <span className="text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-mono">
                          {inv.paymentMethod}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {inv.property}{inv.roomSeat && ` · ${inv.roomSeat}`} · <span className="font-semibold text-slate-700">{inv.month}</span>
                    </p>
                    <p className="text-xs text-slate-400">
                      {tr("Tenant Phone:")}{' '} {inv.tenantPhone} {inv.paidAt ? `· Paid on: ${inv.paidAt}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-400">{tr("Amount")}</p>
                      <p className="text-xl font-extrabold text-teal-700">৳{inv.amount.toLocaleString()}</p>
                      {inv.status !== 'Paid' && inv.remaining < inv.amount && (
                        <p className="text-xs font-semibold text-amber-700">Still due ৳{inv.remaining.toLocaleString()}</p>
                      )}
                    </div>

                    {inv.status !== 'Paid' ? (
                      <Button
                        variant="primary"
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700"
                        onClick={() => setCashModalInvoice(inv)}
                      >
                        <DollarSign className="h-4 w-4" /> {' '}{tr("Record Cash")}
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          openReceipt(
                            inv.month,
                            [
                              { label: tr("Invoice ID"), value: inv.id },
                              { label: tr("Tenant"), value: inv.tenantName },
                              { label: tr("Property"), value: inv.property },
                              { label: tr("Billing Period"), value: inv.month },
                              { label: tr("Payment Method"), value: inv.paymentMethod || 'Cash' },
                              { label: tr("Paid Date"), value: inv.paidAt || '' },
                            ],
                            `BDT ${inv.amount.toLocaleString()}`,
                          )
                        }
                      >
                        <Download className="h-4 w-4" /> {' '}{tr("Receipt")}
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Cash Payment Modal */}
      {cashModalInvoice && (
        <Modal isOpen={!!cashModalInvoice} onClose={() => setCashModalInvoice(null)} title={tr("Record Cash Handover")} size="md">
          <div className="p-6 space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-100 text-sm space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500">{tr("Tenant")}</span>
                <span className="font-bold text-slate-800">{cashModalInvoice.tenantName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{tr("Unit")}</span>
                <span className="font-semibold text-slate-700">{cashModalInvoice.roomSeat || cashModalInvoice.property}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{tr("Billing Period")}</span>
                <span className="font-semibold text-slate-700">{cashModalInvoice.month}</span>
              </div>
              <hr className="border-slate-200" />
              <div className="flex justify-between text-base">
                <span className="font-bold text-slate-800">{tr("Cash Received")}</span>
                <span className="font-extrabold text-emerald-700 text-lg">৳{cashModalInvoice.remaining.toLocaleString()}</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide block mb-1.5">
                {tr("Received By (Manager / Owner Name)")}
              </label>
              <input
                type="text"
                value={cashReceiver}
                onChange={(e) => setCashReceiver(e.target.value)}
                placeholder={user?.fullName || tr("Property Manager")}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setCashModalInvoice(null)}
                disabled={isProcessing}
              >
                {tr("Cancel")}
              </Button>
              <Button
                variant="primary"
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center gap-2"
                onClick={handleRecordCash}
                disabled={isProcessing}
              >
                {isProcessing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {tr("Confirm Cash Receipt")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
