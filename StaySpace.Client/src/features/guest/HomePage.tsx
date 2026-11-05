import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  Shield,
  Star,
  ArrowRight,
  Building2,
  Home,
  Users,
  BedDouble,
} from 'lucide-react';
import { useSearchStore } from '../../store/searchStore';

const FEATURED_AREAS = ['Dhanmondi', 'Mirpur', 'Uttara', 'Bashundhara', 'Farmgate', 'Mohammadpur'];

const PROPERTY_TYPES = [
  { label: 'Hostels', icon: Building2, count: '240+', color: 'bg-teal-50 text-teal-700' },
  { label: 'Mess', icon: Users, count: '180+', color: 'bg-violet-50 text-violet-700' },
  { label: 'Apartments', icon: Home, count: '320+', color: 'bg-amber-50 text-amber-700' },
  { label: 'Single Rooms', icon: BedDouble, count: '510+', color: 'bg-rose-50 text-rose-700' },
];

const TESTIMONIALS = [
  { name: 'Raihan Ahmed', area: 'Mirpur', text: 'Found my hostel room in 10 minutes. The live seat availability is exactly what I needed as a student.', rating: 5 },
  { name: 'Nusrat Jahan', area: 'Dhanmondi', text: 'As a property owner, managing rent collection online has saved me so much time. The dashboard is fantastic!', rating: 5 },
  { name: 'Tanvir Hossain', area: 'Uttara', text: 'The digital rental agreement feature is brilliant. No more paper hassle!', rating: 5 },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const setFilter = useSearchStore((s) => s.setFilter);
  const [query, setQuery] = React.useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ query });
    navigate('/search');
  };

  return (
    <div>
      {/* ─── Hero Section ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 py-24 lg:py-32">
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-6 text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-sm text-teal-300">
            <Shield className="h-3.5 w-3.5" />
            Verified Properties Across Dhaka
          </div>
          <h1 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl lg:text-6xl">
            Find Your Perfect{' '}
            <span className="text-teal-400">Space in Dhaka</span>
          </h1>
          <p className="mt-5 text-lg text-slate-300 max-w-2xl mx-auto">
            Search hostels, messes, flats, single rooms, and individual seats — with real-time availability,
            online rent payments, and verified landlords.
          </p>

          {/* Search bar */}
          <form
            onSubmit={handleSearch}
            className="mt-10 flex max-w-2xl mx-auto rounded-2xl bg-white/10 p-1.5 backdrop-blur border border-white/20"
          >
            <div className="flex flex-1 items-center gap-3 rounded-xl bg-white px-4 py-3">
              <MapPin className="h-5 w-5 shrink-0 text-teal-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Area, property name, or location..."
                className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="ml-2 flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
          </form>

          {/* Quick area links */}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {FEATURED_AREAS.map((area) => (
              <button
                key={area}
                onClick={() => { setFilter({ query: area }); navigate('/search'); }}
                className="rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm text-slate-300 hover:border-teal-400 hover:text-teal-300 transition-colors"
              >
                {area}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Stats Bar ─── */}
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { label: 'Listed Properties', value: '1,250+' },
              { label: 'Verified Owners', value: '420+' },
              { label: 'Happy Tenants', value: '3,800+' },
              { label: 'Seats Available', value: '6,000+' },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-3xl font-extrabold text-teal-600">{s.value}</p>
                <p className="mt-1 text-sm text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Property Types ─── */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-slate-800">Browse by Type</h2>
            <p className="mt-2 text-slate-500">Find exactly what you're looking for</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {PROPERTY_TYPES.map(({ label, icon: Icon, count, color }) => (
              <Link
                key={label}
                to={`/search?type=${label}`}
                className="group flex flex-col items-center gap-3 rounded-2xl bg-white p-8 border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all text-center"
              >
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${color}`}>
                  <Icon className="h-7 w-7" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{count} listings</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── How It Works ─── */}
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-800">How StaySpace Works</h2>
            <p className="mt-2 text-slate-500">Simple steps to find and manage your accommodation</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Search & Filter', desc: 'Use our advanced real-time search to find rooms or seats by area, price, gender preference, and amenities.' },
              { step: '02', title: 'Book & Pay Deposit', desc: 'Submit a booking request and pay the advance deposit online via bKash, SSLCommerz, or arrange cash.' },
              { step: '03', title: 'Move In & Pay Monthly', desc: 'Owner approves and allocates your room/seat. Receive digital agreement and pay monthly rent from your portal.' },
            ].map((item) => (
              <div key={item.step} className="relative flex flex-col items-start p-8 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-6xl font-black text-teal-100 absolute top-4 right-6">{item.step}</span>
                <div className="relative">
                  <h3 className="text-lg font-bold text-slate-800">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-500 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Testimonials ─── */}
      <section className="py-16 bg-gradient-to-br from-teal-50 to-slate-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-800">What Our Users Say</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="flex flex-col p-6 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed flex-1">"{t.text}"</p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 text-teal-700 font-bold text-sm">
                    {t.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{t.name}</p>
                    <p className="text-xs text-slate-400">{t.area}, Dhaka</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA Section ─── */}
      <section className="py-16 bg-teal-600">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="text-3xl font-bold text-white">Are You a Property Owner?</h2>
          <p className="mt-3 text-teal-100 text-lg">
            List your hostel, mess, flat, or rooms on StaySpace and manage tenants, rent, and bookings all in one place.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/register?role=owner"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3.5 text-sm font-semibold text-teal-700 hover:bg-teal-50 transition-colors"
            >
              List Your Property <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/search"
              className="inline-flex items-center gap-2 rounded-xl border border-teal-300 bg-transparent px-8 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              Browse Listings
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

