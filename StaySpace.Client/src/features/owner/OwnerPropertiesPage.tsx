import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  PlusCircle,
  MapPin,
  BedDouble,
  DoorOpen,
  DollarSign,
  Eye,
  Sliders,
  CheckCircle2,
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';

interface OwnerProperty {
  id: string;
  title: string;
  type: string;
  gender: string;
  address: string;
  area: string;
  coverImage: string;
  totalRooms: number;
  totalSeats: number;
  occupiedSeats: number;
  monthlyRevenue: number;
  isActive: boolean;
  isVerified: boolean;
}

const MOCK_PROPERTIES: OwnerProperty[] = [
  {
    id: 'prop-1',
    title: 'Dhanmondi Boys Hostel & Mess',
    type: 'Hostel',
    gender: 'Male',
    address: 'House 15, Road 8',
    area: 'Dhanmondi, Dhaka',
    coverImage: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70',
    totalRooms: 8,
    totalSeats: 24,
    occupiedSeats: 22,
    monthlyRevenue: 143000,
    isActive: true,
    isVerified: true,
  },
  {
    id: 'prop-2',
    title: 'Mirpur Executive Bachelor Mess',
    type: 'Mess',
    gender: 'Male',
    address: 'Plot 42, Block D, Section 2',
    area: 'Mirpur, Dhaka',
    coverImage: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=500&q=70',
    totalRooms: 5,
    totalSeats: 14,
    occupiedSeats: 12,
    monthlyRevenue: 84000,
    isActive: true,
    isVerified: true,
  },
  {
    id: 'prop-3',
    title: 'Bashundhara Student Residence',
    type: 'Hostel',
    gender: 'Female',
    address: 'Road 4, Block C',
    area: 'Bashundhara R/A, Dhaka',
    coverImage: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=500&q=70',
    totalRooms: 6,
    totalSeats: 16,
    occupiedSeats: 14,
    monthlyRevenue: 98000,
    isActive: true,
    isVerified: true,
  },
  {
    id: 'prop-4',
    title: 'Uttara Lakeview 3-BHK Flat',
    type: 'Apartment',
    gender: 'Family',
    address: 'Sector 7, Road 12',
    area: 'Uttara, Dhaka',
    coverImage: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=500&q=70',
    totalRooms: 3,
    totalSeats: 3,
    occupiedSeats: 3,
    monthlyRevenue: 38000,
    isActive: true,
    isVerified: true,
  },
];

export const OwnerPropertiesPage: React.FC = () => {
  const [properties, setProperties] = React.useState(MOCK_PROPERTIES);

  const toggleActive = (id: string) => {
    setProperties((prev) =>
      prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
    );
    toast.success('Property listing status updated.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Properties Portfolio</h1>
          <p className="text-slate-500 mt-1">
            Manage your buildings, rooms, seat vacancies, and pricing rules.
          </p>
        </div>
        <Link to="/portal/owner/properties/new">
          <Button variant="primary" size="md">
            <PlusCircle className="h-4 w-4" /> Add New Property
          </Button>
        </Link>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {properties.map((p) => {
          const occupancyRate = Math.round((p.occupiedSeats / p.totalSeats) * 100);
          return (
            <Card key={p.id} className="overflow-hidden hover:border-teal-200 transition-all">
              <div className="relative h-48 bg-slate-100 overflow-hidden">
                <img
                  src={p.coverImage}
                  alt={p.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 flex gap-2">
                  <Badge variant="teal">{p.type}</Badge>
                  <Badge variant={p.gender === 'Female' ? 'danger' : p.gender === 'Male' ? 'info' : 'neutral'}>
                    {p.gender}
                  </Badge>
                  {p.isVerified && (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </Badge>
                  )}
                </div>
                <div className="absolute top-3 right-3">
                  <span
                    className={`px-2.5 py-1 text-xs font-semibold rounded-full backdrop-blur ${
                      p.isActive
                        ? 'bg-emerald-600/90 text-white'
                        : 'bg-slate-700/90 text-slate-200'
                    }`}
                  >
                    {p.isActive ? 'Active' : 'Hidden'}
                  </span>
                </div>
              </div>

              <CardBody className="py-5 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-800 text-lg hover:text-teal-700 transition-colors">
                    {p.title}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                    {p.address}, {p.area}
                  </p>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-3 bg-slate-50/80 rounded-xl p-3 border border-slate-100 text-center">
                  <div>
                    <span className="text-xs text-slate-400 block">Rooms</span>
                    <span className="font-bold text-slate-800 text-sm mt-0.5">{p.totalRooms} Rooms</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Capacity</span>
                    <span className="font-bold text-slate-800 text-sm mt-0.5">
                      {p.occupiedSeats}/{p.totalSeats} Beds
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 block">Monthly Est.</span>
                    <span className="font-bold text-teal-700 text-sm mt-0.5">
                      ৳{(p.monthlyRevenue / 1000).toFixed(0)}k
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500">Occupancy</span>
                    <span className="font-bold text-teal-700">{occupancyRate}%</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="bg-teal-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${occupancyRate}%` }}
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                  <div className="flex gap-2">
                    <Link to={`/property/${p.id}`}>
                      <Button variant="ghost" size="sm">
                        <Eye className="h-4 w-4" /> View Public
                      </Button>
                    </Link>
                    <Link to="/portal/owner/allocations">
                      <Button variant="outline" size="sm">
                        <BedDouble className="h-4 w-4" /> Unit Matrix
                      </Button>
                    </Link>
                  </div>
                  <button
                    onClick={() => toggleActive(p.id)}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 underline"
                  >
                    {p.isActive ? 'Pause Listing' : 'Make Active'}
                  </button>
                </div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

