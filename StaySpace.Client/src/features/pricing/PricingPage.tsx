import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Zap, ArrowRight, ShieldCheck, FileCheck2, Megaphone, Sparkles } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';
import { useAuthStore } from '../../store/authStore';

export const PricingPage: React.FC = () => {
  const { lang } = useI18nStore();
  const { isAuthenticated, user } = useAuthStore();
  const isBn = lang === 'bn';

  const ownerAdsHref =
    isAuthenticated && user?.role === 'Owner'
      ? '/portal/owner/ads'
      : '/register?role=owner';

  const registerOwnerHref =
    isAuthenticated && user?.role === 'Owner'
      ? '/portal/owner/tenants'
      : '/register?role=owner';

  const cards = [
    {
      name: isBn ? 'বেসিক ব্যবহার (আজীবন ফ্রি)' : 'Core Platform',
      tag: isBn ? 'ভাড়াটিয়া ও বাড়ির মালিক সবার জন্য' : 'Seekers, Tenants & Homeowners',
      price: '৳0',
      unit: isBn ? '/ চিরকাল ফ্রি' : '/ forever free',
      desc: isBn
        ? 'বাসা খোঁজা, প্রোপার্টি তালিকা, ভাড়ার হিসাব ও টিকিট পরিচালনার সব মূল সুবিধা বিনামূল্যে।'
        : 'Everything you need to find a home or manage your house, flat, or room with zero monthly fees.',
      icon: Sparkles,
      featured: false,
      ctaLabel: isBn ? 'ফ্রি শুরু করুন' : 'Get Started Free',
      ctaTo: '/register',
      features: isBn
        ? [
            'সার্চ, আবেদন ও সরাসরি যোগাযোগ (০% ব্রোকারেজ)',
            'প্রোপার্টি ও খালি রুম/ফ্ল্যাট তালিকাভুক্তি',
            'মাসিক ক্যাশ বা ব্যাংক ভাড়ার রিসিট রেকর্ড (০% ফি)',
            'ডিজিটাল চুক্তি ও রক্ষণাবেক্ষণ টিকিট ব্যবস্থা',
          ]
        : [
            'Search, apply & message owners directly (৳0 brokerage)',
            'List your apartment, flat, single room, or hostel',
            'Track cash or bank rent receipts (0% fee)',
            'Digital agreements & maintenance ticket inbox',
          ],
    },
    {
      name: isBn ? 'ভ্যাকেন্সি স্পটলাইট প্যাক' : 'Vacancy Boost',
      tag: isBn ? 'কেবল ঘর বা সিট খালি থাকলে' : 'Optional · Only When Vacant',
      price: '৳299',
      unit: isBn ? '/ ৭ দিন থেকে শুরু (১৪/৩০ দিন অপশন)' : '/ 7d pack (14d ৳899 · 30d ৳1,499)',
      desc: isBn
        ? 'বাড়ি বা ফ্ল্যাট খালি থাকলে দ্রুত প্রকৃত ভাড়াটিয়া পেতে তালিকাটি সার্চের শীর্ষে রাখুন।'
        : 'Get verified applicants faster when a flat, room, or seat is empty—zero charge once occupied.',
      icon: Megaphone,
      featured: true,
      badge: isBn ? 'জনপ্রিয়' : 'Popular',
      ctaLabel: isBn ? 'লিস্টিং বুস্ট করুন' : 'Boost a Listing',
      ctaTo: ownerAdsHref,
      features: isBn
        ? [
            'সার্চ রেজাল্টে অগ্রাধিকার প্রদর্শন (৭ দিন ৳২৯৯ · ১৪ দিন ৳৮৯৯ · ৩০ দিন ৳১,৪৯৯)',
            'ফিচার্ড ভেরিফায়েড ব্যাজ ও বেশি ভিজিবিলিটি',
            'নিকটস্থ আগ্রহী ভাড়াটিয়াদের কাছে অ্যালার্ট পৌঁছানো',
            'সময়ের আগেই ভাড়া হলে অব্যবহৃত দিনের প্রো-রাটা রিফান্ড',
          ]
        : [
            'Priority search placement (7d ৳299 · 14d ৳899 · 30d ৳1,499)',
            'Highlighted listing badge in search & home hubs',
            'Instant alerts to nearby matching seekers',
            'Pro-rata refund if rented & removed before expiry',
          ],
    },
    {
      name: isBn ? 'ভেরিফায়েড মুভ-ইন ও চুক্তি প্যাক' : 'Verified Move-In Pack',
      tag: isBn ? 'ঐচ্ছিক · প্রতি নতুন ভাড়াটিয়ায়' : 'Optional · Per New Lease',
      price: '৳149',
      unit: isBn ? '/ প্রতি নতুন চুক্তি' : '/ one-time per lease',
      desc: isBn
        ? 'নতুন ভাড়াটিয়া ওঠার সময় NID যাচাই, চুক্তিপত্র ও পুলিশ ভেরিফিকেশন তথ্য একসাথে প্রস্তুত রাখুন।'
        : 'Complete paperwork and security screening smoothly when finalizing a new tenant move-in.',
      icon: FileCheck2,
      featured: false,
      ctaLabel:
        isAuthenticated && user?.role === 'Owner'
          ? isBn
            ? 'ভাড়াটিয়া ও NID ব্যবস্থাপনা'
            : 'Open Move-In & NID Desk'
          : isBn
            ? 'প্রোপার্টি যুক্ত করুন'
            : 'List Property Free',
      ctaTo: registerOwnerHref,
      features: isBn
        ? [
            'NID যাচাই ও পূর্বের রেন্টাল রেকর্ড সারসংক্ষেপ',
            'প্রিন্ট-রেডি ডিজিটাল ভাড়া চুক্তিপত্র (PDF)',
            'স্থানীয় থানার ভাড়াটিয়া তথ্য ফর্ম কমপ্লায়েন্স',
            'বাসা বদল (Shifting) ও ক্লিনিং পার্টনার ডিসকাউন্ট',
          ]
        : [
            'NID verification check & residency summary',
            'Printable digital rental agreement PDF',
            'Police tenant compliance form ready for records',
            'Partner discounts on home shifting & setup services',
          ],
    },
  ];

  const faqs = [
    {
      q: isBn ? 'বাসা ভাড়া হয়ে গেলে কি কোনো মাসিক চার্জ দিতে হবে?' : 'Do I pay anything monthly when my house is full?',
      a: isBn
        ? 'না। মালিকদের জন্য মূল ব্যবস্থাপনা চিরকাল ফ্রি—কেবল ঘর খালি থাকলে বা নতুন চুক্তির সময় ঐচ্ছিক সার্ভিস নিতে পারবেন।'
        : 'No. Ongoing property, tenant, and rent tracking is ৳0/month. You only pay if you choose an optional boost or move-in pack.',
    },
    {
      q: isBn ? 'নগদ বা সরাসরি ব্যাংক ভাড়ার ওপর কি কোনো ফি কাটা হয়?' : 'Is any fee deducted from cash or direct bank rent?',
      a: isBn
        ? 'একেবারেই না (০%)। ভাড়াটিয়া আপনাকে নগদ বা ব্যাংকে দিলে পুরো ১০০% টাকাই আপনার। কেবল অনলাইন গেটওয়ে পেমেন্টে স্ট্যান্ডার্ড প্রসেসিং চার্জ প্রযোজ্য।'
        : 'Never (0%). Cash and direct bank rent receipts are logged for free. Standard processing applies only if paying via online checkout.',
    },
    {
      q: isBn ? 'ভাড়াটিয়াদের জন্য কি কোনো ব্রোকার ফি বা চার্জ আছে?' : 'Do home seekers or tenants pay brokerage fees?',
      a: isBn
        ? 'না। বাসা খোঁজা, মালিকের সাথে যোগাযোগ, বুকিং আবেদন এবং ডিজিটাল রিসিট দেখা ভাড়াটিয়াদের জন্য সম্পূর্ণ বিনামূল্যে।'
        : 'No. Browsing listings, applying directly to landlords, and tracking digital receipts is 100% free for seekers and tenants.',
    },
    {
      q: isBn ? '২০+ সিটের বড় মেস বা হোস্টেলের জন্য কোনো সুবিধা আছে?' : 'What if I manage a 20+ bed hostel or mess?',
      a: isBn
        ? 'সাধারণ ১-বাড়ি মালিকদের কোনো ফি নেই। তবে বেশি সিটের হোস্টেল মালিকরা চাইলে অটোমেটিক মাসিক বিল/মিল হিসাবের ঐচ্ছিক প্যাক ব্যবহার করতে পারেন।'
        : 'Regular house and flat owners pay ৳0/month. Shared hostel managers with 20+ rotating beds can optionally enable bulk automated billing inside the Owner Portal.',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="text-center max-w-2xl mx-auto mb-12">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-700 border border-teal-200 mb-3">
          <ShieldCheck className="h-3.5 w-3.5" />
          {isBn ? '০% ব্রোকারেজ · মাসিক ফি নেই' : 'Zero Brokerage · No Monthly Subscriptions'}
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-800 tracking-tight">
          {isBn ? 'সহজ ও স্বচ্ছ সার্ভিস প্যাকেজ' : 'Simple, Pay-As-You-Need Pricing'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-500 leading-relaxed">
          {isBn
            ? 'মূল প্ল্যাটফর্ম আজীবন ফ্রি। কেবল বাসা খালি থাকলে বা নতুন ভাড়াটিয়া ওঠার সময় প্রয়োজন অনুযায়ী সার্ভিস বেছে নিন।'
            : 'Free for seekers, tenants, and everyday homeowners. Pay small one-time fees only when you need extra visibility or move-in support.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-14">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.name}
              className={`relative rounded-3xl bg-white p-7 flex flex-col justify-between transition-all ${
                card.featured
                  ? 'border-2 border-teal-600 shadow-lg'
                  : 'border border-slate-200 shadow-2xs hover:border-slate-300'
              }`}
            >
              {card.featured && card.badge && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full bg-teal-600 px-3.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                  <Zap className="h-3 w-3" /> {card.badge}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500">{card.tag}</span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>

                <h2 className="text-xl font-extrabold text-slate-800">{card.name}</h2>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className={`text-4xl font-black ${card.featured ? 'text-teal-700' : 'text-slate-900'}`}>
                    {card.price}
                  </span>
                  <span className="text-xs text-slate-400">{card.unit}</span>
                </div>

                <p className="mt-3 text-xs text-slate-500 leading-relaxed">{card.desc}</p>

                <ul className="mt-6 space-y-2.5 text-xs text-slate-700 border-t border-slate-100 pt-5">
                  {card.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-teal-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to={card.ctaTo}
                className={`mt-7 inline-flex items-center justify-center gap-1.5 rounded-xl py-3 px-4 text-xs font-bold transition-colors ${
                  card.featured
                    ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                <span>{card.ctaLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
      </div>

      {/* Step-by-Step Guide & Regulations */}
      <div className="rounded-3xl border border-teal-200/80 bg-teal-50/40 p-6 sm:p-8 mb-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-800">
              {isBn ? 'কিভাবে বুস্ট কিনবেন ও প্ল্যাটফর্মের নিয়মাবলি' : 'How Purchasing Works & Service Rules'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'কোনো লুকানো চার্জ নেই — প্রতিটি ধাপ ও রিফান্ড নীতিমালা নিচে দেওয়া হলো।'
                : 'Step-by-step activation flow, moderation rules, and our early-rental refund policy.'}
            </p>
          </div>
          {isAuthenticated && user?.role === 'Owner' && (
            <Link
              to="/portal/owner/properties/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white px-4 py-2 text-xs font-bold shadow-xs shrink-0"
            >
              {isBn ? '+ নতুন প্রোপার্টি যোগ করুন' : '+ Add Property First'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          {[
            {
              step: '01',
              title: isBn ? 'ফ্রি প্রোপার্টি যোগ করুন' : 'List Property Free (৳0)',
              body: isBn
                ? 'মালিক পোর্টাল থেকে বাসা/ফ্ল্যাট/রুম যোগ করুন। অ্যাডমিন তথ্য ও ছবি ভেরিফাই করে অনুমোদন দেবেন।'
                : 'Add your flat, room, or seat in Owner Portal. Admin reviews and approves the listing.',
            },
            {
              step: '02',
              title: isBn ? 'ফ্রি বিজ্ঞাপন তৈরি করুন' : 'Create Free Ad Draft (৳0)',
              body: isBn
                ? 'Advertisements পাতায় গিয়ে আপনার অনুমোদিত বা পেন্ডিং প্রোপার্টির জন্য ফ্রি বিজ্ঞাপন তৈরি করুন।'
                : 'Open Owner Portal → Advertisements and create a free ad draft with rent, deposit & terms.',
            },
            {
              step: '03',
              title: isBn ? 'বুস্ট প্যাক বেছে পেমেন্ট করুন' : 'Pick Boost & Pay Online',
              body: isBn
                ? '৭ দিন (৳২৯৯), ১৪ দিন (৳৮৯৯), বা ৩০ দিন (৳১,৪৯৯) প্যাক সিলেক্ট করে ডিজিটাল পেমেন্ট গেটওয়ে দিয়ে পে করুন।'
                : 'Choose 7d (৳299), 14d (৳899), or 30d (৳1,499) and pay safely via Digital Payment Gateway.',
            },
            {
              step: '04',
              title: isBn ? 'আগে ভাড়া হলে রিফান্ড' : 'Pro-Rata Refund Policy',
              body: isBn
                ? 'মেয়াদের আগেই বাসা ভাড়া হয়ে গেলে Remove & Refund চাপুন — অব্যবহৃত দিনের টাকা রিফান্ড রিকোয়েস্টে চলে যাবে।'
                : 'Rented early? Click Remove & Refund to claim unused days automatically via Admin disbursement.',
            },
          ].map((s) => (
            <div key={s.step} className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <span className="inline-block rounded-lg bg-teal-600/10 text-teal-700 text-[11px] font-extrabold px-2 py-0.5 mb-2">
                STEP {s.step}
              </span>
              <h3 className="text-xs font-bold text-slate-800">{s.title}</h3>
              <p className="mt-1 text-[11px] text-slate-600 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3 text-xs text-slate-600 space-y-1">
          <p className="font-bold text-slate-800">
            {isBn ? 'গুরুত্বপূর্ণ নিয়মাবলি ও শর্ত:' : 'Key Rules & Regulations:'}
          </p>
          <p>
            {isBn
              ? '• প্রোপার্টি ও অ্যাড অ্যাডমিন কর্তৃক অনুমোদিত (Active) হওয়ার পরই পাবলিক সার্চে শীর্ষে দেখাবে। • বাতিল (Rejected) বা সরানো (Removed) অ্যাডে নতুন বুস্ট কেনা যায় না। • নগদ/ব্যাংক ভাড়ার ওপর StaySpace কোনো কমিশন (০%) নেয় না।'
              : '• Public search visibility requires Admin approval on both Property & Ad (PendingModeration ads hold boost rank until approved). • Rejected or Removed ads cannot be boosted. • StaySpace charges 0% commission on direct cash or bank rent.'}
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xs">
        <h2 className="text-lg font-bold text-slate-800 mb-5">
          {isBn ? 'সাধারণ কিছু প্রশ্নোত্তর' : 'Quick Questions & Answers'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {faqs.map((item) => (
            <div key={item.q} className="rounded-2xl bg-slate-50 border border-slate-100 p-5">
              <h3 className="text-sm font-bold text-slate-800">{item.q}</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
