import React from 'react';
import { FileText, Download, CheckCircle2 } from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import toast from 'react-hot-toast';

const MOCK_AGREEMENT = {
  id: 'agr-0001',
  propertyName: 'Dhanmondi Boys Hostel',
  propertyAddress: 'House 15, Road 8, Dhanmondi, Dhaka-1205',
  tenantName: 'Shahidur Rahman',
  ownerName: 'Mr. Karim Uddin',
  roomNumber: '204',
  seatLabel: 'Bed B',
  monthlyRent: 6500,
  securityDeposit: 10000,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  signedAt: '2025-12-28',
};

const TERMS = [
  'The tenant shall pay rent by the 5th of every month.',
  'No guests allowed to stay overnight without owner permission.',
  'The tenant shall keep the room and common areas clean.',
  'No smoking or consumption of alcohol on the premises.',
  'The tenant must give at least 30 days written notice before vacating.',
  'Any damage beyond normal wear and tear will be deducted from the security deposit.',
  'Electricity bill will be calculated based on individual room meter reading.',
  'Common area electricity, water, and cleaning charges are shared equally.',
];

export const TenantAgreementPage: React.FC = () => (
  <div className="space-y-6">
    <div className="flex items-start justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Rental Agreement</h1>
        <p className="text-slate-500 mt-1">Your active tenancy agreement details.</p>
      </div>
      <button
        onClick={() => toast.success('Agreement PDF downloading...')}
        className="flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 transition-colors"
      >
        <Download className="h-4 w-4" /> Download PDF
      </button>
    </div>

    {/* Agreement Status */}
    <div className="flex items-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-6 py-4">
      <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
      <div>
        <p className="font-semibold text-emerald-800">Agreement Active & Signed</p>
        <p className="text-sm text-emerald-600 mt-0.5">Signed on {MOCK_AGREEMENT.signedAt} by both parties</p>
      </div>
    </div>

    {/* Agreement Document */}
    <Card>
      <div className="border-b border-slate-100 px-8 py-6 flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50">
          <FileText className="h-6 w-6 text-teal-600" />
        </div>
        <div>
          <h2 className="font-bold text-slate-800 text-lg">RENTAL TENANCY AGREEMENT</h2>
          <p className="text-sm text-slate-500">Agreement ID: {MOCK_AGREEMENT.id}</p>
        </div>
      </div>

      <CardBody className="space-y-6">
        {/* Parties */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="rounded-xl bg-slate-50 border border-slate-100 p-5">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Property Owner (Lessor)</p>
            <p className="font-semibold text-slate-800">{MOCK_AGREEMENT.ownerName}</p>
          </div>
          <div className="rounded-xl bg-teal-50 border border-teal-100 p-5">
            <p className="text-xs font-semibold text-teal-500 uppercase tracking-wider mb-3">Tenant (Lessee)</p>
            <p className="font-semibold text-slate-800">{MOCK_AGREEMENT.tenantName}</p>
          </div>
        </div>

        {/* Property Details */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Property Details</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {[
              { label: 'Property', value: MOCK_AGREEMENT.propertyName },
              { label: 'Address', value: MOCK_AGREEMENT.propertyAddress },
              { label: 'Room', value: `Room ${MOCK_AGREEMENT.roomNumber}` },
              { label: 'Seat/Bed', value: MOCK_AGREEMENT.seatLabel },
              { label: 'Start Date', value: MOCK_AGREEMENT.startDate },
              { label: 'End Date', value: MOCK_AGREEMENT.endDate },
            ].map((f) => (
              <div key={f.label}>
                <p className="text-xs text-slate-400">{f.label}</p>
                <p className="font-medium text-slate-800 text-sm mt-0.5">{f.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Financial Terms */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Financial Terms</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-teal-100 bg-teal-50 p-5 text-center">
              <p className="text-xs text-teal-500">Monthly Rent</p>
              <p className="text-2xl font-extrabold text-teal-700 mt-1">৳{MOCK_AGREEMENT.monthlyRent.toLocaleString()}</p>
              <p className="text-xs text-teal-500 mt-0.5">Due by 5th of every month</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-5 text-center">
              <p className="text-xs text-slate-400">Security Deposit</p>
              <p className="text-2xl font-extrabold text-slate-700 mt-1">৳{MOCK_AGREEMENT.securityDeposit.toLocaleString()}</p>
              <p className="text-xs text-slate-400 mt-0.5">Refundable on move-out</p>
            </div>
          </div>
        </div>

        {/* Terms */}
        <div>
          <h3 className="text-sm font-semibold text-slate-700 uppercase tracking-wider mb-4">Terms & Conditions</h3>
          <ol className="space-y-2">
            {TERMS.map((term, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-slate-600">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal-100 text-teal-700 text-xs font-bold mt-0.5">
                  {i + 1}
                </span>
                {term}
              </li>
            ))}
          </ol>
        </div>

        {/* Signature */}
        <div className="mt-6 grid grid-cols-2 gap-6 border-t border-slate-100 pt-6">
          <div className="text-center">
            <div className="h-12 border-b-2 border-slate-300 mb-2" />
            <p className="text-xs text-slate-500">Owner Signature</p>
            <p className="text-sm font-medium text-slate-700 mt-0.5">{MOCK_AGREEMENT.ownerName}</p>
          </div>
          <div className="text-center">
            <div className="h-12 border-b-2 border-teal-400 mb-2" />
            <p className="text-xs text-slate-500">Tenant Signature</p>
            <p className="text-sm font-medium text-slate-700 mt-0.5">{MOCK_AGREEMENT.tenantName}</p>
          </div>
        </div>
      </CardBody>
    </Card>
  </div>
);

