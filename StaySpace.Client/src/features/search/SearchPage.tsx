import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  SlidersHorizontal,
  MapPin,
  BedDouble,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useSearchStore } from '../../store/searchStore';
import { usePropertySearch } from './hooks/usePropertySearch';
import { Badge } from '../../components/ui/Badge';
import { BANGLADESH_DIVISIONS, ALL_DIVISIONS, TOP_CAMPUS_HUBS } from '../../data/bangladeshLocations';
import type { PropertySearchResult, PropertyType, RentalTarget, GenderTarget } from '../../types/property.types';

const PROPERTY_TYPES: { value: PropertyType; label: string }[] = [
  { value: 'Hostel', label: 'Hostel' },
  { value: 'Mess', label: 'Mess' },
  { value: 'Apartment', label: 'Apartment' },
  { value: 'Sublet', label: 'Sublet' },
  { value: 'Room', label: 'Single Room' },
];

const RENTAL_TARGETS: { value: RentalTarget; label: string }[] = [
  { value: 'PerSeat', label: 'Per Seat/Bed' },
  { value: 'SingleRoom', label: 'Single Room' },
  { value: 'WholeFlat', label: 'Whole Flat' },
];

const GENDER_TARGETS: { value: GenderTarget; label: string }[] = [
  { value: 'Male', label: 'Male/Boys' },
  { value: 'Female', label: 'Female/Girls' },
  { value: 'Family', label: 'Family' },
  { value: 'Any', label: 'Any/Bachelor' },
];

const AMENITIES = ['WiFi', 'AC', 'Generator', 'Meal', 'CCTV', 'Lift', 'Attached Bath', 'Parking'];

const PLACEHOLDER_IMG = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=400&q=60';

