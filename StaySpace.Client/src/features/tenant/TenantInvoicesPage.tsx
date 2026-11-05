import React from 'react';
import { Badge } from '../../components/ui/Badge';
import { Card, CardBody } from '../../components/ui/Card';
import { CreditCard, Download, CheckCircle2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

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

const MOCK_INVOICES: Invoice[] = [
  { id: '1', month: 'October 2026', rentAmount: 6000, utilityAmount: 500, previousDue: 0, totalAmount: 6500, status: 'Pending', dueDate: '2026-11-05' },
  { id: '2', month: 'September 2026', rentAmount: 6000, utilityAmount: 500, previousDue: 0, totalAmount: 6500, status: 'Paid', dueDate: '2026-10-05', paidAt: '2026-10-03', paymentMethod: 'bKash' },
  { id: '3', month: 'August 2026', rentAmount: 6000, utilityAmount: 500, previousDue: 0, totalAmount: 6500, status: 'Paid', dueDate: '2026-09-05', paidAt: '2026-09-02', paymentMethod: 'Cash' },
  { id: '4', month: 'July 2026', rentAmount: 6000, utilityAmount: 500, previousDue: 0, totalAmount: 6500, status: 'Paid', dueDate: '2026-08-05', paidAt: '2026-08-01', paymentMethod: 'bKash' },
];

const statusBadge: Record<Status, 'warning' | 'success' | 'danger'> = {
  Pending: 'warning',
  Paid: 'success',
  Overdue: 'danger',
};

export const TenantInvoicesPage: React.FC = () => {
  const [paying, setPaying] = React.useState<string | null>(null);

  const handlePay = async (id: string) => {
    setPaying(id);
    await new Promise((r) => setTimeout(r, 1200));
    setPaying(null);
    toast.success('Payment initiated! You will be redirected to bKash/SSLCommerz.');
  };

  const totalDue = MOCK_INVOICES.filter((i) => i.status === 'Pending').reduce((s, i) => s + i.totalAmount, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Rent & Invoices</h1>
        <p className="text-slate-500 mt-1">Your monthly rent history and payment status.</p>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Total Due</p>
              <p className="font-bold text-slate-800">৳{totalDue.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Paid This Year</p>
              <p className="font-bold text-slate-800">৳{(6500 * 3).toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50">
              <CreditCard className="h-5 w-5 text-teal-600" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Monthly Rent</p>
              <p className="font-bold text-slate-800">৳6,500</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Invoice List */}
      <Card>
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Invoice History</h2>
        </div>
        <div className="divide-y divide-slate-50">
          {MOCK_INVOICES.map((inv) => (
            <div key={inv.id} className="px-6 py-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold text-slate-800">{inv.month}</h3>
                    <Badge variant={statusBadge[inv.status]}>{inv.status}</Badge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-xs text-slate-400">Rent</p>
                      <p className="font-medium text-slate-700">৳{inv.rentAmount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Utilities</p>
                      <p className="font-medium text-slate-700">৳{inv.utilityAmount.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Total</p>
                      <p className="font-bold text-slate-800">৳{inv.totalAmount.toLocaleString()}</p>
                    </div>
                  </div>
                  {inv.status === 'Paid' && (
                    <p className="mt-2 text-xs text-slate-400">
                      Paid on {inv.paidAt} via {inv.paymentMethod}
                    </p>
                  )}
                  {inv.status === 'Pending' && (
                    <p className="mt-2 text-xs text-amber-600">Due by {inv.dueDate}</p>
                  )}
                </div>

                <div className="flex flex-col gap-2 items-end shrink-0">
                  {inv.status === 'Pending' && (
                    <button
                      onClick={() => handlePay(inv.id)}
                      disabled={paying === inv.id}
                      className="flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-60 transition-colors"
                    >
                      {paying === inv.id ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      Pay Now
                    </button>
                  )}
                  {inv.status === 'Paid' && (
                    <button
                      onClick={() => toast.success('Receipt downloading...')}
                      className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      Receipt
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Cash payment notice */}
      <div className="rounded-2xl border border-amber-100 bg-amber-50 px-6 py-4">
        <p className="text-sm font-medium text-amber-800">Paying by Cash?</p>
        <p className="text-sm text-amber-700 mt-1">
          Pay your rent in cash directly to your property owner. They will mark the payment as verified in the system and generate your receipt automatically.
        </p>
      </div>
    </div>
  );
};

