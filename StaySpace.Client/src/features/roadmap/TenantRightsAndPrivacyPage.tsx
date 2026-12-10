import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { BookOpen, Download, Trash2, ShieldAlert } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

export const TenantRightsAndPrivacyPage: React.FC = () => {
  const { isAuthenticated, clearAuth } = useAuthStore();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);

  const handleExportJson = async () => {
    try {
      setBusy(true);
      const res = await apiClient.get('/client/privacy/export');
      const blob = new Blob([JSON.stringify(res.data?.data ?? res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stayspace-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Personal data export downloaded.');
    } catch {
      toast.error('Failed to export personal data.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async () => {
    try {
      setBusy(true);
      const res = await apiClient.get('/client/privacy/export/pdf', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stayspace-my-data-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Personal data PDF export downloaded.');
    } catch {
      toast.error('Failed to export personal data PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (confirmText.trim() !== 'DELETE MY ACCOUNT') {
      toast.error('Please type DELETE MY ACCOUNT exactly to confirm.');
      return;
    }
    try {
      setBusy(true);
      await apiClient.post('/client/privacy/delete-account', { confirmationText: confirmText.trim() });
      toast.success('Account deactivated and personal identifiers anonymized.');
      clearAuth();
    } catch {
      toast.error('Could not complete account deletion.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-teal-600" />
          ভাড়াটিয়া অধিকার কেন্দ্র · Tenant Rights &amp; Data Privacy Center
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Practical tenancy guidance for Bangladesh (Premises Rent Control Act 1991 overview), notice templates, and your personal data controls.
        </p>
      </div>

      <Card>
        <CardHeader><h2 className="text-base font-bold text-slate-800">মূল ভাড়াটিয়া অধিকার (Key Tenant Guidelines)</h2></CardHeader>
        <CardBody className="space-y-3 text-sm text-slate-700">
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li><strong>লিখিত চুক্তি (Written Agreement):</strong> বাসায় ওঠার আগে ভাড়া, অগ্রিম (Security Deposit), গ্যাস/পানি বিল এবং বাসা ছাড়ার নোটিশ পিরিয়ড লিখিতভাবে সংরক্ষণ করুন।</li>
            <li><strong>ভাড়ার রশিদ (Rent Receipts):</strong> প্রতিটি ভাড়া পরিশোধের লিখিত বা ডিজিটাল রশিদ সংরক্ষণ করা আপনার অধিকার।</li>
            <li><strong>আগাম নোটিশ (Advance Notice):</strong> সাধারণত ১–২ মাস আগে লিখিত নোটিশ দিয়ে বাসা ছাড়ার শর্ত চুক্তিতে স্পষ্ট রাখুন।</li>
            <li><strong>অগ্রিম ফেরত (Security Deposit Ledger):</strong> ক্ষতিপূরণ ছাড়া অগ্রিম টাকা কেটে রাখা যাবে না; যেকোনো কর্তনের লিখিত হিসাব ও প্রমাণ সংরক্ষণ করুন।</li>
          </ul>
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
            <strong>Legal Disclaimer:</strong> This center provides general educational information and templates for Bangladesh tenants and does not constitute formal legal advice. Consult a qualified advocate for legal disputes.
          </p>
        </CardBody>
      </Card>

      {isAuthenticated && (
        <Card>
          <CardHeader><h2 className="text-base font-bold text-slate-800">Personal Data Export &amp; Account Deletion</h2></CardHeader>
          <CardBody className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
              <div>
                <p className="font-bold text-slate-800">Export My Personal Data (JSON / PDF)</p>
                <p className="text-slate-500">Download your profile, bookings, emergency contacts, safety check-ins, and agreements (passwords &amp; security tokens excluded).</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={busy} onClick={handleExportJson}>
                  <Download className="h-4 w-4" /> Download JSON
                </Button>
                <Button variant="primary" size="sm" disabled={busy} onClick={handleExportPdf}>
                  <Download className="h-4 w-4" /> Download PDF
                </Button>
              </div>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-2.5">
              <p className="font-bold text-rose-800 flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4" /> Permanent Account Deletion &amp; PII Anonymization
              </p>
              <p className="text-slate-600">
                Your personal identifiers (name, email, phone, emergency contacts) will be anonymized immediately. Financial invoices, agreements, and audit logs are retained in anonymized form for legal compliance.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder='Type "DELETE MY ACCOUNT"'
                  className="rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs"
                />
                <Button variant="danger" size="sm" disabled={busy} onClick={handleDeleteAccount}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete My Account
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
};

export default TenantRightsAndPrivacyPage;