const PropertyCard: React.FC<{ property: PropertySearchResult }> = ({ property }) => {
  const navigate = useNavigate();
  return (
    <div
      onClick={() => navigate(`/property/${property.id}`)}
      className="group cursor-pointer overflow-hidden rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
    >
      <div className="relative h-48 overflow-hidden bg-slate-100">
        <img
          src={property.coverImageUrl ?? PLACEHOLDER_IMG}
          alt={property.title}
          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          onError={(e) => { (e.target as HTMLImageElement).src = PLACEHOLDER_IMG; }}
        />
        <div className="absolute top-3 left-3 flex gap-2">
          <Badge variant="teal">{property.propertyType}</Badge>
          <span className="rounded-full bg-slate-900/80 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur">
            {property.city}
          </span>
          <Badge variant={property.genderTarget === 'Female' ? 'danger' : property.genderTarget === 'Male' ? 'info' : 'neutral'}>
            {property.genderTarget}
          </Badge>
        </div>
        {property.availableSeatCount > 0 && (
          <div className="absolute bottom-3 right-3 rounded-full bg-emerald-600/90 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
            {property.availableSeatCount} Available
          </div>
        )}
      </div>
      <div className="p-5">
        <h3 className="font-semibold text-slate-800 truncate group-hover:text-teal-700 transition-colors">
          {property.title}
        </h3>
        <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
          <MapPin className="h-3 w-3" />
          {property.area}, {property.city}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div>
            <span className="text-xl font-bold text-teal-700">৳{property.baseRent.toLocaleString()}</span>
            <span className="text-xs text-slate-400">/month</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <BedDouble className="h-3 w-3" />
            {property.availableSeatCount} seats left
          </div>
        </div>
        {property.amenities?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {property.amenities.slice(0, 3).map((a) => (
              <span key={a} className="rounded-full bg-slate-50 border border-slate-100 px-2.5 py-0.5 text-xs text-slate-500">
                {a}
              </span>
            ))}
            {property.amenities.length > 3 && (
              <span className="text-xs text-slate-400">+{property.amenities.length - 3} more</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const SearchPage: React.FC = () => {
  const { filter, setFilter, resetFilter } = useSearchStore();
  const { data, isLoading, isFetching } = usePropertySearch();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [searchInput, setSearchInput] = React.useState(filter.query ?? '');
  const [selectedDivision, setSelectedDivision] = React.useState<string>('All');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ query: searchInput, pageNumber: 1 });
  };

  const handleQuickRegion = (region: string) => {
    if (region === 'All') {
      setSearchInput('');
      setFilter({ query: undefined, pageNumber: 1 });
    } else {
      setSearchInput(region);
      setFilter({ query: region, pageNumber: 1 });
    }
  };

  const toggleAmenity = (a: string) => {
    const current = filter.amenities ?? [];
    setFilter({
      amenities: current.includes(a) ? current.filter((x) => x !== a) : [...current, a],
    });
  };

  const currentDistricts = React.useMemo(() => {
    if (selectedDivision === 'All') {
      return BANGLADESH_DIVISIONS.flatMap((d) => d.districts);
    }
    return BANGLADESH_DIVISIONS.find((d) => d.division === selectedDivision)?.districts ?? [];
  }, [selectedDivision]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      {/* Top search bar */}
      <div className="mb-3 flex gap-3">
        <form onSubmit={handleSearch} className="flex flex-1 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by campus, city, area (e.g. DIU Smart City, Rajshahi, Dhanmondi, CU, SUST)..."
            className="flex-1 bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none"
          />
          {searchInput && (
            <button type="button" onClick={() => { setSearchInput(''); setFilter({ query: undefined }); }}>
              <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
            </button>
          )}
        </form>
        <button
          onClick={() => setDrawerOpen(true)}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 shadow-sm hover:border-teal-300 hover:text-teal-700 transition-colors"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filters
          {(filter.propertyType ?? filter.rentalTarget ?? filter.genderTarget ?? filter.minRent) && (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal-600 text-xs text-white">!</span>
          )}
        </button>
      </div>

      {/* Regional Quick Filter Pills */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-teal-600" /> Hubs:
        </span>
        {['All', 'Dhaka', 'Chattogram', 'Rajshahi', 'Savar / Ashulia', 'Sylhet', 'Khulna', 'Mymensingh'].map((r) => {
          const isActive = (r === 'All' && !searchInput) || searchInput === r;
          return (
            <button
              key={r}
              onClick={() => handleQuickRegion(r)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                isActive
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-300 hover:text-teal-700'
              }`}
            >
              {r}
            </button>
          );
        })}
      </div>

      {/* Results header */}
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-slate-600">
          {isLoading ? 'Searching...' : `${data?.totalCount ?? 0} properties found`}
          {isFetching && !isLoading && (
            <span className="ml-2 text-teal-600 animate-pulse">· updating...</span>
          )}
        </p>
        <select
          value={filter.sortBy ?? ''}
          onChange={(e) => setFilter({ sortBy: e.target.value as typeof filter.sortBy })}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="">Sort: Default</option>
          <option value="LowestRent">Lowest Rent</option>
          <option value="HighestRent">Highest Rent</option>
          <option value="Newest">Newest</option>
          <option value="MostAvailable">Most Available</option>
        </select>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : data?.items?.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <Search className="h-12 w-12 text-slate-300 mb-4" />
          <p className="text-slate-600 font-medium">No properties found</p>
          <p className="text-sm text-slate-400 mt-1">Try adjusting your filters</p>
          <button onClick={resetFilter} className="mt-4 text-sm text-teal-600 hover:underline">
            Clear all filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {(data?.items ?? []).map((p: PropertySearchResult) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            onClick={() => setFilter({ pageNumber: filter.pageNumber - 1 })}
            disabled={filter.pageNumber <= 1}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {Array.from({ length: data.totalPages }, (_, i) => i + 1).map((page) => (
            <button
              key={page}
              onClick={() => setFilter({ pageNumber: page })}
              className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-medium transition-colors ${
                page === filter.pageNumber
                  ? 'bg-teal-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700'
              }`}
            >
              {page}
            </button>
          ))}
          <button
            onClick={() => setFilter({ pageNumber: filter.pageNumber + 1 })}
            disabled={filter.pageNumber >= data.totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-full max-w-sm bg-white shadow-2xl flex flex-col h-full overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
              <h2 className="text-lg font-semibold text-slate-800">Filters</h2>
              <button onClick={() => setDrawerOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 px-6 py-6 space-y-6">
              {/* Region & Division */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">Division (বিভাগ)</h3>
                <select
                  value={selectedDivision}
                  onChange={(e) => {
                    const div = e.target.value;
                    setSelectedDivision(div);
                    if (div === 'All') {
                      setFilter({ query: undefined });
                    } else {
                      setFilter({ query: div });
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="All">All 8 Divisions (সারা বাংলাদেশ)</option>
                  {ALL_DIVISIONS.map((d) => (
                    <option key={d} value={d}>{d} Division</option>
                  ))}
                </select>
              </div>

              {/* District / City */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">District / City (জেলা/শহর)</h3>
                <select
                  value={filter.query ?? ''}
                  onChange={(e) => setFilter({ query: e.target.value || undefined, pageNumber: 1 })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="">All Districts in {selectedDivision === 'All' ? 'Bangladesh' : selectedDivision}</option>
                  {currentDistricts.map((dist) => (
                    <option key={dist} value={dist}>{dist}</option>
                  ))}
                </select>
              </div>

              {/* Major Campus Hubs */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-2">University & Campus Hubs</h3>
                <div className="flex flex-wrap gap-1.5">
                  {TOP_CAMPUS_HUBS.map((hub) => (
                    <button
                      key={hub.label}
                      onClick={() => {
                        setFilter({ query: hub.city, pageNumber: 1 });
                        setSearchInput(hub.city);
                      }}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700 transition-all text-left"
                    >
                      {hub.tag}
                    </button>
                  ))}
                </div>
              </div>

              {/* Property Type */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Property Type</h3>
                <div className="flex flex-wrap gap-2">
                  {PROPERTY_TYPES.map((t) => (
                    <button
                      key={t.value}
                      onClick={() => setFilter({ propertyType: filter.propertyType === t.value ? undefined : t.value })}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-all ${
                        filter.propertyType === t.value
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 text-slate-600 hover:border-teal-300'
                      }`}
                    >
                      {t.label}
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

              {/* Gender */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3">For</h3>
                <div className="flex flex-wrap gap-2">
                  {GENDER_TARGETS.map((g) => (
                    <button
                      key={g.value}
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
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <span className="text-slate-400">—</span>
                  <input
                    type="number"
                    placeholder="Max ৳"
                    value={filter.maxRent ?? ''}
                    onChange={(e) => setFilter({ maxRent: e.target.value ? +e.target.value : undefined })}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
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

            {/* Actions */}
            <div className="px-6 py-4 border-t border-slate-100 flex gap-3">
              <button
                onClick={() => { resetFilter(); setDrawerOpen(false); }}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Reset All
              </button>
              <button
                onClick={() => setDrawerOpen(false)}
                className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-medium text-white hover:bg-teal-700 transition-colors"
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

