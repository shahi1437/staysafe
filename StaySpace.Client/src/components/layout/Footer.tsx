import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, ShieldCheck, ArrowUpRight, Sparkles, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '../ui/Modal';
import { BrandLogo } from '../ui/BrandLogo';
import { useI18nStore } from '../../store/i18nStore';
import { toolLinks } from './toolLinks';
import { useAuthStore } from '../../store/authStore';
import { usePwaInstall } from '../../hooks/usePwaInstall';

export const Footer: React.FC = () => {
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);
  const { lang } = useI18nStore();
  const { isAuthenticated, user } = useAuthStore();
  const { canInstallDirect, isIosSafari, isStandalone, promptInstall } = usePwaInstall();
  const isBn = lang === 'bn';
  const isOwner = isAuthenticated && user?.role === 'Owner';

  const exploreLinks = [
    { label: isBn ? 'ফ্যামিলি ফ্ল্যাট' : 'Family Apartments', to: '/search?type=Apartment' },
    { label: isBn ? 'সিঙ্গেল রুম' : 'Single Rooms', to: '/search?type=Room' },
    { label: isBn ? 'সাবলেট ও স্টুডিও' : 'Sublets & Studios', to: '/search?type=Sublet' },
    { label: isBn ? 'শেয়ার্ড মেস' : 'Shared Mess', to: '/search?type=Mess' },
    { label: isBn ? 'হোস্টেল' : 'Hostels', to: '/search?type=Hostel' },
    { label: isBn ? 'মাসিক খরচ হিসাব' : 'Cost Calculator', to: '/budget' },
  ];

  const ownerLinks = [
    {
      label: isBn ? 'প্রোপার্টি যুক্ত করুন (ফ্রি)' : 'List Your Property Free',
      to: isOwner ? '/portal/owner/properties/new' : '/register?role=owner',
    },
    {
      label: isBn ? 'বুকিং ও আবেদন ব্যবস্থাপনা' : 'Manage Bookings',
      to: isOwner ? '/portal/owner/bookings' : '/login',
    },
    {
      label: isBn ? 'লিস্টিং বুস্ট ও প্যাকেজ' : 'Vacancy Boost & Pricing',
      to: isOwner ? '/portal/owner/ads' : '/pricing',
    },
    {
      label: isBn ? 'ভাড়া ও বিল রেকর্ড' : 'Rent & Invoices',
      to: isOwner ? '/portal/owner/invoices' : '/login',
    },
  ];

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800/80">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <Link to="/" className="group inline-block">
              <BrandLogo
                surface="dark"
                subtitle={isBn ? 'বাংলাদেশ আবাসন প্ল্যাটফর্ম' : 'Bangladesh Housing'}
              />
            </Link>

            <p className="text-xs sm:text-sm leading-relaxed text-slate-400 max-w-sm">
              {isBn
                ? 'সারা বাংলাদেশের ৮ বিভাগে দালাল ছাড়াই ফ্যামিলি ফ্ল্যাট, রুম, সাবলেট ও হোস্টেল খোঁজা এবং নিরাপদে পরিচালনা করার বিশ্বস্ত মাধ্যম।'
                : 'Broker-free residential discovery and rental management across all 8 divisions of Bangladesh—for families, professionals, and students.'}
            </p>

            {/* Clean Trust Pills (Replaces dead icon buttons) */}
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                isBn ? '৮ বিভাগ কাভারেজ' : '8 Divisions',
                isBn ? '৳০ ব্রোকারেজ' : '৳0 Brokerage',
                isBn ? 'NID যাচাইকৃত' : 'NID Verified',
              ].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                >
                  <ShieldCheck className="h-3 w-3 text-teal-400" />
                  {badge}
                </span>
              ))}
            </div>
          </div>

          {/* Explore Column */}
          <div className="lg:col-span-2">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">
              {isBn ? 'আবাসন খুঁজুন' : 'Explore'}
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {exploreLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-slate-400 hover:text-teal-400 transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Landlords Column */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">
              {isBn ? 'বাড়ি ও ফ্ল্যাট মালিক' : 'For Property Owners'}
            </h3>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              {ownerLinks.map((item) => (
                <li key={item.label}>
                  <Link
                    to={item.to}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-teal-400 transition-colors"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Coverage & Support Column */}
          <div className="lg:col-span-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">
              {isBn ? 'সহায়তা ও যোগাযোগ' : 'Support & Coverage'}
            </h3>
            <ul className="space-y-3 text-xs sm:text-sm">
              <li className="flex items-start gap-2 text-slate-400">
                <MapPin className="h-4 w-4 mt-0.5 text-teal-400 shrink-0" />
                <span>
                  {isBn
                    ? 'ঢাকা, চট্টগ্রাম, রাজশাহী, সিলেট, খুলনা, বরিশাল, রংপুর ও ময়মনসিংহ'
                    : 'Dhaka & All 8 Divisions, Bangladesh'}
                </span>
              </li>
              <li>
                <a
                  href="mailto:hello@stayspace.com.bd"
                  className="flex items-center gap-2 text-slate-400 hover:text-teal-400 transition-colors"
                >
                  <Mail className="h-4 w-4 text-teal-400 shrink-0" />
                  <span>hello@stayspace.com.bd</span>
                </a>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className="inline-flex items-center gap-1.5 text-teal-400 hover:text-teal-300 font-semibold transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>{isBn ? 'ফি ও সার্ভিস প্যাকেজ দেখুন' : 'View Service Packages'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              {!isStandalone && (canInstallDirect || isIosSafari) && (
                <li>
                  <button
                    type="button"
                    onClick={async () => {
                      if (canInstallDirect) {
                        const res = await promptInstall();
                        if (res === 'accepted') {
                          toast.success(isBn ? 'অ্যাপ ইনস্টল হয়েছে!' : 'StaySpace App installed!');
                        }
                      } else {
                        toast(
                          isBn
                            ? 'Safari নিচের Share বাটনে ট্যাপ করে "Add to Home Screen" দিন।'
                            : 'Tap Safari Share button → "Add to Home Screen" to install.',
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/60 bg-teal-950/60 hover:bg-teal-900/70 px-3 py-1.5 text-xs font-semibold text-teal-300 transition-colors cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>{isBn ? 'অ্যাপ ইনস্টল করুন (PWA)' : 'Install StaySpace App'}</span>
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <nav aria-label={isBn ? 'ভাড়াটিয়ার টুল' : 'Tenant tools'} className="mt-10 flex flex-wrap gap-x-6 gap-y-2.5 border-t border-slate-800/80 pt-6 text-xs sm:text-sm">
          {toolLinks(isBn).map((item) => (
            <Link key={item.to} to={item.to} className="text-slate-400 hover:text-teal-400 transition-colors">
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Bottom Legal Bar (Extra right clearance for floating AI chat button) */}
        <div className="mt-6 border-t border-slate-800/80 pt-6 pr-16 md:pr-20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} StaySpace Bangladesh.{' '}
            {isBn ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'}
          </p>
          <div className="flex items-center gap-5 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-teal-400 transition-colors cursor-pointer"
            >
              {isBn ? 'গোপনীয়তা নীতি' : 'Privacy Policy'}
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-teal-400 transition-colors cursor-pointer"
            >
              {isBn ? 'ব্যবহারের শর্তাবলি' : 'Terms of Service'}
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={!!legalDoc}
        onClose={() => setLegalDoc(null)}
        title={
          legalDoc === 'privacy'
            ? isBn ? 'StaySpace গোপনীয়তা নীতি' : 'StaySpace Privacy Policy'
            : isBn ? 'StaySpace ব্যবহারের শর্তাবলি' : 'StaySpace Terms of Service'
        }
        size="md"
      >
        <div className="p-6 space-y-3 text-sm text-slate-600 leading-relaxed">
          {legalDoc === 'privacy' ? (
            <>
              <p>StaySpace Bangladesh collects account details, booking records, and optional NID verification documents solely for digital tenancy execution and local law-enforcement verification compliance.</p>
              <p>Tenant NID records and residency logs are accessible only to the resident, their verified landlord, authorized Bangladesh Police verification officers, and StaySpace SuperAdmins.</p>
            </>
          ) : (
            <>
              <p>Property owners are responsible for accurate rent pricing, verified ownership, and fair digital rental agreement execution. Applicants must provide truthful contact and identity details when booking.</p>
              <p>All online advance deposits and rent settlements generate verified payment receipts recorded in the StaySpace billing ledger.</p>
            </>
          )}
        </div>
      </Modal>
    </footer>
  );
};
