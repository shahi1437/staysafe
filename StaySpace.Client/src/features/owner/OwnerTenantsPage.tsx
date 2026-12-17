import React from 'react';
import { useTr } from '../../lib/tr';
import {
  Users,
  UserPlus,
  LogOut,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Loader2,
  History,
  IdCard,
  DoorOpen,
  Megaphone,
  BellRing,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface TenantOccupancy {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  propertyCity: string;
  roomNumber?: string;
  seatLabel?: string;
  tenantFullName: string;
  tenantPhone: string;
  tenantEmail?: string;
  tenantNidNumber: string;
  permanentAddress?: string;
  emergencyContactPhone?: string;
  tenantVerificationStatus: string;
  monthlyRent: number;
  moveInDate: string;
  moveOutDate?: string;
  status: string;
  notes?: string;
}

interface OwnerPropertyOption {
  id: string;
  title: string;
  baseRent: number;
  rooms: {
    id: string;
    roomNumber: string;
    seats: { id: string; seatLabel: string; seatRent: number; status: unknown }[];
  }[];
}

interface OwnerVacateNotice {
  id: string;
  tenantName: string;
  tenantPhone: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  roomNumber?: string;
  seatLabel?: string;
  monthlyRent: number;
  requestedMoveOutDate: string;
  submittedAt: string;
  daysUntilMoveOut: number;
  isEarlyLeaveException: boolean;
  reason: string;
  comments?: string;
  forwardingPhone?: string;
  status: 'PendingReview' | 'Acknowledged' | 'AdListed' | 'Completed' | 'Withdrawn';
  ownerAcknowledgedAt?: string;
  ownerNote?: string;
  linkedAdvertisementId?: string;
}

export const OwnerTenantsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [tab, setTab] = React.useState<'Active' | 'VacateNotices' | 'CheckedOut' | 'All'>('Active');
  const [loading, setLoading] = React.useState(true);
  const [records, setRecords] = React.useState<TenantOccupancy[]>([]);
  const [vacateNotices, setVacateNotices] = React.useState<OwnerVacateNotice[]>([]);
  const [properties, setProperties] = React.useState<OwnerPropertyOption[]>([]);
  const [busyNoticeId, setBusyNoticeId] = React.useState<string | null>(null);

  // Check-in modal
  const [checkInOpen, setCheckInOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [form, setForm] = React.useState({
    propertyId: '',
    roomId: '',
    seatId: '',
    tenantFullName: '',
    tenantPhone: '',
    tenantEmail: '',
    tenantNidNumber: '',
    permanentAddress: '',
    emergencyContactPhone: '',
    monthlyRent: 6500,
    moveInDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  // Check-out modal
  const [checkOutTarget, setCheckOutTarget] = React.useState<TenantOccupancy | null>(null);
  const [checkOutNotes, setCheckOutNotes] = React.useState('Move-out completed and security deposit settled');
  const [checkingOut, setCheckingOut] = React.useState(false);

  const fetchAll = React.useCallback(async () => {
    if (!user?.id) return;
    try {
      setLoading(true);
      const [tenantsRes, propsRes, vacateRes] = await Promise.all([
        apiClient.get('/client/tenant-compliance/owner/tenants'),
        apiClient.get(`/client/properties/owner/${user.id}`),
        apiClient.get('/client/vacate-notices/owner').catch(() => ({ data: [] })),
      ]);
      setRecords(tenantsRes.data?.data ?? tenantsRes.data ?? []);
      setVacateNotices(vacateRes.data?.data ?? vacateRes.data ?? []);
      const propList = propsRes.data?.data ?? propsRes.data ?? [];
      setProperties(propList);
    } catch {
      toast.error(tr("Failed to load tenant roster & residency history."));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const selectedProperty = React.useMemo(
    () => properties.find((p) => p.id === form.propertyId) ?? null,
    [properties, form.propertyId],
  );

  const availableSeats = React.useMemo(() => {
    if (!selectedProperty) return [];
    const out: { seatId: string; roomId: string; label: string; rent: number }[] = [];
    for (const r of selectedProperty.rooms || []) {
      for (const s of r.seats || []) {
        const isAvailable = s.status === 0 || s.status === 'Available';
        if (isAvailable) {
          out.push({
            seatId: s.id,
            roomId: r.id,
            label: `Room ${r.roomNumber} - ${s.seatLabel} (৳${s.seatRent || selectedProperty.baseRent})`,
            rent: s.seatRent || selectedProperty.baseRent,
          });
        }
      }
    }
    return out;
  }, [selectedProperty]);

  const openCheckInModal = () => {
    const first = properties[0];
    setForm({
      propertyId: first?.id ?? '',
      roomId: '',
      seatId: '',
      tenantFullName: '',
      tenantPhone: '',
      tenantEmail: '',
      tenantNidNumber: '',
      permanentAddress: '',
      emergencyContactPhone: '',
      monthlyRent: first?.baseRent ?? 6500,
      moveInDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setCheckInOpen(true);
  };

  const handleManualCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.propertyId) {
      toast.error(tr("Please select a property."));
      return;
    }
    try {
      setSubmitting(true);
      await apiClient.post('/client/tenant-compliance/owner/check-in', {
        propertyId: form.propertyId,
        roomId: form.roomId || undefined,
        seatId: form.seatId || undefined,
        tenantFullName: form.tenantFullName.trim(),
        tenantPhone: form.tenantPhone.trim(),
        tenantEmail: form.tenantEmail.trim() || undefined,
        tenantNidNumber: form.tenantNidNumber.trim(),
        permanentAddress: form.permanentAddress.trim() || undefined,
        emergencyContactPhone: form.emergencyContactPhone.trim() || undefined,
        monthlyRent: Number(form.monthlyRent),
        moveInDate: new Date(form.moveInDate).toISOString(),
        notes: form.notes.trim() || undefined,
      });
      toast.success(tr("Tenant added. If they have a StaySpace account, they get a request to accept first."), { duration: 6000 });
      setCheckInOpen(false);
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Check-in failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async () => {
    if (!checkOutTarget) return;
    try {
      setCheckingOut(true);
      await apiClient.post(`/client/tenant-compliance/owner/tenants/${checkOutTarget.id}/check-out`, {
        moveOutDate: new Date().toISOString(),
        notes: checkOutNotes.trim(),
      });
      toast.success(`${checkOutTarget.tenantFullName} checked out & archived to Previous History.`);
      setCheckOutTarget(null);
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Check-out failed."));
    } finally {
      setCheckingOut(false);
    }
  };

  const handleAcknowledgeNotice = async (noticeId: string) => {
    try {
      setBusyNoticeId(noticeId);
      await apiClient.post(`/client/vacate-notices/${noticeId}/acknowledge`, {
        ownerNote: 'Acknowledged by landlord for upcoming handover and re-listing.',
      });
      toast.success(tr("Move-out notice acknowledged!"));
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not acknowledge notice."));
    } finally {
      setBusyNoticeId(null);
    }
  };

  const handleCompleteNotice = async (noticeId: string) => {
    try {
      setBusyNoticeId(noticeId);
      await apiClient.post(`/client/vacate-notices/${noticeId}/complete`);
      toast.success(tr("Move-out finalized and seat marked available!"));
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not finalize move-out."));
    } finally {
      setBusyNoticeId(null);
    }
  };

  const visible = records.filter((r) => (tab === 'All' ? true : r.status === tab));
  const activeCount = records.filter((r) => r.status === 'Active').length;
  const previousCount = records.filter((r) => r.status === 'CheckedOut').length;
  const openNoticeCount = vacateNotices.filter((v) =>
    v.status === 'PendingReview' || v.status === 'Acknowledged' || v.status === 'AdListed',
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Tenants, NID Compliance & History")}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr("Register walk-in or verified tenants with National ID, check occupants out cleanly, and preserve previous tenant history.")}
          </p>
        </div>
        <Button onClick={openCheckInModal} disabled={properties.length === 0}>
          <UserPlus className="h-4 w-4" /> {' '}{tr("Check In New Tenant")}
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'Active' as const, label: `Current Tenants (${activeCount})`, icon: Users },
          { id: 'VacateNotices' as const, label: `Leave Notices (${openNoticeCount})`, icon: DoorOpen },
          { id: 'CheckedOut' as const, label: `${tr("Previous Tenant History")} (${previousCount})`, icon: History },
          { id: 'All' as const, label: `All Records (${records.length})`, icon: IdCard },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              tab === item.id
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-teal-300'
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : tab === 'VacateNotices' ? (
        vacateNotices.length === 0 ? (
          <Card>
            <CardBody className="py-14 text-center text-sm text-slate-500">
              {tr("No 1-month move-out leave notices submitted yet.")}
            </CardBody>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {vacateNotices.map((n) => (
              <Card key={n.id}>
                <CardBody className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-800">{n.tenantName}</h3>
                        <Badge
                          variant={
                            n.status === 'AdListed' || n.status === 'Completed'
                              ? 'success'
                              : n.status === 'PendingReview'
                                ? 'warning'
                                : n.status === 'Acknowledged'
                                  ? 'info'
                                  : 'neutral'
                          }
                        >
                          {n.status}
                        </Badge>
                        {n.isEarlyLeaveException && <Badge variant="warning">{tr("Early Leave <30d")}</Badge>}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {n.propertyTitle}
                        {n.roomNumber ? ` • Room ${n.roomNumber}` : ''}
                        {n.seatLabel ? ` • ${n.seatLabel}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-teal-700">৳{n.monthlyRent.toLocaleString()}</span>
                      <span className="text-[11px] text-slate-400 block">
                        {tr("Out:")}{' '} {new Date(n.requestedMoveOutDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs space-y-1">
                    <p className="text-slate-700">
                      <strong>{tr("Reason:")}</strong> {n.reason} • <strong>{tr("Phone:")}</strong> {n.forwardingPhone || n.tenantPhone}
                    </p>
                    {n.comments && <p className="text-slate-500">{n.comments}</p>}
                    <p className="text-indigo-700 font-medium flex items-center gap-1 pt-0.5">
                      <BellRing className="h-3.5 w-3.5" />
                      {n.status === 'AdListed'
                        ? tr("Admin already published upcoming vacancy ad on StaySpace!")
                        : n.daysUntilMoveOut >= 0
                          ? `${n.daysUntilMoveOut} days until move-out • Admin notified for re-listing`
                          : tr("Target move-out date reached — ready to finalize handover")}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    {n.status === 'PendingReview' && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyNoticeId === n.id}
                        onClick={() => handleAcknowledgeNotice(n.id)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> {' '}{tr("Acknowledge")}
                      </Button>
                    )}
                    {n.status === 'AdListed' && (
                      <Link
                        to="/portal/owner/ads"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <Megaphone className="h-3.5 w-3.5" /> {' '}{tr("View Live Vacancy Ad")}
                      </Link>
                    )}
                    {(n.status === 'Acknowledged' || n.status === 'AdListed') && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-rose-600 border-rose-200 hover:bg-rose-50 ml-auto"
                        loading={busyNoticeId === n.id}
                        onClick={() => handleCompleteNotice(n.id)}
                      >
                        <LogOut className="h-3.5 w-3.5" /> {' '}{tr("Finalize Check-Out")}
                      </Button>
                    )}
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )
      ) : visible.length === 0 ? (
        <Card>
          <CardBody className="py-14 text-center text-sm text-slate-500">
            {tr("No tenant occupancy records in this view.")}
          </CardBody>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visible.map((rec) => (
            <Card key={rec.id}>
              <CardBody className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-800">{rec.tenantFullName}</h3>
                      <Badge variant={rec.status === 'Active' ? 'success' : 'neutral'}>
                        {rec.status === 'CheckedOut' ? tr("Previous Tenant") : tr("Active")}
                      </Badge>
                      {rec.tenantVerificationStatus === 'Verified' ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3 mr-1" /> {' '}{tr("NID Verified")}
                        </Badge>
                      ) : rec.tenantVerificationStatus === 'Pending' ? (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3 mr-1" /> {' '}{tr("NID Pending")}
                        </Badge>
                      ) : (
                        <Badge variant="neutral">
                          <ShieldAlert className="h-3 w-3 mr-1" /> {' '}{tr("Manual / Unverified")}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {rec.propertyTitle}
                      {rec.roomNumber ? ` • Room ${rec.roomNumber}` : ''}
                      {rec.seatLabel ? ` • ${rec.seatLabel}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-bold text-teal-700">৳{rec.monthlyRent.toLocaleString()}</span>
                    <span className="text-[11px] text-slate-400 block">/month</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
                  <div>
                    <span className="text-slate-400">{tr("NID Number")}</span>
                    <p className="font-mono font-semibold text-slate-800">{rec.tenantNidNumber || tr("Not Set")}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">{tr("Phone / Emergency")}</span>
                    <p className="font-semibold text-slate-800">
                      {rec.tenantPhone}
                      {rec.emergencyContactPhone ? ` / ${rec.emergencyContactPhone}` : ''}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">{tr("Permanent Address")}</span>
                    <p className="text-slate-700">{rec.permanentAddress || tr("Not specified")}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>
                    {tr("Move In:")}{' '} <strong>{new Date(rec.moveInDate).toLocaleDateString()}</strong>
                    {rec.moveOutDate ? ` • Move Out: ${new Date(rec.moveOutDate).toLocaleDateString()}` : ''}
                  </span>
                  {rec.status === 'Active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-rose-600 border-rose-200 hover:bg-rose-50"
                      onClick={() => setCheckOutTarget(rec)}
                    >
                      <LogOut className="h-3.5 w-3.5" /> {' '}{tr("Check Out")}
                    </Button>
                  )}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Manual Check-In Modal */}
      <Modal
        isOpen={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        title={tr("Check In Tenant (Register + NID Compliance)")}
        size="lg"
      >
        <form onSubmit={handleManualCheckIn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label={tr("Property")}
              value={form.propertyId}
              options={properties.map((p) => ({ value: p.id, label: p.title }))}
              onChange={(e) => {
                const p = properties.find((x) => x.id === e.target.value);
                setForm((prev) => ({
                  ...prev,
                  propertyId: e.target.value,
                  seatId: '',
                  roomId: '',
                  monthlyRent: p?.baseRent ?? prev.monthlyRent,
                }));
              }}
            />
            <Select
              label={tr("Allocate Available Seat (Optional)")}
              value={form.seatId}
              options={[
                { value: '', label: tr("-- General / Unassigned Seat --") },
                ...availableSeats.map((s) => ({ value: s.seatId, label: s.label })),
              ]}
              onChange={(e) => {
                const picked = availableSeats.find((s) => s.seatId === e.target.value);
                setForm((prev) => ({
                  ...prev,
                  seatId: e.target.value,
                  roomId: picked?.roomId ?? '',
                  monthlyRent: picked?.rent ?? prev.monthlyRent,
                }));
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={tr("Tenant Full Name")}
              placeholder={tr("e.g. Md. Jahid Hasan")}
              value={form.tenantFullName}
              onChange={(e) => setForm({ ...form, tenantFullName: e.target.value })}
              required
            />
            <Input
              label={tr("National ID (NID) Number")}
              placeholder={tr("10, 13, or 17 digits")}
              value={form.tenantNidNumber}
              onChange={(e) => setForm({ ...form, tenantNidNumber: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label={tr("Phone Number")}
              placeholder={tr("017XXXXXXXX")}
              value={form.tenantPhone}
              onChange={(e) => setForm({ ...form, tenantPhone: e.target.value })}
              required
            />
            <Input
              label={tr("Email (Optional — links account)")}
              type="email"
              placeholder={tr("tenant@example.com")}
              value={form.tenantEmail}
              onChange={(e) => setForm({ ...form, tenantEmail: e.target.value })}
            />
            <Input
              label={tr("Emergency Contact Phone")}
              placeholder={tr("Guardian phone")}
              value={form.emergencyContactPhone}
              onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
            />
          </div>

          <Input
            label={tr("Permanent Home Address")}
            placeholder={tr("Village / Street, Upazila, District")}
            value={form.permanentAddress}
            onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={tr("Monthly Rent (BDT)")}
              type="number"
              value={form.monthlyRent}
              onChange={(e) => setForm({ ...form, monthlyRent: Number(e.target.value) })}
              required
            />
            <Input
              label={tr("Move-In Date")}
              type="date"
              value={form.moveInDate}
              onChange={(e) => setForm({ ...form, moveInDate: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCheckInOpen(false)}>
              {tr("Cancel")}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? tr("Checking In...") : tr("Complete Check-In")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Check-Out Confirmation Modal */}
      <Modal
        isOpen={!!checkOutTarget}
        onClose={() => setCheckOutTarget(null)}
        title={tr("Check Out Tenant & Save to History")}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            {tr("Checking out")}{' '} <strong>{checkOutTarget?.tenantFullName}</strong> {' '}{tr("frees their assigned seat back to")}{' '}
            <strong>{tr("Available")}</strong> {' '}{tr("and archives their stay in")}{' '} <strong>{tr("Previous Tenant History")}</strong>.
          </p>
          <Input
            label={tr("Move-Out Note / Clearance Status")}
            value={checkOutNotes}
            onChange={(e) => setCheckOutNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCheckOutTarget(null)}>{tr("Cancel")}</Button>
            <Button variant="danger" onClick={handleCheckOut} disabled={checkingOut}>
              {checkingOut ? tr("Checking Out...") : tr("Confirm Check-Out")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
