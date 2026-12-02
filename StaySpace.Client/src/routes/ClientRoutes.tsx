import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { TenantLayout } from '../components/layout/TenantLayout';
import { OwnerLayout } from '../components/layout/OwnerLayout';

// Public pages
import { HomePage } from '../features/guest/HomePage';
import { SearchPage } from '../features/search/SearchPage';
import { PropertyDetailPage } from '../features/properties/PropertyDetailPage';
import { LoginPage } from '../features/auth/LoginPage';
import { CommandCenterPage } from '../features/commandCenter/CommandCenterPage';
import { SaaSPlansPage } from '../features/pricing/SaaSPlansPage';
import { FavoritesPage } from '../features/engagement/FavoritesPage';
import { NotificationsPage } from '../features/engagement/NotificationsPage';
import { AccountProfilePage } from '../features/profile/AccountProfilePage';

// Tenant pages
import { TenantDashboardPage } from '../features/tenant/TenantDashboardPage';
import { TenantBookingsPage } from '../features/tenant/TenantBookingsPage';
import { TenantInvoicesPage } from '../features/tenant/TenantInvoicesPage';
import { TenantAgreementPage } from '../features/tenant/TenantAgreementPage';
import { TenantComplaintsPage } from '../features/tenant/TenantComplaintsPage';
import { TenantProfilePage } from '../features/tenant/TenantProfilePage';

// Owner pages
import { OwnerDashboardPage } from '../features/owner/OwnerDashboardPage';
import { OwnerPropertiesPage } from '../features/owner/OwnerPropertiesPage';
import { AddPropertyPage } from '../features/owner/AddPropertyPage';
import { EditPropertyPage } from '../features/owner/EditPropertyPage';
import { OwnerAdsPage } from '../features/owner/OwnerAdsPage';
import { OwnerTenantsPage } from '../features/owner/OwnerTenantsPage';
import { OwnerBookingsPage } from '../features/owner/OwnerBookingsPage';
import { OwnerAllocationsPage } from '../features/owner/OwnerAllocationsPage';
import { OwnerInvoicesPage } from '../features/owner/OwnerInvoicesPage';
import { OwnerComplaintsPage } from '../features/owner/OwnerComplaintsPage';

// Police Verification Portal
import { PoliceLayout } from '../features/police/PoliceLayout';
import { PolicePortalPage } from '../features/police/PolicePortalPage';

export const ClientRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Public Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/property/:id" element={<PropertyDetailPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/profile" element={<AccountProfilePage />} />
        <Route path="/command-center" element={<CommandCenterPage />} />
        <Route path="/demo" element={<CommandCenterPage />} />
        <Route path="/pricing" element={<SaaSPlansPage />} />
      </Route>

      {/* Auth */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<LoginPage defaultTab="register" />} />

      {/* Tenant Portal */}
      <Route path="/portal/tenant" element={<TenantLayout />}>
        <Route index element={<TenantDashboardPage />} />
        <Route path="profile" element={<TenantProfilePage />} />
        <Route path="bookings" element={<TenantBookingsPage />} />
        <Route path="invoices" element={<TenantInvoicesPage />} />
        <Route path="agreement" element={<TenantAgreementPage />} />
        <Route path="complaints" element={<TenantComplaintsPage />} />
      </Route>

      {/* Owner Portal */}
      <Route path="/portal/owner" element={<OwnerLayout />}>
        <Route index element={<OwnerDashboardPage />} />
        <Route path="properties" element={<OwnerPropertiesPage />} />
        <Route path="properties/new" element={<AddPropertyPage />} />
        <Route path="properties/:id/edit" element={<EditPropertyPage />} />
        <Route path="ads" element={<OwnerAdsPage />} />
        <Route path="bookings" element={<OwnerBookingsPage />} />
        <Route path="tenants" element={<OwnerTenantsPage />} />
        <Route path="allocations" element={<OwnerAllocationsPage />} />
        <Route path="invoices" element={<OwnerInvoicesPage />} />
        <Route path="complaints" element={<OwnerComplaintsPage />} />
      </Route>

      {/* Police Verification Portal */}
      <Route path="/portal/police" element={<PoliceLayout />}>
        <Route index element={<PolicePortalPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

