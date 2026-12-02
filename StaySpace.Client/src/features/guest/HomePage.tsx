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
  Sparkles,
} from 'lucide-react';
import { useSearchStore } from '../../store/searchStore';
import { useI18nStore } from '../../store/i18nStore';
import { TOP_CAMPUS_HUBS } from '../../data/bangladeshLocations';

const FEATURED_AREAS = [
  'Dhaka',
  'Chattogram',
  'Rajshahi (RU)',
  'Savar / DIU Ashulia',
  'Sylhet (SUST)',
  'Khulna (KUET)',
  'Mymensingh (BAU)',
];

const PROPERTY_TYPES = [
  { type: 'Hostel', labelEn: 'Hostels', labelBn: 'হোস্টেল', icon: Building2, count: '240+', color: 'bg-teal-50 text-teal-700' },
  { type: 'Mess', labelEn: 'Mess', labelBn: 'ব্যাচেলর মেস', icon: Users, count: '180+', color: 'bg-violet-50 text-violet-700' },
  { type: 'Apartment', labelEn: 'Apartments', labelBn: 'ফ্ল্যাট / বাসা', icon: Home, count: '320+', color: 'bg-amber-50 text-amber-700' },
  { type: 'Room', labelEn: 'Single Rooms', labelBn: 'সিঙ্গেল রুম', icon: BedDouble, count: '510+', color: 'bg-rose-50 text-rose-700' },
];

