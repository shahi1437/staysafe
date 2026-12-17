import React from 'react';
import { useTr } from '../../lib/tr';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MapPin, Wifi, Zap, Wind, ShieldCheck, Car, Tv, ChefHat,
  BedDouble, Bath, DoorOpen, CheckCircle2, ArrowLeft, Share2, Heart,
  Phone, MessageSquare, Sparkles, Star, Mail, Send, Calculator,
} from 'lucide-react';
import { getPropertyDetails } from '../search/services/searchApi';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import { readOfflineListing } from '../../lib/offlineListings';
import { isOfflineError } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';
import { FirstMonthCost, HomeActions } from './HomeActions';
import { RealitySummary } from '../living/HomeRecords';
import { HomeFacts } from '../living/HomeFacts';
import { FreshnessNote, ReportListing } from './ReportListing';
import { ListingInsightNote, VisitBooking, useListingInsight } from './ListingExtras';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../store/authStore';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';
import type { PropertyReviewsSummary, Seat } from '../../types/property.types';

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
  const tr = useTr();
  const lang = useI18nStore((st) => st.lang);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();
  const [selectedSeat, setSelectedSeat] = React.useState<Seat | null>(null);
  const [bookingOpen, setBookingOpen] = React.useState(false);
  const [activeImage, setActiveImage] = React.useState(0);
  const [moveInDate, setMoveInDate] = React.useState(() =>
    new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10),
  );
  const [notes, setNotes] = React.useState('');
  const [submittingBooking, setSubmittingBooking] = React.useState(false);
  const [isFavorited, setIsFavorited] = React.useState(false);
  const [reviewsSummary, setReviewsSummary] = React.useState<PropertyReviewsSummary | null>(null);
  const [reviewRating, setReviewRating] = React.useState(5);
  const [reviewComment, setReviewComment] = React.useState('');
  const [submittingReview, setSubmittingReview] = React.useState(false);

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: () =>
      getPropertyDetails(id!).catch((error) => {
        const saved = isOfflineError(error) ? readOfflineListing(id!) : undefined;
        if (saved) return saved;
        throw error;
      }),
    enabled: !!id,
  });
  const { data: insight } = useListingInsight(id);
  usePageMeta(
    property ? property.title : 'Property',
    property ? `${property.area}, ${property.city}. ৳${property.baseRent.toLocaleString()} / মাস. ${property.description ?? ''}`.slice(0, 160) : '',
  );

  const loadEngagementData = React.useCallback(async () => {
    if (!id) return;
    try {
      const revRes = await apiClient.get(`/client/engagement/reviews/property/${id}`);
      setReviewsSummary(revRes.data?.data ?? revRes.data);
    } catch { }
    if (isAuthenticated && (user?.role === 'Seeker' || user?.role === 'Tenant' || user?.role === 'SuperAdmin')) {
      try {
        const favRes = await apiClient.get('/client/engagement/favorites/ids');
        const favIds: string[] = favRes.data?.data ?? favRes.data ?? [];
        setIsFavorited(favIds.includes(id));
      } catch { }
    }
  }, [id, isAuthenticated, user?.role]);

  React.useEffect(() => {
    loadEngagementData();
  }, [loadEngagementData]);

  React.useEffect(() => {
    if (!isLoading && property && typeof window !== 'undefined' && window.location.hash === '#reviews') {
      const el = document.getElementById('reviews');
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
      }
    }
  }, [isLoading, property]);

  const canBook = !isAuthenticated || user?.role === 'Seeker' || user?.role === 'Tenant';

  const handleToggleFavorite = async () => {
    if (!isAuthenticated) {
      toast.error(tr("Please sign in as a Seeker or Tenant to save favorite listings."));
      navigate('/login');
      return;
    }
    if (!canBook) {
      toast.error(tr("Only Seeker or Tenant accounts can bookmark listings."));
      return;
    }
    if (!property) return;
    try {
      const res = await apiClient.post(`/client/engagement/favorites/${property.id}/toggle`);
      const nextFav = Boolean(res.data?.data?.isFavorited);
      setIsFavorited(nextFav);
      toast.success(nextFav ? tr("Saved to Favorites") : tr("Removed from Favorites"));
    } catch {
      toast.error(tr("Failed to update Favorites."));
    }
  };

  const handleShare = async () => {
    // The share address gives WhatsApp and Facebook a photo and title. It needs the server that also provides insights.
    const url = insight && id ? `${window.location.origin}/share/property/${id}` : window.location.href;
    if (navigator.share) {
      await navigator.share({ title: property?.title, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success(tr("Property link copied!"));
    } catch {
      toast(tr("Copy this page URL from your browser address bar."));
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      setSubmittingReview(true);
      await apiClient.post('/client/engagement/reviews', {
        propertyId: id,
        rating: reviewRating,
        comment: reviewComment,
      });
      toast.success(tr("Verified tenant review posted!"));
      setReviewComment('');
      await loadEngagementData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Only checked-in tenants can submit a rating."));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleBookNow = (seat?: Seat) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (!canBook) {
      toast.error(tr("Property Owners and Administrator accounts cannot book listings. Switch to a Seeker or Tenant account."));
      return;
    }
    if (seat) setSelectedSeat(seat);
    setBookingOpen(true);
  };

  const handleConfirmBooking = async () => {
    if (!user?.id) {
      navigate('/login');
      return;
    }
    if (!canBook) {
      toast.error(tr("Only Seeker or Tenant accounts can submit booking requests."));
      return;
    }
    if (!property) return;
    try {
      setSubmittingBooking(true);
      await apiClient.post('/client/bookings', {
        propertyId: property.id,
        roomId: selectedSeat ? undefined : property.rooms?.[0]?.id,
        seatId: selectedSeat?.id,
        moveInDate: new Date(moveInDate).toISOString(),
        notes: notes || 'Residential booking application via StaySpace.',
      });
      toast.success(tr("Booking application submitted!"));
      setBookingOpen(false);
      navigate('/portal/tenant/bookings');
    } catch (err: any) {
      const msg = err?.response?.data?.errors?.[0] || err?.response?.data?.message || 'Failed to submit booking application.';
      toast.error(msg);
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
        <p className="text-slate-600">{tr("Property not found.")}</p>
        <Button variant="ghost" onClick={() => navigate(-1)} className="mt-4">{tr("Go Back")}</Button>
      </div>
    );
  }

  const rawImages = property.images?.length > 0
    ? property.images.map((img: any) => (typeof img === 'string' ? img : img?.imageUrl)).filter(Boolean) as string[]
    : [];
  const images = rawImages.length > 0 ? rawImages : [property.coverImageUrl || PLACEHOLDER_IMG];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Back */}
      <button
        onClick={() => navigate(-1)}
        className="mb-6 flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> {' '}{tr("Back to results")}
      </button>

      {/* Image Gallery */}
      <div className="grid grid-cols-4 gap-3 h-80 rounded-2xl overflow-hidden mb-8">
        <div className="col-span-3 overflow-hidden">
          <ListingPhoto src={images[activeImage]} alt={property.title} smallWidth={640} className="h-full w-full object-cover" />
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
              <ListingPhoto src={img} alt="" className="h-full w-full object-cover" />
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
                  {property.isBoosted && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white">
                      <Sparkles className="h-3 w-3" /> {' '}{tr("Boosted Listing")}
                    </span>
                  )}
                  <Badge variant="teal">{property.propertyType}</Badge>
                  <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
                    {property.city}
                  </span>
                  <Badge variant={property.genderTarget === 'Female' ? 'danger' : property.genderTarget === 'Male' ? 'info' : 'neutral'}>
                    {property.genderTarget}
                  </Badge>
                  {property.isVerified && <Badge variant="success"><CheckCircle2 className="h-3 w-3" /> {' '}{tr("Verified")}</Badge>}
                  {property.isPoliceVerified && (
                    <span
                      title={
                        property.policeVerifiedAt
                          ? `Verified ${new Date(property.policeVerifiedAt).toLocaleDateString()}${property.policeVerificationExpiresAt ? ` · Valid until ${new Date(property.policeVerificationExpiresAt).toLocaleDateString()}` : ''}`
                          : tr("Police Verified Residence")
                      }
                      className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-700"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {tr("Police Verified")}
                      {property.policeVerificationExpiresAt && (
                        <span className="font-normal text-indigo-600">
                          {tr("(until")}{' '} {new Date(property.policeVerificationExpiresAt).toLocaleDateString()})
                        </span>
                      )}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl font-bold text-slate-800">{property.title}</h1>
                <div className="mt-2 flex items-center gap-1.5 text-slate-600 text-sm font-medium">
                  <MapPin className="h-4 w-4 text-teal-600 shrink-0" />
                  <span>
                    {property.houseHoldingNumber ? `Holding ${property.houseHoldingNumber}, ` : ''}
                    {property.address}, {property.area}, {property.city}
                  </span>
                </div>
              </div>
              <div className="flex gap-2">
                {canBook && (
                  <button
                    type="button"
                    onClick={handleToggleFavorite}
                    title={isFavorited ? tr("Remove from Favorites") : tr("Save to Favorites")}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                      isFavorited
                        ? 'border-rose-300 bg-rose-50 text-rose-600'
                        : 'border-slate-200 text-slate-500 hover:text-rose-500 hover:border-rose-200'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isFavorited ? 'fill-rose-500' : ''}`} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleShare}
                  title={tr("Share")}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-teal-600 hover:border-teal-200 transition-colors"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* About */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800 mb-3">{tr("About this Property")}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{property.description}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 text-xs">
              <div>
                <p className="text-slate-400">{tr("Flat / Unit Size")}</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {property.flatSizeSqFt ? `${property.flatSizeSqFt} sq ft` : tr("Standard")}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{tr("Rooms")}</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {property.roomCount || property.rooms?.length || 1} {' '}{tr("Rooms")}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{tr("Gas Bill / mo")}</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  ৳{(property.gasBill ?? 0).toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-slate-400">{tr("Water Bill / mo")}</p>
                <p className="font-semibold text-slate-800 mt-0.5">
                  ৳{(property.waterBill ?? 0).toLocaleString()}
                </p>
              </div>
            </div>

            {property.termsAndConditions && (
              <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 text-xs text-amber-900">
                <p className="font-semibold mb-1">{tr("House Rules & Terms")}</p>
                <p className="leading-relaxed whitespace-pre-line">{property.termsAndConditions}</p>
              </div>
            )}
          </div>

          {/* Amenities */}
          {property.amenities?.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-800 mb-4">{tr("Amenities")}</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {property.amenities.map((amenity: any, idx: number) => {
                  const name = typeof amenity === 'string' ? amenity : amenity?.name;
                  if (!name) return null;
                  const Icon = AMENITY_ICONS[name] ?? CheckCircle2;
                  return (
                    <div key={amenity?.id || `${name}-${idx}`} className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                      <Icon className="h-4 w-4 text-teal-600" />
                      {name}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <HomeFacts propertyId={property.id} />
          <RealitySummary homeId={property.id} isBn={lang === 'bn'} />

          {/* Rooms & Seats */}
          {property.rooms?.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold text-slate-800 mb-4">{tr("Room & Seat Availability")}</h2>
              <div className="space-y-4">
                {property.rooms.map((room: any) => (
                  <div key={room.id} className="rounded-2xl border border-slate-100 overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-100">
                      <div className="flex items-center gap-3">
                        <DoorOpen className="h-4 w-4 text-teal-600" />
                        <div>
                          <p className="font-semibold text-slate-800 text-sm">{tr("Room")}{' '} {room.roomNumber}</p>
                          <p className="text-xs text-slate-500">{tr("Floor")}{' '} {room.floorNumber} · {room.rentalTarget}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        {room.attachedBath && <span className="flex items-center gap-1"><Bath className="h-3 w-3" /> {' '}{tr("Attached Bath")}</span>}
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
                          {tr("Book this Room")}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <VisitBooking propertyId={property.id} canBook={canBook} />

          {/* Verified Tenant Ratings & Reviews (0-5 Stars, SRS FR-7) */}
          <div id="reviews" className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 scroll-mt-20">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-800">{tr("Verified Tenant Ratings & Reviews")}</h2>
                <p className="text-xs text-slate-500">
                  {tr("Average Score:")}{' '}
                  <strong className="text-amber-600">
                    {(reviewsSummary?.averageRating ?? property.averageRating ?? 0).toFixed(1)} / 5.0
                  </strong>{' '}
                  ({reviewsSummary?.reviewCount ?? property.reviewCount ?? 0} {' '}{tr("verified review(s))")}
                </p>
              </div>
              <div className="flex items-center gap-1 text-amber-500">
                <Star className="h-5 w-5 fill-amber-400" />
                <span className="text-xl font-extrabold text-slate-800">
                  {(reviewsSummary?.averageRating ?? property.averageRating ?? 0).toFixed(1)}
                </span>
              </div>
            </div>

            {reviewsSummary?.canReview ? (
              <form onSubmit={handleSubmitReview} className="space-y-3 rounded-xl bg-teal-50/70 border border-teal-100 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900">{tr("Your Verified Rating (0–5 Stars):")}</span>
                  <div className="flex gap-1.5">
                    {[0, 1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setReviewRating(starVal)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                          reviewRating === starVal
                            ? 'bg-amber-500 text-white border-amber-500'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-amber-300'
                        }`}
                      >
                        <span>{starVal}</span>
                        <Star className="h-3 w-3 fill-current" />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={tr("Share your living experience, landlord responsiveness, and utilities...")}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={submittingReview}>
                    <Send className="h-3.5 w-3.5" /> {submittingReview ? tr("Posting...") : tr("Post Verified Review")}
                  </Button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-slate-400 bg-slate-50 rounded-xl px-3 py-2">
                {isAuthenticated
                  ? tr("Rating submission is restricted exclusively to verified checked-in/former tenants of this property.")
                  : tr("Sign in as a verified tenant of this property to post a 0–5 star review.")}
              </p>
            )}

            <div className="space-y-3">
              {reviewsSummary?.reviews?.length ? (
                reviewsSummary.reviews.map((rev) => (
                  <div key={rev.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-800">{rev.reviewerName}</span>
                        {rev.isVerifiedTenant && <Badge variant="success">{tr("Verified Tenant")}</Badge>}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                        <span>{rev.rating} / 5</span>
                        <Star className="h-3.5 w-3.5 fill-current" />
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{rev.comment}</p>
                    <p className="text-[11px] text-slate-400">{new Date(rev.createdAt).toLocaleDateString()}</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400">{tr("No tenant reviews yet.")}</p>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar / Booking Card */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-slate-100 bg-white shadow-lg overflow-hidden">
            <div className="bg-teal-600 px-6 py-5 text-center">
              <p className="text-sm text-teal-100">{tr("Starting from")}</p>
              <p className="text-3xl font-extrabold text-white">৳{property.baseRent.toLocaleString()}</p>
              <p className="text-sm text-teal-100">{lang === 'bn' ? 'প্রতি মাসে' : '/month'}</p>
            </div>
            <div className="px-6 py-5 space-y-4">
              <ListingInsightNote insight={insight} rent={property.baseRent} />
              <FreshnessNote confirmedAt={property.lastConfirmedAt} />
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{tr("Type")}</span>
                <span className="font-medium text-slate-700">{property.propertyType}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{tr("For")}</span>
                <span className="font-medium text-slate-700">{property.genderTarget}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">{tr("Available Seats")}</span>
                <span className="font-semibold text-emerald-600">{property.availableSeatCount}</span>
              </div>
              {property.ownerName && (
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">{tr("Host / Owner")}</span>
                  <span className="font-medium text-slate-700">{property.ownerName}</span>
                </div>
              )}
              <Link
                to={`/budget?rent=${property.baseRent}&gas=${property.gasBill ?? 0}&water=${property.waterBill ?? 0}`}
                className="flex items-center justify-center gap-1.5 text-sm font-semibold text-teal-700 hover:underline"
              >
                <Calculator className="h-4 w-4" /> {' '}{tr("Calculate total monthly cost")}
              </Link>
              <FirstMonthCost rent={property.baseRent} gas={property.gasBill} water={property.waterBill} />
              <HomeActions propertyId={property.id} videoUrl={property.videoUrl} />
              <hr className="border-slate-100" />
              {canBook ? (
                <div className="space-y-2.5">
                  <Button className="w-full" size="lg" onClick={() => handleBookNow()}>
                    {tr("Book / Enquire Now")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={async () => {
                      if (!isAuthenticated) {
                        toast(tr("Please sign in to chat with the landlord safely."));
                        navigate('/login');
                        return;
                      }
                      try {
                        const res = await apiClient.post('/client/chat/conversations', {
                          propertyId: property.id,
                          initialMessage: `Hi, I am interested in ${property.title}. Is it currently available?`,
                        });
                        const conv = res.data?.data ?? res.data;
                        navigate(conv?.id ? `/portal/tenant/messages?conv=${conv.id}` : '/portal/tenant/messages');
                      } catch (err: any) {
                        toast.error(err?.response?.data?.message || tr("Could not open chat."));
                      }
                    }}
                  >
                    <MessageSquare className="h-4 w-4 text-teal-600" /> {' '}{tr("Message Owner (Privacy Chat)")}
                  </Button>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 font-medium text-center">
                  {tr("Signed in as")}{' '} <strong>{user?.role}</strong>{tr(". Booking is strictly reserved for Seeker or Tenant accounts.")}
                </div>
              )}
              <div className="grid grid-cols-3 gap-2">
                {property.ownerPhone ? (
                  <>
                    <a
                      href={`tel:${property.ownerPhone}`}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5" /> {' '}{tr("Call")}
                    </a>
                    <a
                      href={`sms:${property.ownerPhone}`}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> {' '}{tr("SMS")}
                    </a>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        toast(tr("Sign in to call host directly."));
                        navigate('/login');
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                    >
                      <Phone className="h-3.5 w-3.5" /> {' '}{tr("Call")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookNow()}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> {' '}{tr("Enquiry")}
                    </button>
                  </>
                )}
                {property.ownerEmail ? (
                  <a
                    href={`mailto:${property.ownerEmail}?subject=${encodeURIComponent(`Enquiry: ${property.title}`)}`}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5" /> {' '}{tr("Email")}
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleBookNow()}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2.5 text-xs font-medium text-slate-600 hover:border-teal-300 hover:text-teal-700 transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5" /> {' '}{tr("Email")}
                  </button>
                )}
              </div>
              <ReportListing propertyId={property.id} />
            </div>
          </div>
        </div>
      </div>

      {/* Booking Modal */}
      <Modal isOpen={bookingOpen} onClose={() => setBookingOpen(false)} title={tr("Confirm Booking Request")} size="md">
        <div className="px-6 py-6 space-y-5">
          <div className="rounded-xl bg-teal-50 border border-teal-100 p-4">
            <p className="font-semibold text-slate-800">{property.title}</p>
            {selectedSeat && (
              <p className="text-sm text-teal-700 mt-1">{tr("Seat:")}{' '} {selectedSeat.seatLabel} · ৳{selectedSeat.seatRent.toLocaleString()}/month</p>
            )}
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">{tr("Preferred Move-in Date")}</label>
            <input
              type="date"
              value={moveInDate}
              onChange={(e) => setMoveInDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1.5">{tr("Message to Owner (Optional)")}</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              placeholder={tr("Introduce yourself, household or occupation details, and preferred move-in dates...")}
            />
          </div>
          <div className="rounded-xl bg-amber-50 border border-amber-100 px-4 py-3 text-sm text-amber-700">
            {tr("A booking fee / advance deposit will be confirmed after the owner approves your request.")}
          </div>
          <Button
            className="w-full"
            size="lg"
            disabled={submittingBooking}
            onClick={handleConfirmBooking}
          >
            {submittingBooking ? tr("Submitting...") : tr("Submit Booking Request")}
          </Button>
        </div>
      </Modal>
    </div>
  );
};

