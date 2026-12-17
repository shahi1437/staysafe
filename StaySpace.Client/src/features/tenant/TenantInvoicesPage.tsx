import React from 'react';
import { useTr } from '../../lib/tr';
import { useSearchParams } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Card, CardBody } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ManualPaymentModal } from '../../components/payments/ManualPaymentModal';
import { openReceipt } from '../../lib/receipt';
import { useI18nStore } from '../../store/i18nStore';
import { PaymentGatewayModal } from '../../components/payments/PaymentGatewayModal';
import { RentAlertBanner } from '../../components/billing/RentAlertBanner';
import { CreditCard, Download, Smartphone, CheckCircle2, Clock, Loader2, Receipt } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import apiClient from '../../lib/apiClient';

type Status = 'Pending' | 'Paid' | 'PartiallyPaid' | 'Overdue';

interface Invoice {
  id: string;
  month: string;
  rentAmount: number;
  utilityAmount: number;
  previousDue: number;
  totalAmount: number;
  remaining: number;
  status: Status;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: string;
}

const statusBadge: Record<Status, 'warning' | 'success' | 'danger' | 'info'> = {
  Pending: 'warning',
  Paid: 'success',
  PartiallyPaid: 'info',
  Overdue: 'danger',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export const TenantInvoicesPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const isBn = useI18nStore((st) => st.lang) === 'bn';
  const [reportingInvoiceId, setReportingInvoiceId] = React.useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const highlightedInvoiceId = searchParams.get('inv');
  const [invoices, setInvoices] = React.useState<Invoice[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [payingInvoice, setPayingInvoice] = React.useState<Invoice | null>(null);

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
        const s: Status =
          (inv.status === 2 || inv.status === 'Paid') ? 'Paid'
            : (inv.status === 3 || inv.status === 'PartiallyPaid') ? 'PartiallyPaid'
            : (inv.status === 4 || inv.status === 'Overdue') ? 'Overdue'
            : 'Pending';
        return {
          id: inv.id,
          month: monthLabel,
          rentAmount: inv.rentAmount,
          utilityAmount: inv.utilityAmount,
          previousDue: inv.previousDue,
          totalAmount: inv.totalAmount,
          remaining: inv.remainingAmount ?? inv.totalAmount,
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

  const totalDue = invoices.filter((i) => i.status !== 'Paid').reduce((s, i) => s + i.remaining, 0);
  const totalPaid = invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + i.totalAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{tr("Rent & Invoices")}</h1>
        <p className="text-slate-500 mt-1">{tr("Monthly rent invoice ledger with SSLCommerz & verified digital checkout.")}</p>
      </div>

      <RentAlertBanner
        onPayNow={(invId) => {
          const target =
            (invId && invoices.find((i) => i.id === invId && i.status !== 'Paid')) ||
            invoices.find((i) => i.status !== 'Paid');
          if (target) setPayingInvoice(target);
        }}
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">{tr("Total Outstanding Due")}</p>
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
              <p className="text-xs text-slate-400">{tr("Total Paid to Date")}</p>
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
              <p className="text-xs text-slate-400">{tr("Payment Channel")}</p>
              <p className="font-bold text-teal-700 text-sm">{tr("Digital Payment & Cash")}</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Invoices List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Fetching invoices...")}</p>
        </div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Receipt className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Invoices Found")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 text-sm">
            {tr("You do not have any pending or past rent invoices on record.")}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => (
            <Card
              key={inv.id}
              className={
                highlightedInvoiceId === inv.id && inv.status !== 'Paid'
                  ? 'ring-2 ring-amber-400 border-amber-300'
                  : undefined
              }
            >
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
                      {tr("Due:")}{' '} {inv.dueDate}
                      {inv.paidAt && ` · Paid on: ${inv.paidAt}`}
                    </p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                      <span>Rent: ৳{inv.rentAmount.toLocaleString()}</span>
                      <span>Utility: ৳{inv.utilityAmount.toLocaleString()}</span>
                      {inv.previousDue > 0 && (
                        <span>
                          {inv.status === 'Paid' ? tr("Prev Due") : tr("Earlier unpaid bills (pay separately)")}: ৳{inv.previousDue.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-xs text-slate-400">{tr("Total Payable")}</p>
                      <p className="text-xl font-extrabold text-teal-700">৳{inv.totalAmount.toLocaleString()}</p>
                      {inv.status !== 'Paid' && inv.remaining < inv.totalAmount && (
                        <p className="text-xs font-semibold text-amber-700">
                          {isBn ? 'বাকি' : 'Still due'} ৳{inv.remaining.toLocaleString()}
                        </p>
                      )}
                    </div>

                    {inv.status !== 'Paid' ? (
                      <div className="flex flex-col gap-2">
                      <Button
                        variant="primary"
                        onClick={() => setPayingInvoice(inv)}
                        className="bg-teal-600 hover:bg-teal-700"
                      >
                        <CreditCard className="h-4 w-4" /> {' '}{tr("Pay Now")}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setReportingInvoiceId(inv.id)}>
                        <Smartphone className="h-4 w-4" /> {isBn ? 'বিকাশ/নগদে দিয়েছি' : 'Paid by bKash/Nagad'}
                      </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          openReceipt(
                            inv.month,
                            [
                              { label: tr("Invoice ID"), value: inv.id },
                              { label: tr("Tenant"), value: user?.fullName || 'Resident' },
                              { label: tr("Billing Period"), value: inv.month },
                              { label: tr("Base Rent"), value: `BDT ${inv.rentAmount.toLocaleString()}` },
                              { label: tr("Utilities"), value: `BDT ${inv.utilityAmount.toLocaleString()}` },
                              { label: tr("Previous Due"), value: `BDT ${inv.previousDue.toLocaleString()}` },
                              { label: tr("Payment Method"), value: inv.paymentMethod || 'Verified Gateway' },
                              { label: tr("Paid Date"), value: inv.paidAt || inv.dueDate },
                            ],
                            `BDT ${inv.totalAmount.toLocaleString()}`,
                          );
                          toast.success(`Receipt ready for ${inv.month}.`);
                        }}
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

      {reportingInvoiceId && (
        <ManualPaymentModal
          invoiceId={reportingInvoiceId}
          onClose={() => {
            setReportingInvoiceId(null);
            loadInvoices();
          }}
        />
      )}

      {/* Signed Payment Gateway Modal */}
      {payingInvoice && (
        <PaymentGatewayModal
          isOpen={!!payingInvoice}
          onClose={() => setPayingInvoice(null)}
          purpose="RentInvoice"
          referenceId={payingInvoice.id}
          title={`Monthly Rent Invoice — ${payingInvoice.month}`}
          amount={payingInvoice.remaining}
          onVerifiedSuccess={() => loadInvoices()}
        />
      )}
    </div>
  );
};
