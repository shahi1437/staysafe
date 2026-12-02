import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Mail, Phone, MapPin, Globe, Share2, MessageCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';

export const Footer: React.FC = () => {
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer className="bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="col-span-1 md:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600">
                <Building2 className="h-5 w-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">
                Stay<span className="text-teal-400">Space</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              Bangladesh's smartest platform for finding and managing hostels, messes, flats, rooms, and single seat rentals.
            </p>
            <div className="mt-6 flex gap-4">
              <Link
                to="/search"
                title="Explore Listings"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 hover:bg-teal-600 hover:text-white transition-colors"
              >
                <Globe className="h-4 w-4" />
              </Link>
              <Link
                to="/pricing"
                title="SaaS Plans"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 hover:bg-teal-600 hover:text-white transition-colors"
              >
                <Share2 className="h-4 w-4" />
              </Link>
              <a
                href="mailto:hello@stayspace.com.bd"
                title="Email Support"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 hover:bg-teal-600 hover:text-white transition-colors"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Explore</h3>
            <ul className="space-y-3 text-sm">
              {[
                { label: 'Find a Room', to: '/search?type=Room' },
                { label: 'Hostel Search', to: '/search?type=Hostel' },
                { label: 'Mess Listings', to: '/search?type=Mess' },
                { label: 'Sublet Listings', to: '/search?type=Sublet' },
                { label: 'Family Apartments', to: '/search?type=Apartment' },
              ].map((item) => (
                <li key={item.label}>
                  <Link to={item.to} className="text-slate-400 hover:text-teal-400 transition-colors">{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">For Owners</h3>
            <ul className="space-y-3 text-sm">
              {['List Your Property', 'Manage Bookings', 'Collect Rent Online', 'Track Occupancy', 'Owner Dashboard'].map((item) => (
                <li key={item}>
                  <Link to="/register?role=owner" className="text-slate-400 hover:text-teal-400 transition-colors">{item}</Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Contact</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2 text-slate-400">
                <MapPin className="h-4 w-4 mt-0.5 text-teal-500 shrink-0" />
                Dhanmondi, Dhaka-1205, Bangladesh
              </li>
              <li>
                <a href="mailto:hello@stayspace.com.bd" className="flex items-center gap-2 text-slate-400 hover:text-teal-400 transition-colors">
                  <Mail className="h-4 w-4 text-teal-500" />
                  hello@stayspace.com.bd
                </a>
              </li>
              <li>
                <a href="tel:+8801700000000" className="flex items-center gap-2 text-slate-400 hover:text-teal-400 transition-colors">
                  <Phone className="h-4 w-4 text-teal-500" />
                  +880 1700-000000
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-slate-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} StaySpace. All rights reserved.
          </p>
          <div className="flex gap-6 text-xs text-slate-500">
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-teal-400 transition-colors">
              Privacy Policy
            </button>
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-teal-400 transition-colors">
              Terms of Service
            </button>
          </div>
        </div>
      </div>

      <Modal
        isOpen={!!legalDoc}
        onClose={() => setLegalDoc(null)}
        title={legalDoc === 'privacy' ? 'StaySpace Privacy Policy' : 'StaySpace Terms of Service'}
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
              <p>Property owners are responsible for accurate seat pricing, verified NID ownership, and fair digital rental agreement execution. Seekers must provide truthful contact and identity details when booking.</p>
              <p>All online advance deposits and rent settlements generate verified payment receipts recorded in the StaySpace billing ledger.</p>
            </>
          )}
        </div>
      </Modal>
    </footer>
  );
};

