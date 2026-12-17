import React from 'react';
import { useTr } from '../../lib/tr';
import { BedDouble, DoorOpen, User, Loader2, Building2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

interface MatrixSeat {
  id: string;
  label: string;
  rent: number;
  status: 'Available' | 'Occupied' | 'Reserved' | 'Maintenance';
  tenantName?: string;
  phone?: string;
}

interface MatrixRoom {
  id: string;
  roomNumber: string;
  floor: number;
  type: string;
  seats: MatrixSeat[];
}

interface OwnerPropertyMatrix {
  id: string;
  title: string;
  rooms: MatrixRoom[];
}

const statusStyles: Record<MatrixSeat['status'], string> = {
  Available: 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:border-emerald-500',
  Occupied: 'bg-slate-50 border-slate-200 text-slate-700',
  Reserved: 'bg-amber-50 border-amber-300 text-amber-800',
  Maintenance: 'bg-rose-50 border-rose-300 text-rose-700',
};

const normalizeSeatStatus = (s: unknown): MatrixSeat['status'] => {
  if (s === 0 || s === 'Available') return 'Available';
  if (s === 1 || s === 'Reserved') return 'Reserved';
  if (s === 2 || s === 'Occupied') return 'Occupied';
  return 'Maintenance';
};

export const OwnerAllocationsPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const [properties, setProperties] = React.useState<OwnerPropertyMatrix[]>([]);
  const [selectedPropertyId, setSelectedPropertyId] = React.useState<string>('');
  const [selectedSeat, setSelectedSeat] = React.useState<MatrixSeat | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [updating, setUpdating] = React.useState(false);

  const loadAllocations = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/properties/owner/${user.id}`);
      const rawList = res.data?.data ?? res.data ?? [];
      const mapped: OwnerPropertyMatrix[] = rawList.map((p: any) => ({
        id: p.id,
        title: p.title,
        rooms: (p.rooms || []).map((r: any) => ({
          id: r.id,
          roomNumber: r.roomNumber,
          floor: r.floorNumber ?? 1,
          type: `${r.maxCapacity || r.seats?.length || 1}-Bed (${r.rentalTarget || 'PerSeat'})`,
          seats: (r.seats || []).map((s: any) => ({
            id: s.id,
            label: s.seatLabel,
            rent: s.seatRent ?? p.baseRent ?? 0,
            status: normalizeSeatStatus(s.status),
            tenantName: s.tenantName || undefined,
            phone: s.tenantPhone || undefined,
          })),
        })),
      }));
      setProperties(mapped);
      if (mapped.length > 0) {
        setSelectedPropertyId((prev) =>
          mapped.some((m) => m.id === prev) ? prev : mapped[0].id
        );
      }
    } catch {
      toast.error(tr("Failed to load room allocations from database."));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    loadAllocations();
  }, [loadAllocations]);

  const currentProperty = properties.find((p) => p.id === selectedPropertyId) ?? properties[0];
  const rooms = currentProperty?.rooms ?? [];

  const updateSeatStatus = async (seatId: string, newStatus: MatrixSeat['status']) => {
    try {
      setUpdating(true);
      await apiClient.patch(`/client/properties/seats/${seatId}/status?status=${newStatus}`);
      setProperties((prev) =>
        prev.map((prop) => ({
          ...prop,
          rooms: prop.rooms.map((r) => ({
            ...r,
            seats: r.seats.map((s) =>
              s.id === seatId
                ? {
                    ...s,
                    status: newStatus,
                    tenantName: newStatus === 'Available' ? undefined : s.tenantName,
                    phone: newStatus === 'Available' ? undefined : s.phone,
                  }
                : s
            ),
          })),
        }))
      );
      setSelectedSeat(null);
      toast.success(`Seat marked as ${newStatus} in database.`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to update seat status."));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Unit & Seat Allocation Matrix")}</h1>
          <p className="text-slate-500 mt-1">
            {tr("Live room layout and database-backed bed allocation control.")}
          </p>
        </div>

        {properties.length > 0 && (
          <div className="flex items-center gap-3">
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 bg-white rounded-xl p-3 border border-slate-100 text-xs">
        <span className="font-semibold text-slate-700">{tr("Status Legend:")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emerald-500" /> {' '}{tr("Available")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-slate-400" /> {' '}{tr("Occupied")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-amber-500" /> {' '}{tr("Reserved")}</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-rose-500" /> {' '}{tr("Maintenance")}</span>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Loading live seat matrix...")}</p>
        </div>
      ) : properties.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Building2 className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Properties Found")}</h3>
          <p className="text-slate-500 text-sm mt-1">{tr("Add a property first to manage its room & seat allocation matrix.")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {rooms.map((room) => (
            <Card key={room.id} className="overflow-hidden">
              <CardHeader className="flex items-center justify-between bg-slate-50/60 py-3.5">
                <div className="flex items-center gap-2">
                  <DoorOpen className="h-4 w-4 text-teal-600" />
                  <span className="font-bold text-slate-800 text-sm">{tr("Room")}{' '} {room.roomNumber}</span>
                  <span className="text-xs text-slate-400">{tr("(Floor")}{' '} {room.floor})</span>
                </div>
                <span className="text-xs font-medium text-slate-500">{room.type}</span>
              </CardHeader>

              <CardBody className="py-4">
                <div className="grid grid-cols-2 gap-3">
                  {room.seats.map((seat) => (
                    <div
                      key={seat.id}
                      onClick={() => setSelectedSeat(seat)}
                      className={`cursor-pointer rounded-xl border p-3.5 transition-all text-xs flex flex-col justify-between min-h-24 ${
                        statusStyles[seat.status]
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="font-bold flex items-center gap-1">
                          <BedDouble className="h-3.5 w-3.5 shrink-0" />
                          {seat.label}
                        </span>
                        <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-white/70">
                          {seat.status}
                        </span>
                      </div>

                      <div className="mt-2">
                        {seat.tenantName ? (
                          <p className="font-semibold text-slate-900 truncate flex items-center gap-1">
                            <User className="h-3 w-3 text-slate-400" /> {seat.tenantName}
                          </p>
                        ) : (
                          <p className="text-slate-400 italic">{tr("No tenant assigned")}</p>
                        )}
                        <p className="text-[11px] font-bold text-teal-700 mt-1">৳{seat.rent.toLocaleString()}/mo</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {/* Seat Detail Modal */}
      {selectedSeat && (
        <Modal
          isOpen={true}
          onClose={() => setSelectedSeat(null)}
          title={`Seat Details: ${selectedSeat.label}`}
          size="sm"
        >
          <div className="p-6 space-y-4 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1">
              <p className="font-semibold text-slate-800 text-sm">{selectedSeat.label}</p>
              <p className="text-slate-500">Rent: ৳{selectedSeat.rent.toLocaleString()} / month</p>
              <p className="text-slate-500">
                {tr("Current Status:")}{' '} <span className="font-bold text-teal-700">{selectedSeat.status}</span>
              </p>
              {selectedSeat.tenantName && (
                <p className="text-slate-700 font-medium">
                  {tr("Tenant:")}{' '} {selectedSeat.tenantName} {selectedSeat.phone ? `(${selectedSeat.phone})` : ''}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-slate-700">{tr("Change Status:")}</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updating}
                  onClick={() => updateSeatStatus(selectedSeat.id, 'Available')}
                  className="text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                >
                  {tr("Mark Available")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={updating}
                  onClick={() => updateSeatStatus(selectedSeat.id, 'Maintenance')}
                  className="text-rose-700 border-rose-300 hover:bg-rose-50"
                >
                  {tr("Mark Repair")}
                </Button>
              </div>
            </div>

            <div className="pt-2">
              <Button variant="secondary" className="w-full" onClick={() => setSelectedSeat(null)}>
                {tr("Close")}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
