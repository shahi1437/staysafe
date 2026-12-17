import React from 'react';
import { useTr } from '../../lib/tr';
import {
  ShieldCheck,
  Upload,
  Trash2,
  Loader2,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileBadge2,
  Home,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ConsentCheck } from '../../components/ui/ConsentCheck';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';

interface TenantProfile {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  nidNumber: string;
  fatherOrMotherName: string;
  permanentAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  occupationOrInstitution: string;
  dateOfBirth?: string;
  verificationStatus: string;
  adminNote?: string;
  verifiedAt?: string;
}

interface TenantDocument {
  id: string;
  documentType: string;
  fileUrl: string;
  documentNumber?: string;
  verificationStatus: string;
  adminNote?: string;
  createdAt: string;
}

interface ResidencyHistoryItem {
  id: string;
  propertyTitle: string;
  propertyArea: string;
  propertyCity: string;
  roomNumber?: string;
  seatLabel?: string;
  monthlyRent: number;
  moveInDate: string;
  moveOutDate?: string;
  status: string;
}

const MAX_DOC_BYTES = 3 * 1024 * 1024;

const statusBadge = (status: string, tr: (text: string) => string) => {
  if (status === 'Verified') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="h-3 w-3 mr-1" /> {' '}{tr("Verified NID")}
      </Badge>
    );
  }
  if (status === 'Pending') {
    return (
      <Badge variant="warning">
        <Clock className="h-3 w-3 mr-1" /> {' '}{tr("Pending Verification")}
      </Badge>
    );
  }
  if (status === 'Rejected') {
    return (
      <Badge variant="danger">
        <AlertCircle className="h-3 w-3 mr-1" /> {' '}{tr("Rejected")}
      </Badge>
    );
  }
  return <Badge variant="neutral">{tr("Unverified")}</Badge>;
};

