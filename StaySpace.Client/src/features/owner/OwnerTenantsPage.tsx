import React from 'react';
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
} from 'lucide-react';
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

export const OwnerTenantsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [tab, setTab] = React.useState<'Active' | 'CheckedOut' | 'All'>('Active');
  const [loading, setLoading] = React.useState(true);
  const [records, setRecords] = React.useState<TenantOccupancy[]>([]);
  const [properties, setProperties] = React.useState<OwnerPropertyOption[]>([]);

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
      const [tenantsRes, propsRes] = await Promise.all([
        apiClient.get('/client/tenant-compliance/owner/tenants'),
        apiClient.get(`/client/properties/owner/${user.id}`),
      ]);
      setRecords(tenantsRes.data?.data ?? tenantsRes.data ?? []);
      const propList = propsRes.data?.data ?? propsRes.data ?? [];
      setProperties(propList);
    } catch {
      toast.error('Failed to load tenant roster & residency history.');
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
      toast.error('Please select a property.');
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
      toast.success('Tenant checked in with NID record!');
      setCheckInOpen(false);
      await fetchAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Check-in failed.');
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
      toast.error(err?.response?.data?.message || 'Check-out failed.');
    } finally {
      setCheckingOut(false);
    }
  };

  const visible = records.filter((r) => (tab === 'All' ? true : r.status === tab));
  const activeCount = records.filter((r) => r.status === 'Active').length;
  const previousCount = records.filter((r) => r.status === 'CheckedOut').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Tenants, NID Compliance &amp; History</h1>
          <p className="text-sm text-slate-500 mt-1">
            Register walk-in or verified tenants with National ID, check occupants out cleanly, and preserve previous tenant history (SRS FR-11).
          </p>
        </div>
        <Button onClick={openCheckInModal} disabled={properties.length === 0}>
          <UserPlus className="h-4 w-4" /> Check In New Tenant
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'Active' as const, label: `Current Tenants (${activeCount})`, icon: Users },
          { id: 'CheckedOut' as const, label: `Previous Tenant History (${previousCount})`, icon: History },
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
      ) : visible.length === 0 ? (
        <Card>
          <CardBody className="py-14 text-center text-sm text-slate-500">
            No tenant occupancy records in this view.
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
                        {rec.status === 'CheckedOut' ? 'Previous Tenant' : 'Active'}
                      </Badge>
                      {rec.tenantVerificationStatus === 'Verified' ? (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3 mr-1" /> NID Verified
                        </Badge>
                      ) : rec.tenantVerificationStatus === 'Pending' ? (
                        <Badge variant="warning">
                          <Clock className="h-3 w-3 mr-1" /> NID Pending
                        </Badge>
                      ) : (
                        <Badge variant="neutral">
                          <ShieldAlert className="h-3 w-3 mr-1" /> Manual / Unverified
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
                    <span className="text-slate-400">NID Number</span>
                    <p className="font-mono font-semibold text-slate-800">{rec.tenantNidNumber || 'Not Set'}</p>
                  </div>
                  <div>
                    <span className="text-slate-400">Phone / Emergency</span>
                    <p className="font-semibold text-slate-800">
                      {rec.tenantPhone}
                      {rec.emergencyContactPhone ? ` / ${rec.emergencyContactPhone}` : ''}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-400">Permanent Address</span>
                    <p className="text-slate-700">{rec.permanentAddress || 'Not specified'}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                  <span>
                    Move In: <strong>{new Date(rec.moveInDate).toLocaleDateString()}</strong>
                    {rec.moveOutDate ? ` • Move Out: ${new Date(rec.moveOutDate).toLocaleDateString()}` : ''}
                  </span>
                  {rec.status === 'Active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-rose-600 border-rose-200 hover:bg-rose-50"
                      onClick={() => setCheckOutTarget(rec)}
                    >
                      <LogOut className="h-3.5 w-3.5" /> Check Out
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
        title="Check In Tenant (Register + NID Compliance)"
        size="lg"
      >
        <form onSubmit={handleManualCheckIn} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Property"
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
              label="Allocate Available Seat (Optional)"
              value={form.seatId}
              options={[
                { value: '', label: '-- General / Unassigned Seat --' },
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
              label="Tenant Full Name"
              placeholder="e.g. Md. Jahid Hasan"
              value={form.tenantFullName}
              onChange={(e) => setForm({ ...form, tenantFullName: e.target.value })}
              required
            />
            <Input
              label="National ID (NID) Number"
              placeholder="10, 13, or 17 digits"
              value={form.tenantNidNumber}
              onChange={(e) => setForm({ ...form, tenantNidNumber: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Phone Number"
              placeholder="017XXXXXXXX"
              value={form.tenantPhone}
              onChange={(e) => setForm({ ...form, tenantPhone: e.target.value })}
              required
            />
            <Input
              label="Email (Optional — links account)"
              type="email"
              placeholder="tenant@example.com"
              value={form.tenantEmail}
              onChange={(e) => setForm({ ...form, tenantEmail: e.target.value })}
            />
            <Input
              label="Emergency Contact Phone"
              placeholder="Guardian phone"
              value={form.emergencyContactPhone}
              onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
            />
          </div>

          <Input
            label="Permanent Home Address"
            placeholder="Village / Street, Upazila, District"
            value={form.permanentAddress}
            onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Monthly Rent (BDT)"
              type="number"
              value={form.monthlyRent}
              onChange={(e) => setForm({ ...form, monthlyRent: Number(e.target.value) })}
              required
            />
            <Input
              label="Move-In Date"
              type="date"
              value={form.moveInDate}
              onChange={(e) => setForm({ ...form, moveInDate: e.target.value })}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCheckInOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Checking In...' : 'Complete Check-In'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Check-Out Confirmation Modal */}
      <Modal
        isOpen={!!checkOutTarget}
        onClose={() => setCheckOutTarget(null)}
        title="Check Out Tenant & Save to History"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Checking out <strong>{checkOutTarget?.tenantFullName}</strong> frees their assigned seat back to{' '}
            <strong>Available</strong> and archives their stay in <strong>Previous Tenant History</strong>.
          </p>
          <Input
            label="Move-Out Note / Clearance Status"
            value={checkOutNotes}
            onChange={(e) => setCheckOutNotes(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCheckOutTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={handleCheckOut} disabled={checkingOut}>
              {checkingOut ? 'Checking Out...' : 'Confirm Check-Out'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
