import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PublicLayout } from '../components/layout/PublicLayout';
import { TenantLayout } from '../components/layout/TenantLayout';
import { OwnerLayout } from '../components/layout/OwnerLayout';

// Public pages
import { HomePage } from '../features/guest/HomePage';
import { SearchPage } from '../features/search/SearchPage';
import { PropertyDetailPage } from '../features/properties/PropertyDetailPage';
import { LoginPage } from '../features/auth/LoginPage';
import { PricingPage } from '../features/pricing/PricingPage';
import { FavoritesPage } from '../features/engagement/FavoritesPage';
import { NotificationsPage } from '../features/engagement/NotificationsPage';
import { AccountProfilePage } from '../features/profile/AccountProfilePage';
import { PaymentResultPage } from '../features/payments/PaymentResultPage';

const SafetyHubPage = lazy(() =>
  import('../features/safety/SafetyHubPage').then((m) => ({ default: m.SafetyHubPage })),
);
const PublicSafetySharePage = lazy(() =>
  import('../features/safety/PublicSafetySharePage').then((m) => ({ default: m.PublicSafetySharePage })),
);
const AgreementsPage = lazy(() =>
  import('../features/agreements/AgreementsPage').then((m) => ({ default: m.AgreementsPage })),
);
const PublicAgreementVerifyPage = lazy(() =>
  import('../features/agreements/PublicAgreementVerifyPage').then((m) => ({ default: m.PublicAgreementVerifyPage })),
);
const ChatAndDepositsPage = lazy(() =>
  import('../features/roadmap/ChatAndDepositsPage').then((m) => ({ default: m.ChatAndDepositsPage })),
);
const InsightsAndToolsPage = lazy(() =>
  import('../features/roadmap/InsightsAndToolsPage').then((m) => ({ default: m.InsightsAndToolsPage })),
);
const TenantRightsAndPrivacyPage = lazy(() =>
  import('../features/roadmap/TenantRightsAndPrivacyPage').then((m) => ({ default: m.TenantRightsAndPrivacyPage })),
);
const AreaLandingPage = lazy(() =>
  import('../features/roadmap/AreaLandingPage').then((m) => ({ default: m.AreaLandingPage })),
);

// Tenant pages
import { TenantDashboardPage } from '../features/tenant/TenantDashboardPage';
import { TenantBookingsPage } from '../features/tenant/TenantBookingsPage';
import { TenantInvoicesPage } from '../features/tenant/TenantInvoicesPage';
import { TenantAgreementPage } from '../features/tenant/TenantAgreementPage';
import { TenantComplaintsPage } from '../features/tenant/TenantComplaintsPage';
import { TenantProfilePage } from '../features/tenant/TenantProfilePage';
import { TenantLeaveNoticePage } from '../features/tenant/TenantLeaveNoticePage';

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

export const ClientRoutes: React.FC = () => {
  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-teal-600" />
        </div>
      }
    >
    <Routes>
      {/* Public Pages */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/property/:id" element={<PropertyDetailPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/profile" element={<AccountProfilePage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/business-model" element={<PricingPage />} />
        <Route path="/payment/result" element={<PaymentResultPage />} />
        <Route path="/safety/share/:token" element={<PublicSafetySharePage />} />
        <Route path="/agreements/verify/:code" element={<PublicAgreementVerifyPage />} />
        <Route path="/insights" element={<InsightsAndToolsPage />} />
        <Route path="/tenant-rights" element={<TenantRightsAndPrivacyPage />} />
        <Route path="/area/:areaSlug" element={<AreaLandingPage />} />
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
        <Route path="leave-notice" element={<TenantLeaveNoticePage />} />
        <Route path="agreement" element={<TenantAgreementPage />} />
        <Route path="agreements" element={<AgreementsPage />} />
        <Route path="chat" element={<ChatAndDepositsPage />} />
        <Route path="deposits" element={<ChatAndDepositsPage />} />
        <Route path="complaints" element={<TenantComplaintsPage />} />
        <Route path="safety" element={<SafetyHubPage />} />
      </Route>
      <Route path="/portal/safety" element={<Navigate to="/portal/tenant/safety" replace />} />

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
        <Route path="agreements" element={<AgreementsPage />} />
        <Route path="chat" element={<ChatAndDepositsPage />} />
        <Route path="deposits" element={<ChatAndDepositsPage />} />
        <Route path="complaints" element={<OwnerComplaintsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
};

