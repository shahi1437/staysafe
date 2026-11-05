import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  BedDouble,
  ReceiptText,
  Wrench,
  LogOut,
  PlusCircle,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../lib/cn';

const NAV_ITEMS = [
  { to: '/portal/owner', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/portal/owner/properties', label: 'My Properties', icon: Building2 },
  { to: '/portal/owner/properties/new', label: 'Add Property', icon: PlusCircle },
  { to: '/portal/owner/bookings', label: 'Booking Requests', icon: CalendarCheck },
  { to: '/portal/owner/allocations', label: 'Room Allocations', icon: BedDouble },
  { to: '/portal/owner/invoices', label: 'Rent Ledger', icon: ReceiptText },
  { to: '/portal/owner/complaints', label: 'Maintenance', icon: Wrench },
];

export const OwnerLayout: React.FC = () => {
  const { user, clearAuth } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    clearAuth();
    navigate('/');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 w-60 bg-slate-900 flex flex-col">
        {/* Logo */}
        <div className="flex items-center gap-2 px-5 py-5 border-b border-slate-800">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-bold text-white">Stay<span className="text-teal-400">Space</span></span>
            <p className="text-xs text-slate-500 -mt-0.5">Owner Portal</p>
          </div>
        </div>

        {/* User info */}
        <div className="px-4 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-600 text-white font-bold">
              {user?.fullName?.[0] ?? 'O'}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.fullName}</p>
              <p className="text-xs text-teal-400 font-medium">Property Owner</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={cn('h-4 w-4', isActive ? 'text-white' : 'text-slate-500')} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Logout */}
        <div className="px-3 py-4 border-t border-slate-800">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:bg-rose-900/50 hover:text-rose-400 transition-all"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="ml-60 flex-1 flex flex-col min-h-screen">
        <main className="flex-1 p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

