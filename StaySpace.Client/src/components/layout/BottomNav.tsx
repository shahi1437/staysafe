import React from 'react';
import { NavLink } from 'react-router-dom';
import { Building2, Home, MessageSquare, Receipt, Search, User, UtensilsCrossed } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';

/** Five places within reach of the thumb. Larger screens keep the menus they have. */
export const BottomNav: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { user, isAuthenticated } = useAuthStore();
  const isOwner = isAuthenticated && user?.role === 'Owner';
  const portal = isOwner ? '/portal/owner' : '/portal/tenant';
  const items = isOwner
    ? [
        { to: portal, end: true, Icon: Home, bn: 'হোম', en: 'Home' },
        { to: `${portal}/properties`, Icon: Building2, bn: 'বাসা', en: 'Homes' },
        { to: `${portal}/invoices`, Icon: Receipt, bn: 'বিল', en: 'Bills' },
        { to: `${portal}/messages`, Icon: MessageSquare, bn: 'মেসেজ', en: 'Chat' },
        { to: '/profile', Icon: User, bn: 'আমি', en: 'Me' },
      ]
    : [
        { to: '/', end: true, Icon: Home, bn: 'হোম', en: 'Home' },
        { to: '/search', Icon: Search, bn: 'খুঁজুন', en: 'Search' },
        { to: '/mess', Icon: UtensilsCrossed, bn: 'মেস', en: 'Mess' },
        { to: isAuthenticated ? `${portal}/messages` : '/login', Icon: MessageSquare, bn: 'মেসেজ', en: 'Chat' },
        { to: isAuthenticated ? portal : '/login?redirect=/portal/tenant', end: true, Icon: User, bn: 'আমি', en: 'Me' },
      ];
  return (
    <>
      <div className="h-16 lg:hidden" aria-hidden="true" />
      <nav aria-label={isBn ? 'মূল মেনু' : 'Main menu'} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {items.map(({ to, end, Icon, bn, en }) => (
          <NavLink key={en} to={to} end={end} className={({ isActive }) => `flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${isActive && !to.startsWith('/login') ? 'text-teal-700' : 'text-slate-600'}`}>
            <Icon className="h-5 w-5" /> {isBn ? bn : en}
          </NavLink>
        ))}
      </nav>
    </>
  );
};
