import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  BedDouble,
  Sparkles,
  Heart,
  Star,
  ShieldCheck,
} from 'lucide-react';
import { Badge } from '../../../components/ui/Badge';
import { resolveMediaUrl } from '../../../lib/apiClient';
import { cn } from '../../../lib/cn';
import type { PropertySearchResult } from '../../../types/property.types';

const FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600&q=70',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600&q=70',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&q=70',
  'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=600&q=70',
  'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=600&q=70',
  'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&q=70',
];

function getFallbackImage(propertyId: string): string {
  let hash = 0;
  for (let i = 0; i < propertyId.length; i++) {
    hash = (hash * 31 + propertyId.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_IMAGES[hash % FALLBACK_IMAGES.length];
}

export interface PropertyCardProps {
  property: PropertySearchResult;
  compact?: boolean;
  isFavorited: boolean;
  isHighlighted: boolean;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onToggleFavorite: (e: React.MouseEvent, propertyId: string) => void;
}

export const PropertyCard: React.FC<PropertyCardProps> = ({
  property,
  compact = false,
  isFavorited,
  isHighlighted,
  onMouseEnter,
  onMouseLeave,
  onToggleFavorite,
}) => {
  const navigate = useNavigate();

  if (compact) {
    return (
      <div
        onClick={() => navigate(`/property/${property.id}`)}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={cn(
          'group cursor-pointer overflow-hidden rounded-2xl bg-white border p-3 transition-all duration-150 flex gap-3.5',
          isHighlighted
            ? 'border-teal-600 ring-2 ring-teal-500/30 shadow-md'
            : property.isBoosted
            ? 'border-amber-300 shadow-2xs hover:shadow-md'
            : 'border-slate-200/80 shadow-2xs hover:border-teal-300 hover:shadow-md',
        )}
      >
        <div className="relative h-28 w-28 sm:w-32 shrink-0 overflow-hidden rounded-xl bg-slate-100">
          <img
            src={resolveMediaUrl(property.coverImageUrl) ?? getFallbackImage(property.id)}
            alt={property.title}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.dataset.fallbackApplied === '1') return;
              img.dataset.fallbackApplied = '1';
              img.src = getFallbackImage(property.id);
            }}
          />
          <button
            type="button"
            onClick={(e) => onToggleFavorite(e, property.id)}
            title={isFavorited ? 'Remove from Favorites' : 'Save to Favorites'}
            className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 backdrop-blur shadow cursor-pointer"
          >
            <Heart className={`h-3.5 w-3.5 ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`} />
          </button>
          {property.distanceKm != null && (
            <span className="absolute bottom-1.5 left-1.5 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
              {property.distanceKm} km away
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-between py-0.5">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                {property.isBoosted && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Sparkles className="h-2.5 w-2.5" /> Featured
                  </span>
                )}
                <Badge variant="teal">{property.propertyType}</Badge>
                {property.isSafetyVerified && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700"
                    title={
                      property.safetyVerifiedAt
                        ? `Safety Verified on ${new Date(property.safetyVerifiedAt).toLocaleDateString()}`
                        : 'Admin Safety Verified'
                    }
                  >
                    <ShieldCheck className="h-2.5 w-2.5" />
                    Safe {property.safetyScore ?? 0}/100
                  </span>
                )}
                {property.isVerified && (
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                )}
              </div>
              {(property.reviewCount ?? 0) > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 shrink-0">
                  <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                  {property.averageRating?.toFixed(1)}
                </span>
              )}
            </div>

            <h3 className="text-sm font-bold text-slate-800 truncate group-hover:text-teal-700 transition-colors">
              {property.title}
            </h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 truncate">
              <MapPin className="h-3 w-3 text-teal-600 shrink-0" />
              {property.area}, {property.city}
              {property.flatSizeSqFt ? ` · ${property.flatSizeSqFt} sq ft` : ''}
            </p>
          </div>

          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-base font-black text-teal-700">৳{property.baseRent.toLocaleString()}</span>
              <span className="text-[11px] text-slate-400">/mo</span>
            </div>
            <div className="flex items-center gap-2">
              {property.amenities?.slice(0, 2).map((a) => (
                <span key={a} className="hidden sm:inline-block rounded-full bg-slate-50 border border-slate-200/70 px-2 py-0.5 text-[10px] text-slate-500">
                  {a}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                <BedDouble className="h-3 w-3" /> {property.availableSeatCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => navigate(`/property/${property.id}`)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        'group cursor-pointer overflow-hidden rounded-2xl bg-white border shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200',
        isHighlighted
          ? 'border-teal-600 ring-2 ring-teal-500/30'
          : property.isBoosted
          ? 'border-amber-300 ring-1 ring-amber-200'
          : 'border-slate-100',
      )}
    >
      <div className="relative h-48 overflow-hidden bg-slate-100">
        <img
          src={resolveMediaUrl(property.coverImageUrl) ?? getFallbackImage(property.id)}
          alt={property.title}
          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => {
            const img = e.currentTarget;
            if (img.dataset.fallbackApplied === '1') return;
            img.dataset.fallbackApplied = '1';
            img.src = getFallbackImage(property.id);
          }}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pr-10">
          {property.isBoosted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-xs font-bold text-white shadow">
              <Sparkles className="h-3 w-3" /> Boosted
            </span>
          )}
          <Badge variant="teal">{property.propertyType}</Badge>
          <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
            {property.city}
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => onToggleFavorite(e, property.id)}
          title={isFavorited ? 'Remove from Favorites' : 'Save to Favorites'}
          className="absolute top-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 backdrop-blur shadow hover:scale-110 transition-transform"
        >
          <Heart className={`h-4 w-4 ${isFavorited ? 'fill-rose-500 text-rose-500' : 'text-slate-600'}`} />
        </button>
        {property.distanceKm != null && (
          <div className="absolute bottom-3 left-3 rounded-full bg-teal-600/95 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur shadow">
            {property.distanceKm} km away
          </div>
        )}
        {property.availableSeatCount > 0 && (
          <div className="absolute bottom-3 right-3 rounded-full bg-emerald-600/90 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
            {property.availableSeatCount} Open
          </div>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-slate-800 truncate group-hover:text-teal-700 transition-colors">
            {property.title}
          </h3>
          {(property.reviewCount ?? 0) > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 shrink-0">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {property.averageRating?.toFixed(1)}
            </span>
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="flex items-center gap-1 truncate">
            <MapPin className="h-3 w-3 shrink-0" />
            {property.area}, {property.city}
          </span>
          {property.flatSizeSqFt ? (
            <span className="shrink-0 font-medium text-slate-600">{property.flatSizeSqFt} sq ft</span>
          ) : null}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div>
            <span className="text-xl font-bold text-teal-700">৳{property.baseRent.toLocaleString()}</span>
            <span className="text-xs text-slate-400">/month</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <BedDouble className="h-3 w-3" />
            {property.availableSeatCount} available
          </div>
        </div>
      </div>
    </div>
  );
};
