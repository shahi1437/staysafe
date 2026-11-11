import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MapPin, Wifi, Zap, Wind, ShieldCheck, Car, Tv, ChefHat,
  BedDouble, Bath, DoorOpen, CheckCircle2, ArrowLeft, Share2, Heart,
  Phone, MessageSquare,
} from 'lucide-react';
import { getPropertyDetails } from '../search/services/searchApi';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../store/authStore';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';
import type { Seat } from '../../types/property.types';

const AMENITY_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  WiFi: Wifi,
  Generator: Zap,
  AC: Wind,
  CCTV: ShieldCheck,
  Parking: Car,
  Tv: Tv,
  Meal: ChefHat,
};

const SeatStatusColor: Record<string, string> = {
  Available: 'bg-emerald-100 border-emerald-300 text-emerald-700',
  Reserved: 'bg-amber-100 border-amber-300 text-amber-700',
  Occupied: 'bg-slate-100 border-slate-300 text-slate-500',
  Maintenance: 'bg-rose-100 border-rose-300 text-rose-500',
};

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=800&q=70';

export const PropertyDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const [selectedSeat, setSelectedSeat] = React.useState<Seat | null>(null);
  const [bookingOpen, setBookingOpen] = React.useState(false);
  const [activeImage, setActiveImage] = React.useState(0);
  const [moveInDate, setMoveInDate] = React.useState('2026-12-01');
  const [notes, setNotes] = React.useState('');
  const [submittingBooking, setSubmittingBooking] = React.useState(false);

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: () => getPropertyDetails(id!),
    enabled: !!id,
  });

  const handleBookNow = (seat?: Seat) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (seat) setSelectedSeat(seat);
    setBookingOpen(true);
  };

  const handleConfirmBooking = async () => {
    if (!user?.id) {
      navigate('/login');
      return;
    }
    if (!property) return;
    try {
      setSubmittingBooking(true);
      await apiClient.post(`/client/bookings?seekerId=${user.id}`, {
        propertyId: property.id,
        roomId: selectedSeat ? undefined : property.rooms?.[0]?.id,
        seatId: selectedSeat?.id,
        moveInDate: new Date(moveInDate).toISOString(),
        notes: notes || 'Student accommodation booking application via StaySpace.',
      });
      toast.success('Booking application submitted and saved to Supabase!');
      setBookingOpen(false);
      navigate('/portal/tenant/bookings');
    } catch (err) {
      toast.error('Failed to submit booking application.');
    } finally {
      setSubmittingBooking(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-12 animate-pulse">
        <div className="h-80 rounded-2xl bg-slate-100 mb-6" />
        <div className="h-8 w-96 bg-slate-100 rounded mb-4" />
        <div className="h-4 w-64 bg-slate-100 rounded" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-slate-600">Property not found.</p>
        <Button variant="ghost" onClick={() => navigate(-1)} className="mt-4">Go Back</Button>
      </div>
    );
  }

  const images = property.images?.length > 0
    ? property.images.map((img: { imageUrl: string }) => img.imageUrl)
    : [PLACEHOLDER_IMG];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Back */}
      <button
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to results
      </button>

      {/* Image Gallery */}
      <div className="grid grid-cols-4 gap-3 h-80 rounded-2xl overflow-hidden mb-8">
        <div className="col-span-3 overflow-hidden">
          <img
            src={images[activeImage]}
            alt={property.title}
            className="h-full w-full object-cover"
            onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
          />
        </div>
        <div className="col-span-1 flex flex-col gap-3 overflow-hidden">
          {images.slice(0, 3).map((img: string, i: number) => (
            <div
              key={i}
              onClick={() => setActiveImage(i)}
              className={`flex-1 overflow-hidden rounded-xl cursor-pointer ring-2 transition-all ${
                activeImage === i ? 'ring-teal-500' : 'ring-transparent hover:ring-teal-300'
              }`}
            >
              <img src={img} alt="" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Info */}
        <div className="lg:col-span-2 space-y-8">
          {/* Header */}
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap gap-2 mb-2">
                  <Badge variant="teal">{property.propertyType}</Badge>
                  <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
                    {property.city}
                  </span>
                  <Badge variant={property.genderTarget === 'Female' ? 'danger' : property.genderTarget === 'Male' ? 'info' : 'neutral'}>
                    {property.genderTarget}
                  </Badge>
                  {property.isVerified && <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> Verified</Badge>}
                </div>
                <h1 className="text-2xl font-bold text-slate-800">{property.title}</h1>
                <div className="mt-2 flex items-center gap-1.5 text-slate-600 text-sm font-medium">
                  <MapPin className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>{property.address}, {property.area}, {property.city}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-rose-500 hover:border-rose-200 transition-colors">
                  <Heart className="h-4 w-4" />
                </button>
                <button className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-teal-600 hover:border-teal-200 transition-colors">
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* About */}
          <div>
            <h2 className="text-lg font-semibold text-slate-800 mb-3">About this Property</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{property.description}</p>
          </div>

          {/* Amenities */}
          {property.amenities?.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-800 mb-4">Amenities</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {property.amenities.map((amenity: any) => {
                  const Icon = AMENITY_ICONS[amenity.name] ?? CheckCircle2;
                  return (
                    <div key={amenity.id} className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                      <Icon className="h-4 w-4 text-teal-600" />
                      {amenity.name}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Rooms & Seats */}
          {property.rooms?.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-800 mb-4">Room & Seat Availability</h2>
              <div className="space-y-4">
                {property.rooms.map((room: any) => (
                  <div key={room.id} className="rounded-2xl border border-slate-100 overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <DoorOpen className="h-4 w-4 text-teal-600" />
                        <div>
                          <p className="font-semibold text-slate-800 text-sm">Room {room.roomNumber}</p>
                          <p className="text-xs text-slate-500">Floor {room.floorNumber} · {room.rentalTarget}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        {room.attachedBath && <span className="flex items-center gap-1"><Bath className="h-3 w-3" /> Attached Bath</span>}
                        <span className="font-semibold text-teal-700 text-sm">৳{room.baseRent.toLocaleString()}/mo</span>
                      </div>
                    </div>
                    {room.seats?.length > 0 && (
                      <div className="p-5 grid grid-cols-3 sm:grid-cols-4 gap-3">
                        {room.seats.map((seat: Seat) => (
                          <button
                            key={seat.id}
                            disabled={seat.status !== 'Available'}
                            onClick={() => handleBookNow(seat)}
                            className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-xs font-medium transition-all ${
                              SeatStatusColor[seat.status]
                            } ${seat.status === 'Available' ? 'hover:shadow-md hover:scale-105 cursor-pointer' : 'cursor-not-allowed'}`}
                          >
                            <BedDouble className="h-5 w-5" />
                            <span>{seat.seatLabel}</span>
                            {seat.status === 'Available' && <span>৳{seat.seatRent.toLocaleString()}</span>}
                            <span className="opacity-70">{seat.status}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {room.rentalTarget !== 'PerSeat' && (
                      <div className="px-5 pb-4">
                        <Button
                          size="sm"
                          onClick={() => handleBookNow()}
                          disabled={false}
                        >
                          Book this Room
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar / Booking Card */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-100 bg-white shadow-lg overflow-hidden">
            <div className="bg-teal-600 px-6 py-5 text-center">
              <p className="text-sm text-teal-100">Starting from</p>
              <p className="text-3xl font-extrabold text-white">৳{property.baseRent.toLocaleString()}</p>
              <p className="text-sm text-teal-200">/month</p>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Type</span>
                <span className="font-medium text-slate-700">{property.propertyType}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">For</span>
                <span className="font-medium text-slate-700">{property.genderTarget}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Available Seats</span>
                <span className="font-semibold text-emerald-600">{property.availableSeatCount}</span>
              </div>
              <hr className="border-slate-100" />
              <Button className="w-full" size="lg" onClick={() => handleBookNow()}>
                Book / Enquire Now
              </Button>
              <div className="flex gap-2">
                <button className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors">
                  <Phone className="h-4 w-4" /> Call
                </button>
                <button className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-sm text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors">
                  <MessageSquare className="h-4 w-4" /> Message
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <Modal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} title="Confirm Booking Request" size="md">
        <div className="px-6 py-6 space-y-5">
          <div className="rounded-xl bg-teal-50 border border-teal-100 p-4">
            <p className="font-semibold text-slate-800">{property.title}</p>
            {selectedSeat && (
              <p className="text-sm text-teal-700 mt-1">Seat: {selectedSeat.seatLabel} · ৳{selectedSeat.seatRent.toLocaleString()}/month</p>
            )}
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">Preferred Move-in Date</label>
            <input
              type="date"
              value={moveInDate}
              onChange={(e) => setMoveInDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">Message to Owner (Optional)</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              placeholder="Introduce yourself, student ID, university name..."
            />
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-sm text-amber-700">
            A booking fee / advance deposit will be confirmed after the owner approves your request.
          </div>
          <Button
            className="w-full"
            size="lg"
            disabled={submittingBooking}
            onClick={handleConfirmBooking}
          >
            {submittingBooking ? 'Submitting to Supabase...' : 'Submit Booking Request'}
          </Button>
        </div>
      </Modal>
    </div>
  );
};

