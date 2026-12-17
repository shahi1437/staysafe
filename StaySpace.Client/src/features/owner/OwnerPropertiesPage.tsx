import React from 'react';
import { useTr } from '../../lib/tr';
import { Link, useSearchParams } from 'react-router-dom';
import { errorText, postData } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';
import { printToLet } from '../../lib/toLetPoster';
import { FreshnessNote } from '../properties/ReportListing';
import {
  Building2,
  PlusCircle,
  MapPin,
  BedDouble,
  DoorOpen,
  DollarSign,
  Eye,
  QrCode,
  Pencil,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import toast from 'react-hot-toast';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';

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
  isApproved: boolean;
  lastConfirmedAt?: string;
  isVerified: boolean;
  needsPin: boolean;
}

export const OwnerPropertiesPage: React.FC = () => {
  const tr = useTr();
  const { user } = useAuthStore();
  const isBn = useI18nStore((st) => st.lang) === 'bn';
  // The reminder links here with the home it is about.
  const askedId = useSearchParams()[0].get('confirm');
  const [properties, setProperties] = React.useState<OwnerProperty[]>([]);
  const [loading, setLoading] = React.useState(true);

  const fetchProperties = React.useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await apiClient.get(`/client/properties/owner/${user.id}`);
      const rawList = res.data?.data ?? res.data ?? [];
      const mapped: OwnerProperty[] = rawList.map((p: any) => {
        const rooms = p.rooms || [];
        let totalSeats = 0;
        let occupiedSeats = 0;
        let revenue = 0;

        rooms.forEach((r: any) => {
          (r.seats || []).forEach((s: any) => {
            totalSeats++;
            if (s.status === 2 || s.status === 'Occupied') {
              occupiedSeats++;
              revenue += (s.seatRent || p.baseRent || 0);
            }
          });
        });

        if (totalSeats === 0) {
          totalSeats = p.totalSeatCount || p.rooms?.length || 4;
          occupiedSeats = Math.max(0, totalSeats - (p.availableSeatCount ?? 1));
          revenue = occupiedSeats * (p.baseRent || 6000);
        }

        return {
          id: p.id,
          title: p.title,
          type: typeof p.propertyType === 'string' ? p.propertyType : 'Hostel',
          gender: typeof p.genderTarget === 'string' ? p.genderTarget : 'Male',
          address: p.address || 'Dhaka',
          area: p.area || 'Dhaka',
          coverImage:
            resolveMediaUrl(p.coverImageUrl) ||
            'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=500&q=70',
          totalRooms: rooms.length > 0 ? rooms.length : (p.totalRooms || 4),
          totalSeats: totalSeats,
          occupiedSeats: occupiedSeats,
          monthlyRevenue: revenue > 0 ? revenue : (p.baseRent * Math.max(1, occupiedSeats)),
          isActive: p.isActive ?? true,
          isApproved: p.isApproved ?? false,
          lastConfirmedAt: p.lastConfirmedAt,
          isVerified: p.isVerified ?? true,
          needsPin: Boolean(p.isApproximateLocation),
        };
      });
      setProperties(mapped);
    } catch (err) {
      console.error('Failed to load owner properties', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  React.useEffect(() => {
    fetchProperties();
  }, [fetchProperties]);

  const confirmAvailable = async (id: string) => {
    try {
      await postData(`/client/listing-trust/${id}/still-available`);
      toast.success(isBn ? 'ধন্যবাদ, বিজ্ঞাপন চালু আছে।' : 'Thank you, the listing stays public.');
      setProperties((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: true, lastConfirmedAt: new Date().toISOString() } : p)));
    } catch (err) {
      toast.error(errorText(err, isBn));
    }
  };

  const toggleActive = async (id: string) => {
    if (!user?.id) return;
    try {
      await apiClient.patch(`/client/properties/${id}/toggle-status?ownerId=${user.id}`);
      toast.success(tr("Property listing visibility updated."));
      setProperties((prev) =>
        prev.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p))
      );
    } catch (err) {
      toast.error(tr("Failed to toggle property visibility."));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">{tr("My Properties Portfolio")}</h1>
          <p className="text-slate-500 mt-1">
            {tr("Real-time accommodation units, room allocations, and rental revenues.")}
          </p>
        </div>
        <Link to="/portal/owner/properties/new">
          <Button variant="primary" size="md">
            <PlusCircle className="h-4 w-4" /> {' '}{tr("Add New Property")}
          </Button>
        </Link>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-8 w-8 text-teal-600 animate-spin mb-3" />
          <p className="text-slate-500 font-medium">{tr("Loading property portfolio...")}</p>
        </div>
      ) : properties.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center px-4">
          <Building2 className="h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-lg font-bold text-slate-700">{tr("No Properties Listed Yet")}</h3>
          <p className="text-slate-500 max-w-sm mt-1 mb-6 text-sm">
            {tr("Start expanding your rental business. List your flat, room, sublet, hostel, or mess on StaySpace.")}
          </p>
          <Link to="/portal/owner/properties/new">
            <Button variant="primary">{tr("Add Your First Property")}</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {properties.map((p) => {
            const occupancyRate = p.totalSeats > 0 ? Math.round((p.occupiedSeats / p.totalSeats) * 100) : 0;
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
                    {p.isVerified || p.isApproved ? (
                      <Badge variant="success">
                        <CheckCircle2 className="h-3 w-3" /> {p.isVerified ? tr("Verified") : tr("Approved")}
                      </Badge>
                    ) : (
                      <Badge variant="warning">{tr("Pending Moderation")}</Badge>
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
                      {p.isActive ? tr("Active") : tr("Hidden")}
                    </span>
                  </div>
                </div>

                <CardBody className="space-y-4">
                  <div>
                    <h3 className="text-lg font-bold text-slate-800 hover:text-teal-700 transition-colors">
                      {p.title}
                    </h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                      <MapPin className="h-3 w-3 text-teal-600" />
                      {p.address}, {p.area}
                    </p>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100 text-center">
                    <div>
                      <p className="text-xs text-slate-400">{tr("Total Rooms")}</p>
                      <p className="text-base font-bold text-slate-800 mt-0.5">{p.totalRooms}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{tr("Total Beds")}</p>
                      <p className="text-base font-bold text-slate-800 mt-0.5">{p.totalSeats}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">{tr("Occupancy")}</p>
                      <p className="text-base font-bold text-teal-700 mt-0.5">{occupancyRate}%</p>
                    </div>
                  </div>

                  {/* Revenue Bar */}
                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                    <span>
                      {tr("Occupied:")}{' '} <strong className="text-slate-800">{p.occupiedSeats}</strong> / {p.totalSeats} {' '}{tr("seats")}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      ৳{p.monthlyRevenue.toLocaleString()} /mo estimated
                    </span>
                  </div>

                  {/* Progress */}
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-teal-600 h-2 rounded-full transition-all duration-500"
                      style={{ width: `${occupancyRate}%` }}
                    />
                  </div>

                  {p.needsPin && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3">
                      <p className="text-sm font-medium text-slate-800">{isBn ? 'ম্যাপে বাসাটি আনুমানিক জায়গায় আছে' : 'The map shows only a rough place'}</p>
                      <Link to={`/portal/owner/properties/${p.id}/edit`} className="text-sm font-bold text-teal-700 hover:underline">
                        {isBn ? 'ঠিক জায়গায় পিন দিন' : 'Put the pin'}
                      </Link>
                    </div>
                  )}

                  {p.isApproved && p.occupiedSeats < p.totalSeats && (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                        askedId === p.id ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      {p.lastConfirmedAt ? (
                        <FreshnessNote confirmedAt={p.lastConfirmedAt} />
                      ) : (
                        <p className="text-sm font-medium text-slate-700">{isBn ? 'বাসাটি কি এখনো খালি?' : 'Is it still available?'}</p>
                      )}
                      <Button size="sm" variant="primary" onClick={() => confirmAvailable(p.id)}>
                        {isBn ? 'হ্যাঁ, খালি আছে' : 'Yes, still available'}
                      </Button>
                    </div>
                  )}

                  {p.isApproved && (
                    <Button variant="outline" size="sm" className="w-full" onClick={() => void printToLet(p)}>
                      <QrCode className="h-4 w-4" /> {isBn ? 'গেটের জন্য QR টু-লেট' : 'QR to-let for the gate'}
                    </Button>
                  )}

                  {/* Action Buttons */}
                  <div className="pt-2 flex items-center justify-between gap-2 border-t border-slate-100">
                    <Link to={`/property/${p.id}`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        <Eye className="h-4 w-4" /> {' '}{tr("Preview")}
                      </Button>
                    </Link>
                    <Link to={`/portal/owner/properties/${p.id}/edit`} className="flex-1">
                      <Button variant="outline" size="sm" className="w-full">
                        <Pencil className="h-4 w-4" /> {' '}{tr("Edit")}
                      </Button>
                    </Link>
                    <Link to="/portal/owner/allocations" className="flex-1">
                      <Button variant="ghost" size="sm" className="w-full">
                        <DoorOpen className="h-4 w-4" /> {' '}{tr("Units")}
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleActive(p.id)}
                      className={p.isActive ? 'text-slate-500' : 'text-emerald-600'}
                    >
                      {p.isActive ? tr("Hide") : tr("Activate")}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
