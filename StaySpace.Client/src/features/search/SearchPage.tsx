import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  LocateFixed,
  BellPlus,
  Map as MapIcon,
  LayoutGrid,
  Mic,
  Gauge,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchStore } from '../../store/searchStore';
import { useI18nStore } from '../../store/i18nStore';
import { usePropertySearch } from './hooks/usePropertySearch';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { BANGLADESH_DIVISIONS, ALL_DIVISIONS, TOP_POPULAR_HUBS } from '../../data/bangladeshLocations';
import type { BDLocationSelection } from '../../data/bdLocationHierarchy';
import { BDLocationCascade } from './components/BDLocationCascade';
import { BANGLADESH_VIEW, InteractivePropertyMap } from './components/InteractivePropertyMap';
import { PropertyCard } from './components/PropertyCard';
import { searchProperties } from './services/searchApi';
import { isInside, type AreaPoints } from './components/MapExtras';
import type { AreaName } from '../../lib/areaNames';
import { findFirstPlace, kmBetween, locateErrorText, locateMe, placeAt, placeCredit, ROUGH_FIX_METRES, type GpsFix } from '../../lib/geoPlace';
import { CommutePicker } from './components/CommutePicker';
import { getData, postData } from '../../lib/apiHelpers';
import { extractSearchSlots } from '../../lib/nlu/queryParser';
import { useVoiceInput } from '../../lib/nlu/useVoiceInput';
import { useDataModeStore } from '../../store/dataModeStore';
import type { CommutePlace, CommuteResult } from '../../types/community.types';
import type { PropertySearchResult, PropertyType, RentalTarget, GenderTarget } from '../../types/property.types';
import { cn } from '../../lib/cn';

const PROPERTY_TYPES: { value: PropertyType; label: string; labelBn: string }[] = [
  { value: 'Apartment', label: 'Family Flats', labelBn: 'ফ্যামিলি ফ্ল্যাট' },
  { value: 'Room', label: 'Single Rooms', labelBn: 'সিঙ্গেল রুম' },
  { value: 'Sublet', label: 'Sublet / Studio', labelBn: 'সাবলেট / স্টুডিও' },
  { value: 'Mess', label: 'Shared Mess', labelBn: 'শেয়ার্ড মেস' },
  { value: 'Hostel', label: 'Hostels', labelBn: 'হোস্টেল' },
];

const RENTAL_TARGETS: { value: RentalTarget; label: string }[] = [
  { value: 'WholeFlat', label: 'Whole Flat' },
  { value: 'SingleRoom', label: 'Single Room' },
  { value: 'PerSeat', label: 'Per Seat / Bed' },
];

const GENDER_TARGETS: { value: GenderTarget; label: string }[] = [
  { value: 'Family', label: 'Family' },
  { value: 'Any', label: 'Any / Shared' },
  { value: 'Male', label: 'Male / Boys' },
  { value: 'Female', label: 'Female / Girls' },
];

const AMENITIES = ['WiFi', 'AC', 'Generator', 'Meal', 'CCTV', 'Lift', 'Attached Bath', 'Parking'];

