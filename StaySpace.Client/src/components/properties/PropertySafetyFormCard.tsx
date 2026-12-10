import React, { useEffect, useState } from 'react';
import { ShieldCheck, Save, Loader2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import apiClient from '../../lib/apiClient';

interface PropertySafetyFormCardProps {
  propertyId: string;
}

interface SafetyFormState {
  hasCctv: boolean;
  has24x7Guard: boolean;
  hasFemaleOnlyZone: boolean;
  hasSecureEntry: boolean;
  hasWellLitStreet: boolean;
  hasFemaleCaretaker: boolean;
  curfewInfo: string;
  safetyNotes: string;
}

const DEFAULT_FORM: SafetyFormState = {
  hasCctv: false,
  has24x7Guard: false,
  hasFemaleOnlyZone: false,
  hasSecureEntry: false,
  hasWellLitStreet: false,
  hasFemaleCaretaker: false,
  curfewInfo: '',
  safetyNotes: '',
};

const SAFETY_ITEMS: { key: keyof SafetyFormState; label: string; points: number }[] = [
  { key: 'hasCctv', label: 'CCTV Coverage at Entrance & Corridors', points: 20 },
  { key: 'has24x7Guard', label: '24/7 Security Guard / Gatekeeper', points: 20 },
  { key: 'hasFemaleOnlyZone', label: 'Dedicated Female-Only Floor / Zone', points: 20 },
  { key: 'hasSecureEntry', label: 'Secure Entry (Biometric / Keycard / Locked Gate)', points: 15 },
  { key: 'hasWellLitStreet', label: 'Well-Lit Entrance & Approach Street', points: 15 },
  { key: 'hasFemaleCaretaker', label: 'Female Caretaker / Manager Available', points: 10 },
];

export const PropertySafetyFormCard: React.FC<PropertySafetyFormCardProps> = ({ propertyId }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<SafetyFormState>(DEFAULT_FORM);
  const [verificationStatus, setVerificationStatus] = useState<string>('Draft');
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
  const [adminNote, setAdminNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiClient
      .get(`/client/safety/properties/${propertyId}/profile`)
      .then((res) => {
        if (!active) return;
        const p = res.data?.data ?? res.data;
        if (p) {
          setForm({
            hasCctv: Boolean(p.hasCctv),
            has24x7Guard: Boolean(p.has24x7Guard),
            hasFemaleOnlyZone: Boolean(p.hasFemaleOnlyZone),
            hasSecureEntry: Boolean(p.hasSecureEntry),
            hasWellLitStreet: Boolean(p.hasWellLitStreet),
            hasFemaleCaretaker: Boolean(p.hasFemaleCaretaker),
            curfewInfo: p.curfewInfo || '',
            safetyNotes: p.safetyNotes || '',
          });
          setVerificationStatus(p.verificationStatus || 'Draft');
          setIsAdminVerified(Boolean(p.isAdminVerified));
          setVerifiedAt(p.verifiedAt || null);
          setAdminNote(p.adminNote || null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [propertyId]);

  const previewScore = SAFETY_ITEMS.reduce((acc, item) => acc + (form[item.key] ? item.points : 0), 0);

  const handleSave = async () => {
    try {
      setSaving(true);
      const res = await apiClient.put(`/client/safety/properties/${propertyId}/profile`, {
        ...form,
        curfewInfo: form.curfewInfo.trim() || undefined,
        safetyNotes: form.safetyNotes.trim() || undefined,
        submitForVerification: true,
      });
      const saved = res.data?.data ?? res.data;
      setVerificationStatus(saved.verificationStatus || 'PendingReview');
      setIsAdminVerified(Boolean(saved.isAdminVerified));
      setVerifiedAt(saved.verifiedAt || null);
      setAdminNote(saved.adminNote || null);
      toast.success('Safety profile saved and submitted for Admin verification.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save safety profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardBody className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-teal-600" />
        </CardBody>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal-600" />
            <h2 className="font-bold text-slate-800 text-base">Women &amp; Solo Safety Profile</h2>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="teal">Score: {previewScore}/100</Badge>
            <Badge
              variant={
                isAdminVerified
                  ? 'success'
                  : verificationStatus === 'Rejected' || verificationStatus === 'Revoked'
                  ? 'danger'
                  : 'warning'
              }
            >
              {isAdminVerified ? 'Admin Verified' : verificationStatus}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardBody className="space-y-4">
        {isAdminVerified && verifiedAt && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
            Verified by StaySpace Administration on {new Date(verifiedAt).toLocaleDateString()}. Note: editing safety toggles or curfew details will automatically require re-verification.
          </div>
        )}
        {adminNote && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            <strong>Admin Note:</strong> {adminNote}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {SAFETY_ITEMS.map(({ key, label, points }) => {
            const checked = Boolean(form[key]);
            return (
              <label
                key={key}
                className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-xs font-medium cursor-pointer transition-all ${
                  checked ? 'border-teal-600 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-200'
                }`}
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  {label}
                </span>
                <span className="text-[10px] font-bold text-slate-400 shrink-0">+{points}</span>
              </label>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Curfew / Gate Closing Policy (Optional)"
            placeholder="e.g. Main gate locked at 11:00 PM; keycard access for residents"
            value={form.curfewInfo}
            onChange={(e) => setForm((prev) => ({ ...prev, curfewInfo: e.target.value }))}
          />
          <Input
            label="Additional Safety Notes (Optional)"
            placeholder="e.g. Female caretaker lives on ground floor"
            value={form.safetyNotes}
            onChange={(e) => setForm((prev) => ({ ...prev, safetyNotes: e.target.value }))}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
            Admin verification confirms listed safety features only and does not guarantee personal safety.
          </p>
          <Button type="button" variant="primary" disabled={saving} onClick={handleSave}>
            <Save className="h-4 w-4" />
            {saving ? 'Submitting...' : 'Save & Submit Safety Profile'}
          </Button>
        </div>
      </CardBody>
    </Card>
  );
};
