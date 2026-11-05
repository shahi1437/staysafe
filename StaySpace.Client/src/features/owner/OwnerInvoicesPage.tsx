import React from 'react';
import {
  CreditCard,
  CheckCircle2,
  Clock,
  Download,
  AlertCircle,
  Receipt,
  Search,
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';

interface OwnerInvoiceItem {
  id: string;
  tenantName: string;
  tenantPhone: string;
  property: string;
  roomSeat: string;
  month: string;
  amount: number;
  paymentMethod?: 'bKash' | 'Online Gateway' | 'Cash';
  status: 'Paid' | 'Pending' | 'Overdue';
  paidAt?: string;
}

const INITIAL_INVOICES: OwnerInvoiceItem[] = [
  {
    id: 'INV-2026-10-01',
    tenantName: 'Shahidur Rahman',
    tenantPhone: '01933-445566',
    property: 'Dhanmondi Boys Hostel',
    roomSeat: 'Room 204 (Bed A)',
    month: 'October 2026',
    amount: 6500,
    paymentMethod: 'Cash',
    status: 'Pending',
  },
  {
    id: 'INV-2026-10-02',
    tenantName: 'Mahmudul Hasan',
    tenantPhone: '01712-345678',
    property: 'Dhanmondi Boys Hostel',
    roomSeat: 'Room 101 (Bed A)',
    month: 'October 2026',
    amount: 6500,
    paymentMethod: 'bKash',
    status: 'Paid',
    paidAt: '2026-10-04',
  },
  {
    id: 'INV-2026-10-03',
    tenantName: 'Siam Ahmed',
    tenantPhone: '01812-456789',
    property: 'Dhanmondi Boys Hostel',
    roomSeat: 'Room 101 (Bed B)',
    month: 'October 2026',
    amount: 6000,
    paymentMethod: 'Cash',
    status: 'Pending',
  },
  {
    id: 'INV-2026-10-04',
    tenantName: 'Fahim Shakil',
    tenantPhone: '01612-678901',
    property: 'Dhanmondi Boys Hostel',
    roomSeat: 'Room 201 (Single)',
    month: 'October 2026',
    amount: 11000,
    paymentMethod: 'Online Gateway',
    status: 'Paid',
    paidAt: '2026-10-02',
  },
];

export const OwnerInvoicesPage: React.FC = () => {
  const [invoices, setInvoices] = React.useState<OwnerInvoiceItem[]>(INITIAL_INVOICES);
  const [verifyModal, setVerifyModal] = React.useState<OwnerInvoiceItem | null>(null);

  const totalCollected = invoices
    .filter((i) => i.status === 'Paid')
    .reduce((sum, i) => sum + i.amount, 0);

  const totalPending = invoices
    .filter((i) => i.status === 'Pending' || i.status === 'Overdue')
    .reduce((sum, i) => sum + i.amount, 0);

  const handleConfirmCashPayment = () => {
    if (!verifyModal) return;
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === verifyModal.id
          ? {
              ...inv,
              status: 'Paid',
              paidAt: new Date().toISOString().split('T')[0],
              paymentMethod: 'Cash',
            }
          : inv
      )
    );
    toast.success(`Cash payment of ৳${verifyModal.amount.toLocaleString()} verified! Money receipt issued.`);
    setVerifyModal(null);
  };

  const handleGenerateMonthlyBilling = () => {
    toast.success('Generated recurring monthly rent invoices for all 44 active tenants.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Rent Ledger & Cash Verification</h1>
          <p className="text-slate-500 mt-1">
            Track monthly collections, verify cash handovers, and issue official digital receipts.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={handleGenerateMonthlyBilling}>
          <Receipt className="h-4 w-4" /> Run Monthly Billing Cycle
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Collected (Oct 2026)</p>
              <p className="text-2xl font-extrabold text-slate-800 mt-0.5">৳{totalCollected.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 shrink-0">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Pending Dues</p>
              <p className="text-2xl font-extrabold text-amber-700 mt-0.5">৳{totalPending.toLocaleString()}</p>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-600 shrink-0">
              <CreditCard className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Total Expected</p>
              <p className="text-2xl font-extrabold text-teal-800 mt-0.5">
                ৳{(totalCollected + totalPending).toLocaleString()}
              </p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-slate-800 text-sm">October 2026 Invoices</h2>
          <span className="text-xs text-slate-400">Reconciled automatically</span>
        </div>

        <div className="divide-y divide-slate-100">
          {invoices.map((inv) => (
            <div key={inv.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800 text-sm">{inv.tenantName}</span>
                  <Badge variant={inv.status === 'Paid' ? 'success' : 'warning'}>{inv.status}</Badge>
                  {inv.paymentMethod && (
                    <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md">
                      {inv.paymentMethod}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {inv.property} — <span className="font-semibold text-teal-700">{inv.roomSeat}</span>
                </p>
                <p className="text-xs text-slate-400 mt-0.5">Contact: {inv.tenantPhone}</p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="text-xs text-slate-400 block">{inv.month}</span>
                  <span className="font-extrabold text-slate-800 text-base">৳{inv.amount.toLocaleString()}</span>
                  {inv.paidAt && <span className="text-[11px] text-emerald-600 block">Paid: {inv.paidAt}</span>}
                </div>

                <div className="flex gap-2">
                  {inv.status === 'Pending' ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => setVerifyModal(inv)}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      Verify Cash Received
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => toast.success('Money Receipt Voucher downloaded.')}
                    >
                      <Download className="h-3.5 w-3.5" /> Receipt
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Verify Cash Modal */}
      {verifyModal && (
        <Modal
          isOpen={true}
          onClose={() => setVerifyModal(null)}
          title="Verify & Reconcile Cash Rent"
          size="sm"
        >
          <div className="p-6 space-y-4 text-xs">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 space-y-1">
              <p className="font-bold text-amber-900 text-sm">{verifyModal.tenantName}</p>
              <p className="text-amber-800">{verifyModal.property} — {verifyModal.roomSeat}</p>
              <p className="font-extrabold text-base text-amber-900 mt-1">
                Amount: ৳{verifyModal.amount.toLocaleString()}
              </p>
            </div>

            <p className="text-slate-600">
              By confirming, you acknowledge that you have physically received this cash amount from the tenant.
              The tenant's ledger will immediately be marked as <strong>PAID</strong> and a money receipt PDF will be generated.
            </p>

            <div className="pt-2 flex gap-3 border-t border-slate-100">
              <Button variant="secondary" className="flex-1" onClick={() => setVerifyModal(null)}>
                Cancel
              </Button>
              <Button variant="primary" className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleConfirmCashPayment}>
                Confirm Cash Received
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

