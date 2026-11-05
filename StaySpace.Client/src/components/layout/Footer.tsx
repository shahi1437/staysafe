import React from 'react';
import { Link } from 'react-router-dom';
import { Building2, Mail, Phone, MapPin, Globe, Share2, MessageCircle } from 'lucide-react';

export const Footer: React.FC = () => (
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
            {[Globe, Share2, MessageCircle].map((Icon, i) => (
              <a
                key={i}
                href="#"
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 hover:bg-teal-600 hover:text-white transition-colors"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">Explore</h3>
          <ul className="space-y-3 text-sm">
            {['Find a Room', 'Hostel Search', 'Mess Listings', 'Sublet Listings', 'Family Apartments'].map((item) => (
              <li key={item}>
                <Link to="/search" className="text-slate-400 hover:text-teal-400 transition-colors">{item}</Link>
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
                <Link to="/register" className="text-slate-400 hover:text-teal-400 transition-colors">{item}</Link>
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
            <li className="flex items-center gap-2 text-slate-400">
              <Mail className="h-4 w-4 text-teal-500" />
              hello@stayspace.com.bd
            </li>
            <li className="flex items-center gap-2 text-slate-400">
              <Phone className="h-4 w-4 text-teal-500" />
              +880 1700-000000
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-12 border-t border-slate-800 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4">
        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} StaySpace. All rights reserved.
        </p>
        <div className="flex gap-6 text-xs text-slate-500">
          <a href="#" className="hover:text-teal-400">Privacy Policy</a>
          <a href="#" className="hover:text-teal-400">Terms of Service</a>
        </div>
      </div>
    </div>
  </footer>
);