const TESTIMONIALS = [
  { name: 'Raihan Ahmed', area: 'Ashulia (DIU)', text: 'Found my hostel seat beside Daffodil Smart City in 10 minutes. The live seat availability is exactly what I needed as a student.', rating: 5 },
  { name: 'Nusrat Jahan', area: 'Nasirabad (Chattogram)', text: 'As a university student living in Chattogram, booking a verified hostel room online has eliminated all house-hunting hassles.', rating: 5 },
  { name: 'Tanvir Hossain', area: 'Binodpur (Rajshahi)', text: 'The digital rental agreement and bKash rent payment features are brilliant. Perfect for university students!', rating: 5 },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const setFilter = useSearchStore((s) => s.setFilter);
  const { lang, t } = useI18nStore();
  const [query, setQuery] = React.useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ query });
    navigate('/search');
  };

  return (
    <div>
      {/* ─── Hero Section ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 py-20 lg:py-28">
        {/* Decorative blobs */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-6 text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-xs sm:text-sm text-teal-300">
            <Shield className="h-3.5 w-3.5" />
            {t('hero.badge', '🇧🇩 সারা বাংলাদেশ জুড়ে মেস, হোস্টেল ও ফ্ল্যাট বুকিং')}
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black leading-tight text-white tracking-tight">
            {lang === 'bn' ? (
              <>
                স্মার্ট ও দালালমুক্ত <span className="text-teal-400">একমোডেশন প্ল্যাটফর্ম</span>
              </>
            ) : (
              <>
                Smart & Broker-Free <span className="text-teal-400">Accommodation Across BD</span>
              </>
            )}
          </h1>
          <p className="mt-5 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {t(
              'hero.subtitle',
              'বিশ্ববিদ্যালয় ক্যাম্পাস ও বিভাগীয় শহরের সেরা ছাত্রাবাস, মেস, সিট ও ফ্ল্যাট সহজেই খুঁজুন। ডিজিটাল এগ্রিমেন্ট ও সরাসরি bKash-এ ভাড়া দেওয়ার আধুনিক সুবিধা।'
            )}
          </p>

          {/* Search bar */}
          <form
            onSubmit={handleSearch}
            className="mt-8 flex max-w-2xl mx-auto rounded-2xl bg-white/10 p-1.5 backdrop-blur border border-white/20"
          >
            <div className="flex flex-1 items-center gap-3 rounded-xl bg-white px-4 py-3">
              <MapPin className="h-5 w-5 shrink-0 text-teal-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  'hero.searchPlaceholder',
                  'ক্যাম্পাস, শহর বা এলাকা দিয়ে সার্চ করুন (যেমন: DIU Smart City, Rajshahi, ধানমন্ডি, CU)...'
                )}
                className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="ml-2 flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors shadow-sm"
            >
              <Search className="h-4 w-4" />
              {t('hero.searchBtn', 'সিট খুঁজুন')}
            </button>
          </form>

          {/* Quick area links */}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <span className="text-xs text-slate-400 py-1.5 hidden sm:inline">
              {t('hero.quickCampuses', 'জনপ্রিয় ক্যাম্পাস হাব:')}
            </span>
            {FEATURED_AREAS.map((area) => (
              <button
                key={area}
                onClick={() => { setFilter({ query: area }); navigate('/search'); }}
                className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs text-slate-200 hover:border-teal-400 hover:text-teal-300 transition-colors"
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
              { label: lang === 'bn' ? 'নিবন্ধিত প্রোপার্টি' : 'Listed Properties', value: '1,250+' },
              { label: lang === 'bn' ? 'যাচাইকৃত মালিক' : 'Verified Owners', value: '420+' },
              { label: lang === 'bn' ? 'সন্তুষ্ট ভাড়াটিয়া' : 'Happy Tenants', value: '3,800+' },
              { label: lang === 'bn' ? 'খালি সিট ও রুম' : 'Seats Available', value: '6,000+' },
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
            <h2 className="text-3xl font-bold text-slate-800">
              {lang === 'bn' ? 'ক্যাটাগরি অনুযায়ী খুঁজুন' : 'Browse by Type'}
            </h2>
            <p className="mt-2 text-slate-500">
              {lang === 'bn' ? 'আপনার প্রয়োজন অনুযায়ী সেরা আবাসন বেছে নিন' : "Find exactly what you're looking for"}
            </p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {PROPERTY_TYPES.map(({ type, labelEn, labelBn, icon: Icon, count, color }) => (
              <Link
                key={type}
                to={`/search?type=${type}`}
                className="group flex flex-col items-center gap-3 rounded-2xl bg-white p-8 border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all text-center"
              >
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${color}`}>
                  <Icon className="h-7 w-7" />
                </div>
                <div>
                  <p className="font-semibold text-slate-800">{lang === 'bn' ? labelBn : labelEn}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {count} {lang === 'bn' ? 'টি তালিকা' : 'listings'}
                  </p>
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
            <h2 className="text-3xl font-bold text-slate-800">
              {lang === 'bn' ? 'StaySpace কীভাবে কাজ করে' : 'How StaySpace Works'}
            </h2>
            <p className="mt-2 text-slate-500">
              {lang === 'bn' ? 'সহজ ৩টি ধাপে পছন্দের বাসা বা সিট বুক ও পরিচালনা করুন' : 'Simple steps to find and manage your accommodation'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: lang === 'bn' ? 'খুঁজুন ও ফিল্টার করুন' : 'Search & Filter',
                desc: lang === 'bn'
                  ? 'এলাকা, ভাড়া, জেন্ডার ও সুবিধা অনুযায়ী রিয়েল-টাইম সার্চ করে পছন্দের রুম বা সিট খুঁজে নিন।'
                  : 'Use our advanced real-time search to find rooms or seats by area, price, gender preference, and amenities.',
              },
              {
                step: '02',
                title: lang === 'bn' ? 'বুকিং ও ডিপোজিট দিন' : 'Book & Pay Deposit',
                desc: lang === 'bn'
                  ? 'বুকিং অনুরোধ পাঠান এবং বিকাশ, নগদ, SSLCommerz বা নগদ অর্থে অ্যাডভান্স ডিপোজিট পরিশোধ করুন।'
                  : 'Submit a booking request and pay the advance deposit online via bKash, SSLCommerz, or arrange cash.',
              },
              {
                step: '03',
                title: lang === 'bn' ? 'উঠে পড়ুন ও মাসিক ভাড়া দিন' : 'Move In & Pay Monthly',
                desc: lang === 'bn'
                  ? 'মালিক অনুমোদন দিলে ডিজিটাল চুক্তিপত্রে স্বাক্ষর করুন এবং পোর্টাল থেকেই মাসিক ভাড়া পরিশোধ করুন।'
                  : 'Owner approves and allocates your room/seat. Receive digital agreement and pay monthly rent from your portal.',
              },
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

      {/* ─── Major Campus & Student Hubs ─── */}
      <section className="py-16 bg-white border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
            <div>
              <span className="text-xs font-bold text-teal-600 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full">
                {lang === 'bn' ? 'দেশব্যাপী কভারেজ' : 'Nationwide Coverage'}
              </span>
              <h2 className="text-3xl font-bold text-slate-800 mt-2">
                {lang === 'bn' ? 'বাংলাদেশের প্রধান ক্যাম্পাস হাবসমূহ' : 'Explore Major Campus Hubs in Bangladesh'}
              </h2>
              <p className="mt-1 text-slate-500 text-sm">
                {lang === 'bn'
                  ? 'দেশের ৮টি বিভাগের শীর্ষ বিশ্ববিদ্যালয়ের পাশে যাচাইকৃত হোস্টেল ও ব্যাচেলর মেস।'
                  : 'Student hostels and bachelor mess accommodations around top universities across all 8 divisions.'}
              </p>
            </div>
            <Link to="/search" className="text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
              {lang === 'bn' ? 'সব এলাকা দেখুন' : 'Browse All Regions'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TOP_CAMPUS_HUBS.map((hub) => (
              <div
                key={hub.label}
                onClick={() => {
                  setFilter({ query: hub.city });
                  navigate('/search');
                }}
                className="group cursor-pointer rounded-2xl border border-slate-100 bg-slate-50/60 p-5 hover:border-teal-300 hover:bg-teal-50/30 hover:shadow-md transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-teal-700 bg-white border border-teal-100 px-2.5 py-0.5 rounded-md">
                    {hub.division} Division
                  </span>
                  <MapPin className="h-4 w-4 text-teal-600 group-hover:scale-110 transition-transform" />
                </div>
                <h3 className="font-bold text-slate-800 text-sm group-hover:text-teal-700 transition-colors">
                  {hub.label}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'bn' ? 'অবস্থান:' : 'Location:'} <span className="font-medium text-slate-700">{hub.city}</span>
                </p>
                <div className="mt-3 flex items-center text-xs font-semibold text-teal-600 group-hover:translate-x-1 transition-transform">
                  {lang === 'bn' ? 'বাসা / সিট দেখুন →' : 'View Accommodations →'}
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
            <h2 className="text-3xl font-bold text-slate-800">
              {lang === 'bn' ? 'ব্যবহারকারীদের মতামত' : 'What Our Users Say'}
            </h2>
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
                    <p className="text-xs text-slate-400">{t.area}</p>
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
          <h2 className="text-3xl font-bold text-white">
            {lang === 'bn' ? 'আপনি কি প্রোপার্টি মালিক?' : 'Are You a Property Owner?'}
          </h2>
          <p className="mt-3 text-teal-100 text-lg">
            {lang === 'bn'
              ? 'আপনার হোস্টেল, মেস, ফ্ল্যাট বা রুম তালিকাভুক্ত করুন এবং ভাড়াটিয়া, ভাড়া আদায় ও বুকিং এক জায়গায় পরিচালনা করুন।'
              : 'List your hostel, mess, flat, or rooms on StaySpace and manage tenants, rent, and bookings all in one place.'}
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              to="/register?role=owner"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-8 py-3.5 text-sm font-semibold text-teal-700 hover:bg-teal-50 transition-colors"
            >
              {lang === 'bn' ? 'প্রোপার্টি যোগ করুন' : 'List Your Property'} <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/search"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-300 bg-transparent px-8 py-3.5 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              {lang === 'bn' ? 'তালিকা দেখুন' : 'Browse Listings'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};

