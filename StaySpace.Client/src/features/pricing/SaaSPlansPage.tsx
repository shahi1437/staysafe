import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Sparkles, Building, Calculator, ArrowRight, ShieldCheck, Zap } from 'lucide-react';
import { useI18nStore } from '../../store/i18nStore';

export const SaaSPlansPage: React.FC = () => {
  const { lang, t } = useI18nStore();
  const [seats, setSeats] = useState(25);
  const [avgRent, setAvgRent] = useState(5500);

  // Revenue simulator calculation
  const totalMonthlyGross = seats * avgRent;
  const platformFee = totalMonthlyGross * 0.03; // 3% fee
  const netEarnings = totalMonthlyGross - platformFee;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-16">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-700 border border-teal-200 mb-3">
          <Sparkles className="h-3.5 w-3.5" />
          {lang === 'bn' ? 'মালিকদের জন্য আধুনিক SaaS প্ল্যাটফর্ম' : 'Modern SaaS Platform for Property Owners'}
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-slate-800 tracking-tight">
          {t('pricing.title', 'StaySpace SaaS বিজনেস মডেল ও প্ল্যান')}
        </h1>
        <p className="mt-4 text-sm sm:text-base text-slate-500 leading-relaxed">
          {t('pricing.subtitle', 'মেস ও হোস্টেল মালিকদের জন্য ডিজিটাল ম্যানেজমেন্ট ও রেভিনিউ অটোমেশন')}
        </p>
      </div>

      {/* Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-20">
        {/* Tier 1: Free Starter */}
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Starter Tier</div>
            <h3 className="text-2xl font-black text-slate-800">Free Trial</h3>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-slate-900">৳0</span>
              <span className="text-xs text-slate-400">/month</span>
            </div>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed">
              {lang === 'bn' ? 'ছোট মেস বা ১টি প্রোপার্টি পরিচালনার জন্য আদর্শ।' : 'Ideal for small bachelor mess or single property owners.'}
            </p>

            <ul className="mt-8 space-y-3 text-xs text-slate-600">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Max 1 Property Listing
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Up to 5 Rooms & 15 Beds
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Standard Search Placement
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> 5.0% Transaction Fee on bKash
              </li>
            </ul>
          </div>

          <Link
            to="/register?role=owner"
            className="mt-8 block text-center rounded-xl bg-slate-100 hover:bg-slate-200 py-3 text-xs font-bold text-slate-800 transition-colors"
          >
            {lang === 'bn' ? 'ফ্রি শুরু করুন' : 'Get Started Free'}
          </Link>
        </div>

        {/* Tier 2: Pro Landlord (Featured) */}
        <div className="relative rounded-3xl bg-white border-2 border-teal-600 p-8 shadow-xl flex flex-col justify-between">
          <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-teal-600 px-3.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm flex items-center gap-1">
            <Zap className="h-3 w-3" /> Most Popular
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-2">Growth Plan</div>
            <h3 className="text-2xl font-black text-slate-800">Pro Landlord</h3>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-teal-700">৳1,999</span>
              <span className="text-xs text-slate-400">/month</span>
            </div>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed">
              {lang === 'bn' ? 'বড় হোস্টেল ও একাধিক প্রোপার্টি মালিকদের জন্য।' : 'For growing hostels and multiple student residential units.'}
            </p>

            <ul className="mt-8 space-y-3 text-xs text-slate-700">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Up to 10 Properties
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Up to 50 Rooms & 150 Beds
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Verified Hostels Priority Placement
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Automated Monthly Invoicing Cycle
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Reduced 3.0% Transaction Fee
              </li>
            </ul>
          </div>

          <Link
            to="/register?role=owner"
            className="mt-8 block text-center rounded-xl bg-teal-600 hover:bg-teal-700 py-3 text-xs font-bold text-white shadow-md shadow-teal-500/20 transition-all"
          >
            {lang === 'bn' ? 'প্রো প্ল্যান বেছে নিন' : 'Choose Pro Plan'}
          </Link>
        </div>

        {/* Tier 3: Enterprise SaaS */}
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm flex flex-col justify-between hover:border-slate-300 transition-all">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Institutional</div>
            <h3 className="text-2xl font-black text-slate-800">Enterprise SaaS</h3>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-slate-900">৳4,999</span>
              <span className="text-xs text-slate-400">/month</span>
            </div>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed">
              {lang === 'bn' ? 'বিশ্ববিদ্যালয় অনুমোদিত বড় ছাত্রাবাস ও রেন্টাল চেইন।' : 'For large commercial university student hostels and campus residences.'}
            </p>

            <ul className="mt-8 space-y-3 text-xs text-slate-600">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> 50+ Properties & Unlimited Beds
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Custom Digital Lease Agreements
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Lowest 1.5% Transaction Fee
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-teal-600 shrink-0" /> Dedicated Account Manager & API
              </li>
            </ul>
          </div>

          <Link
            to="/register?role=owner"
            className="mt-8 block text-center rounded-xl bg-slate-100 hover:bg-slate-200 py-3 text-xs font-bold text-slate-800 transition-colors"
          >
            {lang === 'bn' ? 'এন্টারপ্রাইজ যোগাযোগ' : 'Contact Enterprise'}
          </Link>
        </div>
      </div>

      {/* Interactive Revenue Calculator */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 to-slate-900 text-white p-8 sm:p-12 shadow-xl border border-teal-500/20">
        <div className="flex items-center gap-2.5 text-teal-400 mb-2">
          <Calculator className="h-5 w-5" />
          <span className="text-xs font-bold uppercase tracking-wider">
            {lang === 'bn' ? 'মালিকদের আনুমানিক আয় ক্যালকুলেটর' : 'Owner Revenue & ROI Simulator'}
          </span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
          {lang === 'bn' ? 'StaySpace ব্যবহার করে আপনার মাসিক লাভ হিসাব করুন' : 'Calculate Your Automated Monthly Earnings with StaySpace'}
        </h2>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          {/* Controls */}
          <div className="space-y-6 bg-white/5 p-6 rounded-2xl border border-white/10 backdrop-blur">
            <div>
              <div className="flex justify-between text-xs font-semibold mb-2">
                <span>{lang === 'bn' ? 'মোট সিট সংখ্যা:' : 'Total Beds Capacity:'}</span>
                <span className="text-teal-300 font-bold text-sm">{seats} Seats</span>
              </div>
              <input
                type="range"
                min="5"
                max="150"
                step="5"
                value={seats}
                onChange={(e) => setSeats(Number(e.target.value))}
                className="w-full accent-teal-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold mb-2">
                <span>{lang === 'bn' ? 'গড় মাসিক ভাড়া (টাকা):' : 'Average Rent per Seat (BDT):'}</span>
                <span className="text-teal-300 font-bold text-sm">৳{avgRent.toLocaleString()}</span>
              </div>
              <input
                type="range"
                min="3000"
                max="12000"
                step="500"
                value={avgRent}
                onChange={(e) => setAvgRent(Number(e.target.value))}
                className="w-full accent-teal-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Result Card */}
          <div className="rounded-2xl bg-white p-6 sm:p-8 text-slate-800 shadow-lg">
            <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">
              {lang === 'bn' ? 'আনুমানিক মোট মাসিক কালেকশন' : 'Projected Gross Rent Collection'}
            </p>
            <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-1">
              ৳{totalMonthlyGross.toLocaleString()}
            </p>

            <div className="mt-6 pt-4 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-500">
                <span>Platform Automation Fee (3%):</span>
                <span className="font-semibold text-rose-600">-৳{platformFee.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-800 font-bold text-sm pt-2 border-t border-slate-100">
                <span>{lang === 'bn' ? 'মালিকের নিট আয়:' : 'Owner Net Earnings:'}</span>
                <span className="text-teal-700 text-base">৳{netEarnings.toLocaleString()}/mo</span>
              </div>
            </div>

            <Link
              to="/register?role=owner"
              className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 py-3 text-xs font-bold text-white transition-all shadow-md"
            >
              {lang === 'bn' ? 'মেস রেজিস্টার করুন' : 'List Your Accommodation'} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
