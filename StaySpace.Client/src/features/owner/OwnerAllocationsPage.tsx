import React from 'react';
import { BedDouble, DoorOpen, Plus, User, Wrench, CheckCircle2 } from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import toast from 'react-hot-toast';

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

const INITIAL_ROOMS: MatrixRoom[] = [
  {
    id: 'rm-101',
    roomNumber: '101',
    floor: 1,
    type: '3-Bed Shared',
    seats: [
      { id: 's1', label: 'Bed A (Window)', rent: 6500, status: 'Occupied', tenantName: 'Mahmudul Hasan', phone: '01712-345678' },
      { id: 's2', label: 'Bed B (Middle)', rent: 6000, status: 'Occupied', tenantName: 'Siam Ahmed', phone: '01812-456789' },
      { id: 's3', label: 'Bed C (Door)', rent: 6000, status: 'Available' },
    ],
  },
  {
    id: 'rm-102',
    roomNumber: '102',
    floor: 1,
    type: '2-Bed Shared (Attached Bath)',
    seats: [
      { id: 's4', label: 'Bed A', rent: 7500, status: 'Occupied', tenantName: 'Rifat Chowdhury', phone: '01912-567890' },
      { id: 's5', label: 'Bed B', rent: 7500, status: 'Reserved', tenantName: 'Ashraful Islam' },
    ],
  },
  {
    id: 'rm-201',
    roomNumber: '201',
    floor: 2,
    type: 'Single Private Room',
    seats: [
      { id: 's6', label: 'Single Unit', rent: 11000, status: 'Occupied', tenantName: 'Fahim Shakil', phone: '01612-678901' },
    ],
  },
  {
    id: 'rm-204',
    roomNumber: '204',
    floor: 2,
    type: '4-Bed Shared',
    seats: [
      { id: 's7', label: 'Bed A', rent: 6500, status: 'Occupied', tenantName: 'Shahidur Rahman', phone: '01933-445566' },
      { id: 's8', label: 'Bed B', rent: 6500, status: 'Occupied', tenantName: 'Tanvir Hossain', phone: '01711-223344' },
      { id: 's9', label: 'Bed C', rent: 6500, status: 'Available' },
      { id: 's10', label: 'Bed D', rent: 6000, status: 'Maintenance' },
    ],
  },
];

const statusStyles = {
  Available: 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:border-emerald-500',
  Occupied: 'bg-slate-50 border-slate-200 text-slate-700',
  Reserved: 'bg-amber-50 border-amber-300 text-amber-800',
  Maintenance: 'bg-rose-50 border-rose-300 text-rose-700',
};

export const OwnerAllocationsPage: React.FC = () => {
  const [rooms, setRooms] = React.useState<MatrixRoom[]>(INITIAL_ROOMS);
  const [selectedSeat, setSelectedSeat] = React.useState<MatrixSeat | null>(null);
  const [roomModal, setRoomModal] = React.useState(false);

  const toggleSeatStatus = (seatId: string, newStatus: MatrixSeat['status']) => {
    setRooms((prev) =>
      prev.map((r) => ({
        ...r,
        seats: r.seats.map((s) => (s.id === seatId ? { ...s, status: newStatus } : s)),
      }))
    );
    setSelectedSeat(null);
    toast.success('Seat status updated.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Unit & Seat Allocation Matrix</h1>
          <p className="text-slate-500 mt-1">
            Visual room layout and live bed allocation control.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700">
            <option>Dhanmondi Boys Hostel & Mess</option>
            <option>Mirpur Executive Bachelor Mess</option>
            <option>Bashundhara Student Residence</option>
          </select>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 bg-white rounded-xl p-3 border border-slate-100 text-xs">
        <span className="font-semibold text-slate-700">Status Legend:</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-emerald-500" /> Available</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-slate-400" /> Occupied</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-amber-500" /> Reserved</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-full bg-rose-500" /> Maintenance</span>
      </div>

      {/* Rooms Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {rooms.map((room) => (
          <Card key={room.id} className="overflow-hidden">
            <CardHeader className="flex items-center justify-between bg-slate-50/60 py-3.5">
              <div className="flex items-center gap-2">
                <DoorOpen className="h-4 w-4 text-teal-600" />
                <span className="font-bold text-slate-800 text-sm">Room {room.roomNumber}</span>
                <span className="text-xs text-slate-400">(Floor {room.floor})</span>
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
                    <div className="flex items-start justify-between">
                      <span className="font-bold">{seat.label}</span>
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
                        <p className="text-slate-400 italic">No tenant assigned</p>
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
              <p className="text-slate-500">Current Status: <span className="font-bold text-teal-700">{selectedSeat.status}</span></p>
              {selectedSeat.tenantName && (
                <p className="text-slate-700 font-medium">Tenant: {selectedSeat.tenantName} ({selectedSeat.phone})</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-slate-700">Change Status:</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleSeatStatus(selectedSeat.id, 'Available')}
                  className="text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                >
                  Mark Available
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleSeatStatus(selectedSeat.id, 'Maintenance')}
                  className="text-rose-700 border-rose-300 hover:bg-rose-50"
                >
                  Mark Repair
                </Button>
              </div>
            </div>

            <div className="pt-2">
              <Button variant="secondary" className="w-full" onClick={() => setSelectedSeat(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

