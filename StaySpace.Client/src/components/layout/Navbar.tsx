import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Home,
  Search,
  Building2,
  LogOut,
  User,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../lib/cn';

export const Navbar: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [dropOpen, setDropOpen] = React.useState(false);

  const handleLogout = () => {
    clearAuth();
    navigate('/');
  };

  const portalHref =
    user?.role === 'Owner' ? '/portal/owner' : '/portal/tenant';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-100 shadow-sm">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600">
              <Building2 className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold text-slate-800">
              Stay<span className="text-teal-600">Space</span>
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-1">
            <Link
              to="/"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Home className="h-4 w-4" /> Home
            </Link>
            <Link
              to="/search"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm text-slate-600 hover:text-teal-600 hover:bg-teal-50 transition-colors"
            >
              <Search className="h-4 w-4" /> Find Space
            </Link>
          </nav>

          {/* Auth area */}
          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <div className="relative">
                <button
                  onClick={() => setDropOpen((p) => !p)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:border-teal-300 hover:bg-teal-50 transition-all"
                >
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-100 text-teal-700 font-semibold text-xs">
                    {user.fullName[0]}
                  </div>
                  <span className="max-w-28 truncate font-medium">{user.fullName}</span>
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                </button>
                {dropOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-100 bg-white py-1 shadow-xl">
                    <Link
                      to={portalHref}
                      className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-teal-50 hover:text-teal-700"
                      onClick={() => setDropOpen(false)}
                    >
                      <User className="h-4 w-4" /> My Portal
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-teal-600 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2.5 text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition-colors shadow-sm"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            onClick={() => setMenuOpen((p) => !p)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-2">
          <Link to="/" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>Home</Link>
          <Link to="/search" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>Find Space</Link>
          {isAuthenticated ? (
            <>
              <Link to={portalHref} className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>My Portal</Link>
              <button onClick={handleLogout} className="block w-full text-left py-2 text-sm text-rose-600">Sign Out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="block py-2 text-sm text-slate-700" onClick={() => setMenuOpen(false)}>Sign In</Link>
              <Link to="/register" className="block py-2 text-sm font-medium text-teal-700" onClick={() => setMenuOpen(false)}>Register</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};

