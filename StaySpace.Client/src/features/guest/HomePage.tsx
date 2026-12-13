import React from 'react';
import { toolLinks } from '../../components/layout/toolLinks';
import { DownloadAppButton } from '../../components/pwa/DownloadAppButton';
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
  Layers,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import apiClient from '../../lib/apiClient';
import { useSearchStore } from '../../store/searchStore';
import { useI18nStore } from '../../store/i18nStore';
import { TOP_POPULAR_HUBS } from '../../data/bangladeshLocations';

const FEATURED_AREAS = [
  'Dhaka',
  'Uttara',
  'Dhanmondi',
  'Mirpur',
  'Chattogram',
  'Sylhet',
  'Rajshahi',
  'Khulna',
];

const PROPERTY_TYPES = [
  { type: 'Apartment', labelEn: 'Family Flats', labelBn: 'ফ্যামিলি ফ্ল্যাট', icon: Home, count: '320+', color: 'bg-teal-50 text-teal-700' },
  { type: 'Room', labelEn: 'Single Rooms', labelBn: 'সিঙ্গেল রুম', icon: BedDouble, count: '510+', color: 'bg-rose-50 text-rose-700' },
  { type: 'Sublet', labelEn: 'Sublets & Studios', labelBn: 'সাবলেট ও স্টুডিও', icon: Layers, count: '140+', color: 'bg-sky-50 text-sky-700' },
  { type: 'Mess', labelEn: 'Shared Mess', labelBn: 'শেয়ার্ড মেস', icon: Users, count: '180+', color: 'bg-violet-50 text-violet-700' },
  { type: 'Hostel', labelEn: 'Hostels', labelBn: 'হোস্টেল', icon: Building2, count: '240+', color: 'bg-amber-50 text-amber-700' },
];