export const TenantProfilePage: React.FC = () => {
  const tr = useTr();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);

  const [profile, setProfile] = React.useState<TenantProfile | null>(null);
  const [documents, setDocuments] = React.useState<TenantDocument[]>([]);
  const [history, setHistory] = React.useState<ResidencyHistoryItem[]>([]);

  const [form, setForm] = React.useState({
    nidNumber: '',
    fatherOrMotherName: '',
    permanentAddress: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    occupationOrInstitution: '',
    dateOfBirth: '',
  });

  const [docType, setDocType] = React.useState('NID_Front');
  const [docNumber, setDocNumber] = React.useState('');
  const docInputRef = React.useRef<HTMLInputElement | null>(null);

  const loadCompliance = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/client/tenant-compliance/me');
      const data = res.data?.data ?? res.data;
      if (!data) return;

      setProfile(data.profile);
      setDocuments(data.documents || []);
      setHistory(data.residencyHistory || []);

      if (data.profile) {
        setForm({
          nidNumber: data.profile.nidNumber || '',
          fatherOrMotherName: data.profile.fatherOrMotherName || '',
          permanentAddress: data.profile.permanentAddress || '',
          emergencyContactName: data.profile.emergencyContactName || '',
          emergencyContactPhone: data.profile.emergencyContactPhone || '',
          occupationOrInstitution: data.profile.occupationOrInstitution || '',
          dateOfBirth: data.profile.dateOfBirth
            ? String(data.profile.dateOfBirth).slice(0, 10)
            : '',
        });
      }
    } catch {
      toast.error(tr("Failed to load tenant profile & documents."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadCompliance();
  }, [loadCompliance]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nidNumber || form.nidNumber.trim().length < 10) {
      toast.error(tr("Enter a valid 10, 13, or 17 digit Bangladesh NID number."));
      return;
    }
    try {
      setSaving(true);
      await apiClient.put('/client/tenant-compliance/profile', {
        nidNumber: form.nidNumber.trim(),
        fatherOrMotherName: form.fatherOrMotherName.trim(),
        permanentAddress: form.permanentAddress.trim(),
        emergencyContactName: form.emergencyContactName.trim(),
        emergencyContactPhone: form.emergencyContactPhone.trim(),
        occupationOrInstitution: form.occupationOrInstitution.trim(),
        dateOfBirth: form.dateOfBirth ? new Date(form.dateOfBirth).toISOString() : null,
      });
      toast.success(tr("Profile & NID details saved and queued for verification!"));
      await loadCompliance();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to save tenant profile."));
    } finally {
      setSaving(false);
    }
  };

  const [consent, setConsent] = React.useState(false);

  const handleUploadDoc = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size === 0 || file.size > MAX_DOC_BYTES) {
      toast.error(tr("Document image must be 3 MB or smaller."));
      return;
    }
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      toast.error(tr("Only JPG, PNG, or WEBP images are supported."));
      return;
    }

    try {
      setUploading(true);
      const fd = new FormData();
      fd.append('file', file);
      const uploadRes = await apiClient.post('/client/tenant-compliance/upload-document', fd);
      const url = uploadRes.data?.data?.url ?? uploadRes.data?.url;
      if (!url) throw new Error('Upload URL missing');

      await apiClient.post('/client/tenant-compliance/documents', {
        documentType: docType,
        fileUrl: url,
        consent,
        documentNumber: docNumber.trim() || form.nidNumber.trim() || undefined,
      });

      toast.success(`${docType.replace('_', ' ')} uploaded successfully!`);
      setDocNumber('');
      await loadCompliance();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Document upload failed."));
    } finally {
      setUploading(false);
      if (docInputRef.current) docInputRef.current.value = '';
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await apiClient.delete(`/client/tenant-compliance/documents/${docId}`);
      toast.success(tr("Document removed."));
      await loadCompliance();
    } catch {
      toast.error(tr("Could not remove document."));
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("My Profile & NID Verification")}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr("Maintain verified National ID (NID), permanent address, and emergency contact details required for Bangladesh tenant compliance.")}
          </p>
        </div>
        <div>{statusBadge(profile?.verificationStatus ?? 'Unverified', tr)}</div>
      </div>

      {profile?.adminNote && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <strong>{tr("Verification Note:")}</strong> {profile.adminNote}
        </div>
      )}

      {/* Personal & NID Form */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">{tr("National ID & Emergency Information")}</h2>
          </div>
        </CardHeader>
        <CardBody>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
              <div>
                <span className="text-slate-400">{tr("Account Name")}</span>
                <p className="font-semibold text-slate-800 mt-0.5">{profile?.fullName}</p>
              </div>
              <div>
                <span className="text-slate-400">{tr("Email")}</span>
                <p className="font-semibold text-slate-800 mt-0.5">{profile?.email}</p>
              </div>
              <div>
                <span className="text-slate-400">{tr("Mobile Phone")}</span>
                <p className="font-semibold text-slate-800 mt-0.5">{profile?.phone}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={tr("National ID (NID / Smart Card) Number")}
                placeholder="e.g. 19992691234001122"
                value={form.nidNumber}
                onChange={(e) => setForm({ ...form, nidNumber: e.target.value })}
                required
              />
              <Input
                label={tr("Father / Mother / Guardian Name")}
                placeholder={tr("e.g. Md. Abdur Rahman")}
                value={form.fatherOrMotherName}
                onChange={(e) => setForm({ ...form, fatherOrMotherName: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={tr("Occupation / Organization or Institution")}
                placeholder={tr("e.g. Software Engineer / Bank Officer / Graduate Student")}
                value={form.occupationOrInstitution}
                onChange={(e) => setForm({ ...form, occupationOrInstitution: e.target.value })}
              />
              <Input
                label={tr("Date of Birth (Optional)")}
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              />
            </div>

            <Input
              label={tr("Permanent Home Address (Village / Holding, Post, District)")}
              placeholder={tr("e.g. House 12, Charpara, Mymensingh Sadar, Mymensingh")}
              value={form.permanentAddress}
              onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={tr("Emergency Contact Name")}
                placeholder={tr("Parent or relative name")}
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                required
              />
              <Input
                label={tr("Emergency Contact Phone")}
                placeholder={tr("e.g. 017XXXXXXXX")}
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                required
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                <ShieldCheck className="h-4 w-4" />
                {saving ? tr("Saving Profile...") : tr("Save & Submit NID Details")}
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* NID & ID Document Upload */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <FileBadge2 className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">{tr("Identity Documents (≤ 3 MB JPG/PNG/WEBP)")}</h2>
          </div>
        </CardHeader>
        <CardBody className="space-y-5">
          <ConsentCheck checked={consent} onChange={setConsent} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <Select
              label={tr("Document Type")}
              value={docType}
              options={[
                { value: 'NID_Front', label: tr("NID Front Side") },
                { value: 'NID_Back', label: tr("NID Back Side") },
                { value: 'StudentID', label: tr("Work / Institution ID") },
                { value: 'Passport', label: tr("Passport Photo Page") },
                { value: 'ProfilePhoto', label: tr("Passport-Size Portrait") },
              ]}
              onChange={(e) => setDocType(e.target.value)}
            />
            <Input
              label={tr("Document / ID Reference (Optional)")}
              placeholder={tr("Defaults to your NID")}
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
            />
            <div>
              <input
                ref={docInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleUploadDoc(e.target.files)}
              />
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={uploading || !consent}
                onClick={() => docInputRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> {' '}{tr("Uploading...")}
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" /> {' '}{tr("Choose File & Upload")}
                  </>
                )}
              </Button>
            </div>
          </div>

          {documents.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6 bg-slate-50 rounded-xl border border-slate-100">
              {tr("No identity documents uploaded yet. Upload your NID Front & Back or Work / Institution ID for verification.")}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {documents.map((doc) => (
                <div key={doc.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-2xs">
                  <div className="h-36 bg-slate-100 overflow-hidden relative">
                    <img
                      src={resolveMediaUrl(doc.fileUrl)}
                      alt={doc.documentType}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2 rounded-full bg-slate-900/80 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {doc.documentType}
                    </span>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div>
                      <Badge
                        variant={
                          doc.verificationStatus === 'Verified'
                            ? 'success'
                            : doc.verificationStatus === 'Rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {doc.verificationStatus}
                      </Badge>
                      {doc.documentNumber && (
                        <p className="text-[11px] font-mono text-slate-500 mt-1">{doc.documentNumber}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteDoc(doc.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title={tr("Delete Document")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Residency History */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Home className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">{tr("My Residency History")}</h2>
          </div>
        </CardHeader>
        <CardBody>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">{tr("No residency check-in records found for your account.")}</p>
          ) : (
            <div className="space-y-3">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-800 text-sm">{h.propertyTitle}</p>
                      <Badge variant={h.status === 'Active' ? 'success' : 'neutral'}>{h.status}</Badge>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {h.propertyArea}, {h.propertyCity}
                      {h.roomNumber ? ` • Room ${h.roomNumber}` : ''}
                      {h.seatLabel ? ` • ${h.seatLabel}` : ''}
                    </p>
                  </div>
                  <div className="text-xs sm:text-right text-slate-600">
                    <p className="font-bold text-teal-700">৳{h.monthlyRent.toLocaleString()}/mo</p>
                    <p>
                      {tr("In:")}{' '} {new Date(h.moveInDate).toLocaleDateString()}
                      {h.moveOutDate ? ` → Out: ${new Date(h.moveOutDate).toLocaleDateString()}` : tr("• Present")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