export const SearchPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuthStore();
  const { lang } = useI18nStore();
  const isBn = lang === 'bn';

  const canSaveDiscovery = !isAuthenticated || user?.role === 'Seeker' || user?.role === 'Tenant';
  const { filter, setFilter, resetFilter } = useSearchStore();
  const { data, isLoading, isFetching, refetch } = usePropertySearch();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchInput, setSearchInput] = useState(filter.query ?? '');
  const [selectedDivision, setSelectedDivision] = useState<string>('All');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);

  // Map & Hierarchy UI states
  const { lowData, setLowData } = useDataModeStore();
  const [drawn, setDrawn] = useState<AreaPoints | null>(null);
  const [viewMode, setViewMode] = useState<'split' | 'grid'>(lowData ? 'grid' : 'split');
  const [mobileShowMap, setMobileShowMap] = useState(false);
  const [bdLocation, setBdLocation] = useState<BDLocationSelection>({});
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number; zoom: number }>({
    lat: filter.latitude ?? BANGLADESH_VIEW.lat,
    lng: filter.longitude ?? BANGLADESH_VIEW.lng,
    zoom: filter.latitude ? 13 : BANGLADESH_VIEW.zoom,
  });
  const [gps, setGps] = useState<GpsFix | null>(null);
  const isUserGps = gps != null && filter.latitude === gps.lat && filter.longitude === gps.lng;
  const [areasOnMap, setAreasOnMap] = useState<AreaName[]>([]);
  // Raised by every new place, so a slow lookup cannot move the map away from it.
  const placeRun = useRef(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // The destination counts only while the search is still centred on it.
  const [commuteTo, setCommuteTo] = useState<CommutePlace | null>(null);
  const destination =
    commuteTo && filter.latitude === commuteTo.latitude && filter.longitude === commuteTo.longitude ? commuteTo : null;

  useEffect(() => {
    const typeParam = searchParams.get('type') as PropertyType | null;
    const queryParam = searchParams.get('query');
    const updates: Partial<typeof filter> = {};
    if (typeParam && PROPERTY_TYPES.some((p) => p.value === typeParam) && filter.propertyType !== typeParam) {
      updates.propertyType = typeParam;
    }
    if (queryParam !== null && queryParam !== filter.query) {
      updates.query = queryParam;
      setSearchInput(queryParam);
    }
    if (Object.keys(updates).length > 0) {
      setFilter({ ...updates, pageNumber: 1 });
    }
  }, [searchParams, setFilter]);

  useEffect(() => {
    setSearchInput(filter.query ?? '');
  }, [filter.query]);

  useEffect(() => {
    if (filter.latitude != null && filter.longitude != null) {
      const { latitude: lat, longitude: lng } = filter;
      // Whoever set the place has already chosen the zoom.
      setMapCenter((c) => (c.lat === lat && c.lng === lng ? c : { lat, lng, zoom: 13 }));
    }
  }, [filter.latitude, filter.longitude]);

  useEffect(() => {
    if (!isAuthenticated || (user?.role !== 'Seeker' && user?.role !== 'Tenant')) {
      setFavoriteIds([]);
      return;
    }
    apiClient
      .get('/client/engagement/favorites/ids')
      .then((res) => setFavoriteIds(res.data?.data ?? res.data ?? []))
      .catch(() => {});
  }, [isAuthenticated, user?.role]);

  // Scroll card into view when user clicks a map pin
  useEffect(() => {
    if (!selectedId) return;
    const node = cardRefs.current[selectedId];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedId]);

  // Pan map to first matched city/area result when searching by text/Home hub without active GPS
  useEffect(() => {
    if (filter.latitude) return;
    if (!filter.query) {
      // Without a place in the search, jumping to one listing would hide the rest of the country.
      setMapCenter(BANGLADESH_VIEW);
      return;
    }
    if (!data?.items?.length) return;
    const firstWithGeo = data.items.find((p) => p.latitude != null && p.longitude != null);
    if (firstWithGeo?.latitude != null && firstWithGeo?.longitude != null) {
      setMapCenter({
        lat: firstWithGeo.latitude,
        lng: firstWithGeo.longitude,
        zoom: 12.2,
      });
    }
  }, [filter.query, filter.latitude, data?.items?.[0]?.id]);

  const handleToggleFavorite = async (e: React.MouseEvent, propertyId: string) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      toast.error(isBn ? 'পছন্দ করতে সাইন ইন করুন।' : 'Please sign in as a Seeker or Tenant to save favorite listings.');
      return;
    }
    if (!canSaveDiscovery) {
      toast.error(isBn ? 'কেবল সন্ধানী ও ভাড়াটিয়া পছন্দের তালিকা রাখতে পারবেন।' : 'Only Seeker or Tenant accounts can save Favorites.');
      return;
    }
    try {
      const res = await apiClient.post(`/client/engagement/favorites/${propertyId}/toggle`);
      const isFav = res.data?.data?.isFavorited;
      setFavoriteIds((prev) =>
        isFav ? [...new Set([...prev, propertyId])] : prev.filter((x) => x !== propertyId),
      );
      toast.success(isFav ? 'Added to Favorites' : 'Removed from Favorites');
    } catch {
      toast.error('Could not update favorites.');
    }
  };

  /** Searches around one exact spot and shows its streets. */
  const goTo = (lat: number, lng: number, radiusKm: number) => {
    placeRun.current++;
    setMapCenter({ lat, lng, zoom: 14.2 });
    setSearchInput('');
    setFilter({ latitude: lat, longitude: lng, radiusKm, query: undefined, sortBy: 'Nearest', pageNumber: 1 });
  };

  const handleNearMe = async () => {
    setLocating(true);
    try {
      const fix = await locateMe();
      setGps(fix);
      goTo(fix.lat, fix.lng, filter.radiusKm ?? 10);
      if (fix.accuracy > ROUGH_FIX_METRES) {
        toast(
          isBn
            ? 'এই ডিভাইসে আনুমানিক জায়গা পাওয়া গেছে। ম্যাপে “আপনি” পিনটি টেনে ঠিক জায়গায় বসান।'
            : 'This device only knows roughly where you are. Drag the “You” pin to the right place.',
          { duration: 8000 },
        );
      } else {
        toast.success(isBn ? 'আপনার কাছাকাছি আবাসন দেখানো হচ্ছে!' : 'GPS active — showing nearest homes!');
      }
    } catch (error) {
      toast.error(locateErrorText(error, isBn), { duration: 8000 });
    } finally {
      setLocating(false);
    }
  };

  const handleApplyBDHierarchy = (meta: {
    lat: number;
    lng: number;
    zoom: number;
    cityQuery?: string;
    areaQuery?: string;
    placeQueries?: string[];
    label: string;
  }) => {
    setMapCenter({ lat: meta.lat, lng: meta.lng, zoom: meta.zoom });
    const run = ++placeRun.current;
    if (meta.placeQueries?.length) {
      // The built-in list knows the middle of the district only; the map service knows the place itself.
      void findFirstPlace(meta.placeQueries).then((place) => {
        if (place && run === placeRun.current) goTo(place.latitude, place.longitude, 5);
      });
    }
    const radiusForZoom = meta.zoom >= 13.5 ? 10 : meta.zoom >= 11 ? 25 : 65;
    setSearchInput('');
    setFilter({
      query: undefined,
      city: undefined,
      area: undefined,
      latitude: meta.lat,
      longitude: meta.lng,
      radiusKm: radiusForZoom,
      sortBy: 'Nearest',
      pageNumber: 1,
    });
  };

  const handleSaveSearchAlert = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in as a Seeker or Tenant to save a nearby alert.');
      return;
    }
    if (!canSaveDiscovery) {
      toast.error('Search alerts are reserved for Seeker and Tenant accounts.');
      return;
    }
    try {
      const label = searchInput || filter.city || (filter.latitude ? `Nearby (${filter.radiusKm ?? 10} km)` : 'Custom Property Alert');
      await apiClient.post('/client/engagement/saved-searches', {
        label,
        city: filter.city || (searchInput || undefined),
        maxRent: filter.maxRent,
        latitude: filter.latitude,
        longitude: filter.longitude,
        radiusKm: filter.radiusKm ?? 10,
      });
      toast.success('Search alert saved! Check Notification Center for matches.');
    } catch {
      toast.error('Failed to save search alert.');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    placeRun.current++;
    setFilter({
      query: searchInput.trim() || undefined,
      latitude: undefined,
      longitude: undefined,
      radiusKm: undefined,
      pageNumber: 1,
    });
  };

  const handleCommuteChange = (place: CommutePlace | null) => {
    setCommuteTo(place);
    placeRun.current++;
    setFilter(
      place
        ? { latitude: place.latitude, longitude: place.longitude, radiusKm: 10, query: undefined, sortBy: 'Nearest', pageNumber: 1 }
        : { latitude: undefined, longitude: undefined, radiusKm: undefined, sortBy: undefined, pageNumber: 1 },
    );
  };

  const voice = useVoiceInput(
    lang,
    (spoken) => {
      const slots = extractSearchSlots(spoken);
      if (slots.nearMeIntent) {
        handleNearMe();
        return;
      }
      // Nothing recognised: search for the words themselves.
      const found = slots.signalCount > 0 ? slots.filter : { query: spoken };
      setFilter({
        query: undefined,
        city: undefined,
        minRent: undefined,
        maxRent: undefined,
        propertyType: undefined,
        rentalTarget: undefined,
        genderTarget: undefined,
        latitude: undefined,
        longitude: undefined,
        radiusKm: undefined,
        ...found,
        pageNumber: 1,
      });
      toast.success(`${isBn ? 'খোঁজা হচ্ছে' : 'Searching'}: ${spoken}`);
    },
    (message) => toast.error(message),
  );

  const handleClearAll = () => {
    setSearchInput('');
    setBdLocation({});
    placeRun.current++;
    setSelectedId(null);
    setMapCenter(BANGLADESH_VIEW);
    resetFilter();
  };

  const toggleAmenity = (a: string) => {
    const current = filter.amenities ?? [];
    setFilter({
      amenities: current.includes(a) ? current.filter((x) => x !== a) : [...current, a],
    });
  };

  const currentDistricts = useMemo(() => {
    if (selectedDivision === 'All') {
      return BANGLADESH_DIVISIONS.flatMap((d) => d.districts);
    }
    return BANGLADESH_DIVISIONS.find((d) => d.division === selectedDivision)?.districts ?? [];
  }, [selectedDivision]);

  const exactItems = data?.items ?? [];
  const fallbackItems = data?.relatedSuggestions ?? [];
  const showingFallback = !isLoading && exactItems.length === 0 && fallbackItems.length > 0;
  const visibleProperties = exactItems.length > 0 ? exactItems : fallbackItems;

  // The list shows one page, the map shows up to a hundred homes of the same search.
  const { data: mapData } = useQuery({
    queryKey: ['properties', 'map', { ...filter, pageNumber: 1 }],
    queryFn: () => searchProperties({ ...filter, pageNumber: 1, pageSize: 100 }),
    enabled: !lowData && (viewMode === 'split' || mobileShowMap) && (data?.totalCount ?? 0) > exactItems.length,
    staleTime: 60_000,
  });
  const mapProperties = useMemo(() => {
    if (!mapData?.items?.length || exactItems.length === 0) return visibleProperties;
    const shown = new Set(mapData.items.map((p) => p.id));
    return [...mapData.items, ...visibleProperties.filter((p) => !shown.has(p.id))];
  }, [mapData, visibleProperties, exactItems.length]);

  // A line drawn on the map narrows both the map and the list to what is inside it.
  const listProperties = useMemo(
    () => (drawn ? mapProperties.filter((p) => p.latitude != null && p.longitude != null && isInside(p.longitude, p.latitude, drawn)) : visibleProperties),
    [drawn, mapProperties, visibleProperties],
  );

  const visibleIds = listProperties.map((p) => p.id);
  const { data: commutes } = useQuery({
    queryKey: ['commute', destination?.latitude, destination?.longitude, visibleIds],
    queryFn: () =>
      postData<CommuteResult[]>('/client/commute/estimates', {
        latitude: destination!.latitude,
        longitude: destination!.longitude,
        propertyIds: visibleIds,
      }),
    enabled: Boolean(destination) && visibleIds.length > 0,
    staleTime: 30 * 60_000,
  });
  // Typing a place finds the place itself too, also when no listing carries that name.
  const typedPlace = filter.query?.trim() ?? '';
  const { data: typedPlaces } = useQuery({
    queryKey: ['places', typedPlace.toLowerCase()],
    queryFn: () => getData<CommutePlace[]>('/client/commute/places', { q: typedPlace }),
    enabled: typedPlace.length > 2 && !filter.latitude,
    staleTime: 24 * 3600_000,
    retry: false,
  });
  const firstPlace = typedPlaces?.[0];
  useEffect(() => {
    if (!isLoading && exactItems.length === 0 && firstPlace && !filter.latitude)
      setMapCenter({ lat: firstPlace.latitude, lng: firstPlace.longitude, zoom: 14.2 });
  }, [firstPlace, isLoading, exactItems.length, filter.latitude]);

  const { data: myPlace } = useQuery({
    queryKey: ['place-at', gps?.lat.toFixed(3), gps?.lng.toFixed(3)],
    queryFn: () => placeAt(gps!.lat, gps!.lng),
    // A rough position would name the wrong area.
    enabled: isUserGps && gps!.accuracy <= ROUGH_FIX_METRES,
    staleTime: 3600_000,
  });

  const nearbyAreas = useMemo(
    () =>
      areasOnMap
        .map((a) => ({
          ...a,
          km: kmBetween(mapCenter.lat, mapCenter.lng, a.lat, a.lng),
          homes: mapProperties.filter((p) => p.latitude != null && p.longitude != null && kmBetween(p.latitude, p.longitude, a.lat, a.lng) <= 1.5).length,
        }))
        .sort((a, b) => a.km - b.km)
        .slice(0, 14),
    [areasOnMap, mapCenter.lat, mapCenter.lng, mapProperties],
  );

  const commuteFor = (propertyId: string) =>
    destination ? commutes?.find((c) => c.propertyId === propertyId) : undefined;

  return (
    <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-5 pb-20 lg:pb-8">
      {/* ─── Top Nearby-First Search & Controls Bar ─── */}
      <div className="space-y-2.5 mb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Primary Near Me GPS Button */}
          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold shadow-sm transition-all cursor-pointer shrink-0',
              filter.latitude && isUserGps
                ? 'bg-teal-600 text-white ring-2 ring-teal-500/30'
                : 'bg-slate-900 text-white hover:bg-teal-700',
            )}
          >
            <LocateFixed className={cn('h-4 w-4 text-teal-300', locating && 'animate-spin')} />
            <span>
              {filter.latitude && isUserGps
                ? isBn
                  ? `নিকটস্থ (${filter.radiusKm ?? 10} কিমি)`
                  : `Near Me (${filter.radiusKm ?? 10}km)`
                : isBn
                ? 'আমার কাছাকাছি (GPS)'
                : 'Near Me (GPS)'}
            </span>
          </button>

          {filter.latitude && (
            <select
              value={filter.radiusKm ?? 10}
              onChange={(e) => {
                // Show the whole new circle.
                setMapCenter((c) => ({ ...c, zoom: 13 }));
                setFilter({ radiusKm: Number(e.target.value), pageNumber: 1 });
              }}
              aria-label="Search radius in km"
              className="rounded-xl border border-teal-300 bg-teal-50 px-3 py-2.5 text-xs font-bold text-teal-800 focus:outline-none cursor-pointer"
            >
              <option value={3}>3 km</option>
              <option value={5}>5 km</option>
              <option value={10}>10 km</option>
              <option value={25}>25 km</option>
              <option value={65}>65 km</option>
              {![3, 5, 10, 25, 65].includes(filter.radiusKm ?? 10) && (
                <option value={filter.radiusKm}>{filter.radiusKm} km</option>
              )}
            </select>
          )}

          {/* Text Search Form */}
          <form
            onSubmit={handleSearch}
            className="flex flex-1 min-w-52 items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs focus-within:border-teal-500"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              value={voice.isListening ? voice.interimText : searchInput}
              readOnly={voice.isListening}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                isBn
                  ? 'এলাকা, রাস্তা বা বাসার নাম লিখুন (যেমন: ধানমন্ডি, উত্তরা, চট্টগ্রাম)...'
                  : 'Search area, neighborhood, or landmark (e.g. Dhanmondi, Uttara, Chattogram)...'
              }
              className="flex-1 bg-transparent text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setFilter({ query: undefined, pageNumber: 1 });
                }}
              >
                <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
              </button>
            )}
            {voice.isSupported && (
              <button
                type="button"
                onClick={voice.isListening ? voice.stopListening : voice.startListening}
                aria-pressed={voice.isListening}
                aria-label={isBn ? 'মুখে বলে খুঁজুন' : 'Search by voice'}
                title={isBn ? 'মুখে বলে খুঁজুন' : 'Search by voice'}
                className={cn(
                  'shrink-0 rounded-full p-1 cursor-pointer',
                  voice.isListening ? 'bg-rose-600 text-white animate-pulse' : 'text-teal-700 hover:bg-teal-50',
                )}
              >
                <Mic className="h-4 w-4" />
              </button>
            )}
          </form>

          <button
            type="button"
            onClick={handleSaveSearchAlert}
            title={isBn ? 'নিকটস্থ অ্যালার্ট সেভ করুন' : 'Save alert for nearby matches'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-teal-300 hover:text-teal-700 transition-colors cursor-pointer"
          >
            <BellPlus className="h-4 w-4 text-teal-600" />
            <span className="hidden sm:inline">{isBn ? 'অ্যালার্ট' : 'Save Alert'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:border-teal-300 hover:text-teal-700 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {(filter.propertyType ?? filter.rentalTarget ?? filter.genderTarget ?? filter.minRent ?? filter.maxRent ?? filter.minFlatSizeSqFt ?? filter.minRooms) && (
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-teal-600 text-[10px] font-bold text-white">!</span>
            )}
          </button>

          <button
            type="button"
            aria-pressed={Boolean(filter.bachelorsOk)}
            onClick={() => setFilter({ bachelorsOk: filter.bachelorsOk ? undefined : true })}
            className={`inline-flex items-center rounded-xl border px-3.5 py-2.5 text-xs font-bold shadow-xs cursor-pointer ${filter.bachelorsOk ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400'}`}
          >
            {lang === 'bn' ? 'ব্যাচেলর চলবে' : 'Bachelors ok'}
          </button>
          <button
            type="button"
            aria-pressed={lowData}
            onClick={() => {
              setLowData(!lowData);
              setViewMode(lowData ? 'split' : 'grid');
              setMobileShowMap(false);
            }}
            title={isBn ? 'ছোট ছবি দেখায় ও ম্যাপ বন্ধ রাখে, তাই ডেটা কম লাগে' : 'Smaller photos and no map, to use less data'}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-2xs transition-colors cursor-pointer',
              lowData
                ? 'border-teal-600 bg-teal-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:text-teal-700',
            )}
          >
            <Gauge className="h-4 w-4" />
            <span>{isBn ? 'কম ডেটা' : 'Low data'}</span>
          </button>

          {/* Desktop Split vs Grid Switcher */}
          <div className="hidden lg:inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                viewMode === 'split' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>{isBn ? 'ম্যাপ ও তালিকা' : 'Map Split'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                viewMode === 'grid' ? 'bg-white text-teal-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>{isBn ? 'গ্রিড' : 'Grid'}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Client's 6-Level Bangladesh Location Cascade Bar */}
        <BDLocationCascade
          value={bdLocation}
          onChange={setBdLocation}
          onApplyLocation={handleApplyBDHierarchy}
        />

        <CommutePicker isBn={isBn} destination={destination} onChange={handleCommuteChange} />
        {isUserGps && myPlace && (
          <p className="text-xs text-slate-600">
            {isBn ? 'আপনি এখন এখানে: ' : 'You are here: '}
            <strong className="text-slate-800">{isBn ? myPlace.name : myPlace.address ?? myPlace.name}</strong>
            <span className="ml-2 text-[11px] text-slate-500">{placeCredit([myPlace])}</span>
          </p>
        )}
        {typedPlaces && typedPlaces.length > 0 && !filter.latitude && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">{isBn ? 'ম্যাপে এই জায়গা:' : 'On the map:'}</span>
            {typedPlaces.slice(0, 4).map((place) => (
              <button
                key={`${place.latitude},${place.longitude}`}
                type="button"
                title={place.name}
                onClick={() => goTo(place.latitude, place.longitude, 3)}
                className="max-w-72 truncate rounded-full border border-teal-300 bg-teal-50 px-3 py-1.5 font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                {place.name.split(',').slice(0, 3).join(',')}
              </button>
            ))}
            <span className="text-[11px] text-slate-500">{placeCredit(typedPlaces)}</span>
          </div>
        )}
        {!lowData && (viewMode === 'split' || mobileShowMap) && nearbyAreas.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs" data-testid="nearby-areas">
            <span className="shrink-0 font-semibold text-slate-600">{isBn ? 'আশেপাশের এলাকা:' : 'Areas nearby:'}</span>
            {nearbyAreas.map((a) => (
              <button
                key={`${a.name}${a.lat}`}
                type="button"
                onClick={() => goTo(a.lat, a.lng, 3)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-teal-400 hover:text-teal-700 cursor-pointer"
              >
                {a.name}
                {a.homes > 0 && <span className="ml-1.5 text-teal-700">{isBn ? `${a.homes.toLocaleString('bn-BD')}টি বাসা` : `${a.homes} homes`}</span>}
              </button>
            ))}
          </div>
        )}

        {/* Row 3: Quick Property Type & Sort Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleNearMe}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-bold transition-all cursor-pointer',
                filter.sortBy === 'Nearest'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-teal-300',
              )}
            >
              {isBn ? 'সবচেয়ে কাছের' : 'Nearby First'}
            </button>

            {PROPERTY_TYPES.map((pt) => {
              const active = filter.propertyType === pt.value;
              return (
                <button
                  key={pt.value}
                  type="button"
                  onClick={() =>
                    setFilter({ propertyType: active ? undefined : pt.value, pageNumber: 1 })
                  }
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer',
                    active
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-700',
                  )}
                >
                  {isBn ? pt.labelBn : pt.label}
                </button>
              );
            })}

            {(filter.query || filter.propertyType || filter.latitude || filter.minRent || filter.maxRent) && (
              <button
                type="button"
                onClick={handleClearAll}
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                {isBn ? 'সব মুছুন' : 'Reset'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">
              {isLoading
                ? isBn
                  ? 'খোঁজা হচ্ছে...'
                  : 'Searching...'
                : `${data?.totalCount ?? 0} ${isBn ? 'টি বাসা' : 'found'}`}
              {isFetching && !isLoading && (
                <span className="ml-1.5 text-teal-600 animate-pulse">·</span>
              )}
            </span>
            <select
              value={filter.sortBy ?? ''}
              onChange={(e) => setFilter({ sortBy: (e.target.value || undefined) as typeof filter.sortBy })}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="">{isBn ? 'সর্ট: ডিফল্ট' : 'Sort: Featured'}</option>
              {filter.latitude && <option value="Nearest">{isBn ? 'সবচেয়ে কাছাকাছি' : 'Nearest Distance'}</option>}
              <option value="LowestRent">{isBn ? 'কম ভাড়া আগে' : 'Lowest Rent'}</option>
              <option value="HighestRent">{isBn ? 'বেশি ভাড়া আগে' : 'Highest Rent'}</option>
              <option value="Newest">{isBn ? 'নতুন তালিকা' : 'Newest'}</option>
              <option value="MostAvailable">{isBn ? 'বেশি সিট খালি' : 'Most Available'}</option>
            </select>
          </div>
        </div>
      </div>

      {/* ─── Fallback Banner When GPS/Radius Returns Zero Exact Hits ─── */}
      {showingFallback && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs">
          <p className="font-medium text-amber-900">
            {isBn
              ? 'এই নির্দিষ্ট সীমানার ভেতর সরাসরি কোনো বাসা পাওয়া যায়নি — নিচে নিকটতম ও জনপ্রিয় বিকল্পগুলো ম্যাপসহ দেখানো হচ্ছে।'
              : 'No exact listings inside this tight radius — showing suggested homes across Bangladesh on the map below.'}
          </p>
          <div className="flex items-center gap-2">
            {filter.latitude && (filter.radiusKm ?? 10) < 25 && (
              <button
                type="button"
                onClick={() => setFilter({ radiusKm: 25, pageNumber: 1 })}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1 font-bold text-white cursor-pointer"
              >
                {isBn ? '২৫ কিমি পর্যন্ত বাড়ান' : 'Expand to 25 km'}
              </button>
            )}
            <button
              type="button"
              onClick={handleClearAll}
              className="rounded-lg border border-amber-300 bg-white px-3 py-1 font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              {isBn ? 'সব বাসা দেখুন' : 'Show All'}
            </button>
          </div>
        </div>
      )}

      {/* ─── Main Split View (42% Left Feed / 58% Sticky Smart Map) OR Grid View ─── */}
      {viewMode === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Feed Column */}
          <div className={cn('lg:col-span-5 space-y-3', mobileShowMap && 'hidden lg:block')}>
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-32 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : data?.apiOffline ? (
              <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl border border-amber-200 bg-amber-50 px-6">
                <Search className="h-9 w-9 text-amber-500 mb-3" />
                <p className="text-slate-800 font-bold text-sm">
                  {isBn ? 'ব্যাকএন্ড API সার্ভার চালু নেই' : 'Backend API Unreachable'}
                </p>
                <p className="text-xs text-slate-600 mt-1 max-w-xs">
                  {isBn
                    ? 'লাইভ বাসার তালিকা লোড করতে StaySpace.API সার্ভার চালু করুন বা পুনরায় চেষ্টা করুন।'
                    : 'Could not reach the backend server to load live listings. Start StaySpace.API and retry.'}
                </p>
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="mt-4 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {isBn ? 'পুনরায় চেষ্টা করুন' : 'Retry Connection'}
                </button>
              </div>
            ) : listProperties.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl border border-dashed border-slate-200 bg-white px-6">
                <Search className="h-9 w-9 text-slate-300 mb-3" />
                <p className="text-slate-700 font-semibold text-sm">
                  {isBn ? 'কোনো প্রোপার্টি পাওয়া যায়নি' : 'No matching properties found'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {isBn ? 'ফিল্টার পরিবর্তন করুন বা সব এলাকা দেখুন' : 'Adjust your radius or clear filters to explore all listings'}
                </p>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="mt-4 text-xs font-bold text-teal-600 hover:underline cursor-pointer"
                >
                  {isBn ? 'সব ফিল্টার রিসেট করুন' : 'Clear all filters'}
                </button>
              </div>
            ) : (
              listProperties.map((p: PropertySearchResult) => (
                <div
                  key={p.id}
                  ref={(el) => {
                    cardRefs.current[p.id] = el;
                  }}
                >
                  <PropertyCard
                    compact
                    property={p}
                    isFavorited={favoriteIds.includes(p.id)}
                    isHighlighted={hoveredId === p.id || selectedId === p.id}
                    onMouseEnter={() => setHoveredId(p.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onToggleFavorite={handleToggleFavorite}
                    commute={commuteFor(p.id)}
                  />
                </div>
              ))
            )}

            {/* Pagination inside feed */}
            {data && data.totalPages > 1 && (
              <div className="pt-3 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilter({ pageNumber: filter.pageNumber - 1 })}
                  disabled={filter.pageNumber <= 1}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-teal-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs font-semibold text-slate-600 px-2">
                  Page {filter.pageNumber} of {data.totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setFilter({ pageNumber: filter.pageNumber + 1 })}
                  disabled={filter.pageNumber >= data.totalPages}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-teal-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right Sticky Map Column */}
          <div
            className={cn(
              'lg:col-span-7 lg:sticky lg:top-20 h-[70vh] lg:h-[calc(100vh-145px)]',
              !mobileShowMap && 'hidden lg:block',
            )}
          >
            <InteractivePropertyMap
              properties={drawn ? listProperties : mapProperties}
              area={drawn}
              onArea={setDrawn}
              center={mapCenter}
              radiusKm={filter.radiusKm ?? 10}
              showRadius={Boolean(filter.latitude)}
              isUserGps={isUserGps}
              gpsAccuracy={isUserGps ? gps?.accuracy : undefined}
              onMoveUser={(lat, lng) => {
                setGps({ lat, lng, accuracy: 0 });
                goTo(lat, lng, filter.radiusKm ?? 10);
              }}
              onPickArea={(a) => goTo(a.lat, a.lng, 3)}
              onAreas={setAreasOnMap}
              hoveredId={hoveredId}
              selectedId={selectedId}
              onHoverProperty={setHoveredId}
              onSelectProperty={setSelectedId}
              onSearchBounds={(lat, lng, rKm) => {
                placeRun.current++;
                setMapCenter({ lat, lng, zoom: Math.min(13.9, mapCenter.zoom) });
                setFilter({
                  latitude: lat,
                  longitude: lng,
                  radiusKm: rKm,
                  query: undefined,
                  sortBy: 'Nearest',
                  pageNumber: 1,
                });
              }}
              onTriggerGps={handleNearMe}
              onShowCountry={() => {
                placeRun.current++;
                setSearchInput('');
                setBdLocation({});
                setMapCenter(BANGLADESH_VIEW);
                setFilter({
                  query: undefined,
                  latitude: undefined,
                  longitude: undefined,
                  radiusKm: undefined,
                  sortBy: undefined,
                  pageNumber: 1,
                });
              }}
            />
          </div>
        </div>
      ) : (
        /* Classic Grid View */
        <div>
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : listProperties.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-600">
              {data?.apiOffline
                ? isBn ? 'এখন বাসার তালিকা আনা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।' : 'Listings cannot be loaded right now. Please try again.'
                : isBn ? 'কোনো বাসা পাওয়া যায়নি। ফিল্টার বদলে দেখুন।' : 'No homes found. Try changing the filters.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {listProperties.map((p: PropertySearchResult) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  isFavorited={favoriteIds.includes(p.id)}
                  isHighlighted={false}
                  onToggleFavorite={handleToggleFavorite}
                  commute={commuteFor(p.id)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile Floating Thumb-Zone Switcher (List <-> Map) */}
      <div className="lg:hidden fixed bottom-20 left-1/2 -translate-x-1/2 z-30">
        <button
          type="button"
          onClick={() => {
            setViewMode('split');
            setMobileShowMap((p) => !p);
          }}
          className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-xl border border-slate-700 hover:bg-teal-700 transition-colors cursor-pointer"
        >
          {mobileShowMap ? (
            <>
              <LayoutGrid className="h-4 w-4 text-teal-400" />
              <span>{isBn ? 'তালিকা দেখুন' : 'Show List'}</span>
            </>
          ) : (
            <>
              <MapIcon className="h-4 w-4 text-teal-400" />
              <span>{isBn ? 'ম্যাপ দেখুন' : 'Show Map'}</span>
            </>
          )}
        </button>
      </div>

      {/* Filter Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-full max-w-sm bg-white shadow-2xl flex flex-col h-full overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-800">{isBn ? 'অ্যাডভান্সড ফিল্টার' : 'Filters'}</h2>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 px-6 py-6 space-y-6">
              {/* Division */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Division (বিভাগ)</h3>
                <select
                  value={selectedDivision}
                  onChange={(e) => {
                    const div = e.target.value;
                    setSelectedDivision(div);
                    setFilter({ query: div === 'All' ? undefined : div, latitude: undefined, longitude: undefined });
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="All">All 8 Divisions (সারা বাংলাদেশ)</option>
                  {ALL_DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d} Division</option>
                  ))}
                </select>
              </div>

              {/* District */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">District / City (জেলা/শহর)</h3>
                <select
                  value={filter.query ?? ''}
                  onChange={(e) => setFilter({ query: e.target.value || undefined, latitude: undefined, longitude: undefined, pageNumber: 1 })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="">All Districts</option>
                  {currentDistricts.map((dist) => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              </div>

              {/* Popular Hubs */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Popular Areas</h3>
                <div className="flex flex-wrap gap-1.5">
                  {TOP_POPULAR_HUBS.map((hub) => (
                    <button
                      key={hub.label}
                      type="button"
                      onClick={() => {
                        setFilter({ query: hub.tag, latitude: undefined, longitude: undefined, pageNumber: 1 });
                        setSearchInput(hub.tag);
                        setDrawerOpen(false);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 transition-all"
                    >
                      {hub.tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rental Target */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Looking For</h3>
                <div className="flex flex-wrap gap-2">
                  {RENTAL_TARGETS.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setFilter({ rentalTarget: filter.rentalTarget === t.value ? undefined : t.value })}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-all ${
                        filter.rentalTarget === t.value
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 text-slate-600 hover:border-teal-300'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gender / Resident Suitability */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Suitable For</h3>
                <div className="flex flex-wrap gap-2">
                  {GENDER_TARGETS.map((g) => (
                    <button
                      key={g.value}
                      type="button"
                      onClick={() => setFilter({ genderTarget: filter.genderTarget === g.value ? undefined : g.value })}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-all ${
                        filter.genderTarget === g.value
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 text-slate-600 hover:border-teal-300'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Rent Range */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Monthly Rent (BDT)</h3>
                <div className="flex gap-3 items-center">
                  <input
                    type="number"
                    placeholder="Min ৳"
                    value={filter.minRent ?? ''}
                    onChange={(e) => setFilter({ minRent: e.target.value ? +e.target.value : undefined })}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <span className="text-slate-400">—</span>
                  <input
                    type="number"
                    placeholder="Max ৳"
                    value={filter.maxRent ?? ''}
                    onChange={(e) => setFilter({ maxRent: e.target.value ? +e.target.value : undefined })}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Size & Rooms */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 mb-2">Min Size (sq ft)</h3>
                  <input
                    type="number"
                    placeholder="e.g. 900"
                    value={filter.minFlatSizeSqFt ?? ''}
                    onChange={(e) => setFilter({ minFlatSizeSqFt: e.target.value ? +e.target.value : undefined })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700 mb-2">Min Rooms</h3>
                  <input
                    type="number"
                    placeholder="e.g. 2"
                    min={1}
                    value={filter.minRooms ?? ''}
                    onChange={(e) => setFilter({ minRooms: e.target.value ? +e.target.value : undefined })}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              {/* Amenities */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Amenities</h3>
                <div className="flex flex-wrap gap-2">
                  {AMENITIES.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleAmenity(a)}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-all ${
                        filter.amenities?.includes(a)
                          ? 'border-teal-600 bg-teal-50 text-teal-700'
                          : 'border-slate-200 text-slate-600 hover:border-teal-300'
                      }`}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  handleClearAll();
                  setDrawerOpen(false);
                }}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Reset All
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-teal-700 cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