const TESTIMONIALS = [
  {
    name: 'Mahmudul Hasan',
    roleEn: 'Family Tenant · Uttara, Dhaka',
    roleBn: 'ফ্যামিলি ভাড়াটিয়া · উত্তরা, ঢাকা',
    textEn: 'Found a 3-bedroom family flat in Uttara Sector 7 directly from the property owner—zero brokerage fees and every monthly utility invoice stays cleanly organized.',
    textBn: 'উত্তরা সেক্টর ৭-এ কোনো দালাল বা অতিরিক্ত ফি ছাড়াই সরাসরি মালিকের কাছ থেকে ফ্যামিলি ফ্ল্যাট ভাড়া নিয়েছি। প্রতি মাসের ভাড়া ও ইউটিলিটি বিলও এক জায়গায় থাকে।',
    rating: 5,
  },
  {
    name: 'Nusrat Jahan',
    roleEn: 'Bank Executive · GEC, Chattogram',
    roleBn: 'ব্যাংক কর্মকর্তা · জিইসি, চট্টগ্রাম',
    textEn: 'Relocating to Chattogram for work was smooth because I could filter verified residences by security, privacy, and location and confirm directly with the landlord.',
    textBn: 'চাকরির প্রয়োজনে চট্টগ্রামে এসে নিরাপত্তা, লোকেশন ও সুবিধা ফিল্টার করে সরাসরি মালিকের সাথে কথা বলে নিরাপদ আবাসন ঠিক করতে পেরেছি।',
    rating: 5,
  },
  {
    name: 'Tanvir Hossain',
    roleEn: 'Postgraduate Resident · Rajshahi',
    roleBn: 'গবেষক ও বাসিন্দা · রাজশাহী',
    textEn: 'Having my digital rental agreement, monthly bill breakdown, and payment receipts in one portal avoids any confusion between tenant and landlord.',
    textBn: 'ডিজিটাল চুক্তিপত্র, মাসিক বিলের হিসাব আর পেমেন্ট রিসিট এক পোর্টালেই থাকায় মালিক ও ভাড়াটিয়ার মাঝে কোনো ভুল বোঝাবুঝি থাকে না।',
    rating: 5,
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const setFilter = useSearchStore((s) => s.setFilter);
  const { lang, t } = useI18nStore();
  const [query, setQuery] = React.useState('');
  const { data: stats } = useQuery({
    queryKey: ['site-stats'],
    queryFn: async () => (await apiClient.get('/client/insights/stats')).data.data as {
      listings: number;
      verifiedOwners: number;
      residents: number;
      freeUnits: number;
    },
    staleTime: 10 * 60_000,
    retry: false,
  });
  const statItems = stats
    ? [
        { label: lang === 'bn' ? 'নিবন্ধিত প্রোপার্টি' : 'Listed Properties', value: stats.listings },
        { label: lang === 'bn' ? 'যাচাইকৃত মালিক' : 'Verified Owners', value: stats.verifiedOwners },
        { label: lang === 'bn' ? 'বর্তমান ভাড়াটিয়া' : 'Current Residents', value: stats.residents },
        { label: lang === 'bn' ? 'খালি ফ্ল্যাট ও সিট' : 'Available Units', value: stats.freeUnits },
      ].filter((s) => s.value > 0)
    : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ query });
    navigate('/search');
  };

  return (
    <div>
      {/* ─── Hero Section ─── */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 py-20 lg:py-28">
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-teal-400/10 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-6 text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-4 py-1.5 text-xs sm:text-sm text-teal-300">
            <Shield className="h-3.5 w-3.5" />
            {t('hero.badge', 'সারা দেশে যাচাইকৃত ফ্যামিলি ফ্ল্যাট, বাসা, মেস ও হোস্টেল')}
          </div>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black leading-tight text-white tracking-tight">
            {lang === 'bn' ? (
              <>
                বিশ্বস্ত ও দালালমুক্ত <span className="text-teal-400">আবাসন ব্যবস্থা</span>
              </>
            ) : (
              <>
                Trusted, Broker-Free <span className="text-teal-400">Living Across BD</span>
              </>
            )}
          </h1>
          <p className="mt-5 text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            {t(
              'hero.subtitle',
              'পরিবার, চাকরিজীবী, ব্যাচেলর ও শিক্ষার্থী সবার জন্য মানসম্মত ফ্ল্যাট, সাবলেট, রুম, মেস ও হোস্টেল। অনলাইন আবেদন, ডিজিটাল চুক্তি ও মাসিক ভাড়া সবই এক প্ল্যাটফর্মে।'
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
                  'শহর, এলাকা বা প্রোপার্টির নাম লিখুন (যেমন: ধানমন্ডি, উত্তরা, মিরপুর, চট্টগ্রাম, সিলেট)...'
                )}
                className="flex-1 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="ml-2 flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700 transition-colors shadow-sm cursor-pointer"
            >
              <Search className="h-4 w-4" />
              {t('hero.searchBtn', 'বাসা খুঁজুন')}
            </button>
          </form>

          {/* Quick area links */}
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <span className="text-xs text-slate-400 py-1.5 hidden sm:inline">
              {t('hero.quickAreas', 'জনপ্রিয় এলাকা:')}
            </span>
            {FEATURED_AREAS.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => { setFilter({ query: area }); navigate('/search'); }}
                className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs text-slate-200 hover:border-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
              >
                {area}
              </button>
            ))}
          </div>

          <DownloadAppButton isBn={lang === 'bn'} />
        </div>
      </section>

      {/* ─── Stats Bar: real numbers only, hidden until the server sends them ─── */}
      {statItems.length > 0 && (
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {statItems.map((s) => (
              <div key={s.label}>
                <p className="text-3xl font-extrabold text-teal-600">{s.value.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-US')}</p>
                <p className="mt-1 text-sm text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      )}

      {/* ─── Property Types ─── */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-slate-800">
              {lang === 'bn' ? 'সবার জন্য প্রয়োজনীয় আবাসন' : 'Browse by Property Category'}
            </h2>
            <p className="mt-2 text-slate-500">
              {lang === 'bn'
                ? 'ফ্যামিলি ফ্ল্যাট থেকে সিঙ্গেল রুম, সাবলেট কিংবা হোস্টেল—বেছে নিন আপনার প্রয়োজনমতো'
                : 'Whether renting for a family, working solo, or sharing with roommates—explore verified options'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {PROPERTY_TYPES.map(({ type, labelEn, labelBn, icon: Icon, count, color }) => (
              <Link
                key={type}
                to={`/search?type=${type}`}
                className="group flex flex-col items-center gap-3 rounded-2xl bg-white p-6 border border-slate-100 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all text-center"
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
              {lang === 'bn' ? 'যেভাবে কাজ করে' : 'How It Works'}
            </h2>
            <p className="mt-2 text-slate-500">
              {lang === 'bn' ? 'তিনটি সহজ ধাপে বাসা খুঁজে বুকিং ও ভাড়া পরিচালনা করুন' : 'Three straightforward steps from search to move-in'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: '01',
                title: lang === 'bn' ? 'এলাকা ও বাজেট অনুযায়ী খুঁজুন' : 'Search by Area & Budget',
                desc: lang === 'bn'
                  ? 'বিভাগ, জেলা, ভাড়ার সীমা, বাসার ধরণ ও সুবিধা অনুযায়ী খালি ফ্ল্যাট, রুম বা সিটগুলো যাচাই করে নিন।'
                  : 'Compare family apartments, single rooms, sublets, and seats by location, budget, and live availability.',
              },
              {
                step: '02',
                title: lang === 'bn' ? 'বুকিং আবেদন ও ডিপোজিট' : 'Apply & Confirm Booking',
                desc: lang === 'bn'
                  ? 'সরাসরি মালিকের কাছে বুকিং অনুরোধ পাঠান এবং ডিজিটাল পেমেন্ট বা নগদ অর্থে অ্যাডভান্স পরিশোধ করুন।'
                  : 'Send a direct request to the landlord and settle your booking deposit online or in cash.',
              },
              {
                step: '03',
                title: lang === 'bn' ? 'চুক্তিপত্র ও মাসিক ভাড়া' : 'Agreement & Monthly Rent',
                desc: lang === 'bn'
                  ? 'মালিক অনুমোদন করলে ডিজিটাল চুক্তিপত্রে স্বাক্ষর করুন এবং পোর্টাল থেকেই বিল ও রিসিট রাখুন।'
                  : 'Review and sign your digital rental agreement, then track monthly invoices and receipts online.',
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

      {/* ─── Featured Residential Hubs ─── */}
      <section className="py-16 bg-white border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
            <div>
              <span className="text-xs font-bold text-teal-600 uppercase tracking-widest bg-teal-50 px-3 py-1 rounded-full">
                {lang === 'bn' ? 'দেশব্যাপী কাভারেজ' : 'Across 8 Divisions'}
              </span>
              <h2 className="text-3xl font-bold text-slate-800 mt-2">
                {lang === 'bn' ? 'দেশের জনপ্রিয় আবাসিক এলাকাসমূহ' : 'Popular Residential Hubs'}
              </h2>
              <p className="mt-1 text-slate-500 text-sm">
                {lang === 'bn'
                  ? 'প্রধান শহর ও বাণিজ্যিক এলাকার আশপাশে ফ্যামিলি ফ্ল্যাট, সিঙ্গেল রুম, সাবলেট ও হোস্টেল দেখুন।'
                  : 'Explore family flats, working-professional rooms, sublets, and hostels across major cities.'}
              </p>
            </div>
            <Link to="/search" className="text-sm font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1">
              {lang === 'bn' ? 'সব এলাকা দেখুন' : 'Browse All Areas'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TOP_POPULAR_HUBS.map((hub) => (
              <div
                key={hub.label}
                onClick={() => {
                  setFilter({ query: hub.tag });
                  navigate('/search');
                }}
                className="group cursor-pointer rounded-2xl border border-slate-100 bg-slate-50/60 p-5 hover:border-teal-300 hover:bg-teal-50/30 hover:shadow-md transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-teal-700 bg-white border border-teal-100 px-2.5 py-0.5 rounded-md">
                    {hub.division}
                  </span>
                  <MapPin className="h-4 w-4 text-teal-600 group-hover:scale-110 transition-transform" />
                </div>
                <h3 className="font-bold text-slate-800 text-sm group-hover:text-teal-700 transition-colors">
                  {hub.label}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'bn' ? 'শহর:' : 'City:'} <span className="font-medium text-slate-700">{hub.city}</span>
                </p>
                <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 group-hover:translate-x-1 transition-transform">
                  {lang === 'bn' ? 'আবাসন দেখুন' : 'View Listings'} <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Tools ─── */}
      <section className="py-16 bg-white border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-3xl font-bold text-slate-800">
            {lang === 'bn' ? 'বাসা নেওয়ার আগে কাজে লাগবে' : 'Useful before you rent'}
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {toolLinks(lang === 'bn').map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 p-5 hover:border-teal-400 hover:bg-teal-50 transition-colors"
              >
                <span>
                  <strong className="block text-slate-800 group-hover:text-teal-700">{item.label}</strong>
                  <span className="text-sm text-slate-600">{item.hint}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-teal-600" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Testimonials ─── */}
      <section className="py-16 bg-slate-50 border-b border-slate-100">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-slate-800">
              {lang === 'bn' ? 'ব্যবহারকারীদের অভিজ্ঞতা' : 'What Residents Say'}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              {lang === 'bn'
                ? 'পরিবার, পেশাজীবী ও নিয়মিত ভাড়াটিয়াদের বাস্তব মতামত'
                : 'Real feedback from families, working professionals, and residents using StaySpace'}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <div key={item.name} className="flex flex-col p-6 rounded-2xl bg-white border border-slate-100 shadow-sm">
                <div className="flex gap-1 mb-4">
                  {Array.from({ length: item.rating }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-slate-600 leading-relaxed flex-1">
                  "{lang === 'bn' ? item.textBn : item.textEn}"
                </p>
                <div className="mt-4 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-100 text-teal-700 font-bold text-sm">
                    {item.name[0]}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-400">{lang === 'bn' ? item.roleBn : item.roleEn}</p>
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
            {lang === 'bn' ? 'আপনার ফ্ল্যাট, বাড়ি, মেস বা হোস্টেল আছে?' : 'Own a Flat, Apartment, Hostel, or Mess?'}
          </h2>
          <p className="mt-3 text-teal-100 text-base sm:text-lg">
            {lang === 'bn'
              ? 'খালি ইউনিট বা সিট প্রকাশ করুন, ভাড়াটিয়ার আবেদন যাচাই করুন এবং প্রতি মাসের ভাড়ার হিসাব এক ড্যাশবোর্ডে রাখুন।'
              : 'Publish available apartments or rooms, verify applicant requests, and keep monthly rent records in one dashboard.'}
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
