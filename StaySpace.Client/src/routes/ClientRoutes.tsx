import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { PublicLayout } from '../components/layout/PublicLayout';
import { TenantLayout } from '../components/layout/TenantLayout';
import { OwnerLayout } from '../components/layout/OwnerLayout';
import { Loading } from '../components/ui/PageParts';

// Public pages
import { HomePage } from '../features/guest/HomePage';

// Loaded on first visit, so they do not slow down the first page.
const SearchPage = React.lazy(() => import('../features/search/SearchPage').then((m) => ({ default: m.SearchPage })));
const PropertyDetailPage = React.lazy(() => import('../features/properties/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })));
const LoginPage = React.lazy(() => import('../features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const PricingPage = React.lazy(() => import('../features/pricing/PricingPage').then((m) => ({ default: m.PricingPage })));
const RentBudgetPage = React.lazy(() => import('../features/budget/RentBudgetPage').then((m) => ({ default: m.RentBudgetPage })));
const FavoritesPage = React.lazy(() => import('../features/engagement/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const NotificationsPage = React.lazy(() => import('../features/engagement/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const AccountProfilePage = React.lazy(() => import('../features/profile/AccountProfilePage').then((m) => ({ default: m.AccountProfilePage })));
const PaymentResultPage = React.lazy(() => import('../features/payments/PaymentResultPage').then((m) => ({ default: m.PaymentResultPage })));
const VerifyAgreementPage = React.lazy(() => import('../features/payments/VerifyAgreementPage').then((m) => ({ default: m.VerifyAgreementPage })));
const TenantDashboardPage = React.lazy(() => import('../features/tenant/TenantDashboardPage').then((m) => ({ default: m.TenantDashboardPage })));
const TenantBookingsPage = React.lazy(() => import('../features/tenant/TenantBookingsPage').then((m) => ({ default: m.TenantBookingsPage })));
const TenantInvoicesPage = React.lazy(() => import('../features/tenant/TenantInvoicesPage').then((m) => ({ default: m.TenantInvoicesPage })));
const TenantAgreementPage = React.lazy(() => import('../features/tenant/TenantAgreementPage').then((m) => ({ default: m.TenantAgreementPage })));
const TenantComplaintsPage = React.lazy(() => import('../features/tenant/TenantComplaintsPage').then((m) => ({ default: m.TenantComplaintsPage })));
const TenantProfilePage = React.lazy(() => import('../features/tenant/TenantProfilePage').then((m) => ({ default: m.TenantProfilePage })));
const TenantLeaveNoticePage = React.lazy(() => import('../features/tenant/TenantLeaveNoticePage').then((m) => ({ default: m.TenantLeaveNoticePage })));
const SafetyCenterPage = React.lazy(() => import('../features/tenant/SafetyCenterPage').then((m) => ({ default: m.SafetyCenterPage })));
const MessagesPage = React.lazy(() => import('../features/messaging/MessagesPage').then((m) => ({ default: m.MessagesPage })));
const DepositsPage = React.lazy(() => import('../features/billing/DepositsPage').then((m) => ({ default: m.DepositsPage })));
const OwnerDashboardPage = React.lazy(() => import('../features/owner/OwnerDashboardPage').then((m) => ({ default: m.OwnerDashboardPage })));
const OwnerPropertiesPage = React.lazy(() => import('../features/owner/OwnerPropertiesPage').then((m) => ({ default: m.OwnerPropertiesPage })));
const AddPropertyPage = React.lazy(() => import('../features/owner/AddPropertyPage').then((m) => ({ default: m.AddPropertyPage })));
const EditPropertyPage = React.lazy(() => import('../features/owner/EditPropertyPage').then((m) => ({ default: m.EditPropertyPage })));
const OwnerAdsPage = React.lazy(() => import('../features/owner/OwnerAdsPage').then((m) => ({ default: m.OwnerAdsPage })));
const OwnerTenantsPage = React.lazy(() => import('../features/owner/OwnerTenantsPage').then((m) => ({ default: m.OwnerTenantsPage })));
const OwnerBookingsPage = React.lazy(() => import('../features/owner/OwnerBookingsPage').then((m) => ({ default: m.OwnerBookingsPage })));
const OwnerAllocationsPage = React.lazy(() => import('../features/owner/OwnerAllocationsPage').then((m) => ({ default: m.OwnerAllocationsPage })));
const OwnerInvoicesPage = React.lazy(() => import('../features/owner/OwnerInvoicesPage').then((m) => ({ default: m.OwnerInvoicesPage })));
const OwnerComplaintsPage = React.lazy(() => import('../features/owner/OwnerComplaintsPage').then((m) => ({ default: m.OwnerComplaintsPage })));
const RoommatesPage = React.lazy(() => import('../features/community/RoommatesPage').then((m) => ({ default: m.RoommatesPage })));
const NeighborhoodPage = React.lazy(() => import('../features/community/NeighborhoodPage').then((m) => ({ default: m.NeighborhoodPage })));
const RentIndexPage = React.lazy(() => import('../features/insights/RentIndexPage').then((m) => ({ default: m.RentIndexPage })));
const AreasPage = React.lazy(() => import('../features/insights/AreaPage').then((m) => ({ default: m.AreasPage })));
const AreaPage = React.lazy(() => import('../features/insights/AreaPage').then((m) => ({ default: m.AreaPage })));
const TenantRightsPage = React.lazy(() => import('../features/rights/TenantRightsPage').then((m) => ({ default: m.TenantRightsPage })));
const VisitsPage = React.lazy(() => import('../features/visits/VisitsPage').then((m) => ({ default: m.VisitsPage })));
const OwnerVisitsPage = React.lazy(() => import('../features/visits/OwnerVisitsPage').then((m) => ({ default: m.OwnerVisitsPage })));
const OwnerVerificationPage = React.lazy(() => import('../features/owner/OwnerVerificationPage').then((m) => ({ default: m.OwnerVerificationPage })));
const MessPage = React.lazy(() => import('../features/mess/MessPage').then((m) => ({ default: m.MessPage })));
const NearCampusPage = React.lazy(() => import('../features/insights/NearCampusPage').then((m) => ({ default: m.NearCampusPage })));
const PrivacyPage = React.lazy(() => import('../features/legal/LegalPages').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = React.lazy(() => import('../features/legal/LegalPages').then((m) => ({ default: m.TermsPage })));
const NotFoundPage = React.lazy(() => import('../features/legal/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));
const WantedPage = React.lazy(() => import('../features/living/WantedPage').then((m) => ({ default: m.WantedPage })));
const ComingSoonPage = React.lazy(() => import('../features/living/ComingSoonPage').then((m) => ({ default: m.ComingSoonPage })));
const FitPage = React.lazy(() => import('../features/living/FitPage').then((m) => ({ default: m.FitPage })));
const CheckMessagePage = React.lazy(() => import('../features/living/CheckMessagePage').then((m) => ({ default: m.CheckMessagePage })));
const MovingPage = React.lazy(() => import('../features/living/MovingPage').then((m) => ({ default: m.MovingPage })));
const FamilyPage = React.lazy(() => import('../features/living/FamilyPage').then((m) => ({ default: m.FamilyPage })));
const HomeBoardPage = React.lazy(() => import('../features/living/HomeBoardPage').then((m) => ({ default: m.HomeBoardPage })));
const TogetherPage = React.lazy(() => import('../features/living/TogetherPage').then((m) => ({ default: m.TogetherPage })));
const SeatSwapPage = React.lazy(() => import('../features/living/SeatSwapPage').then((m) => ({ default: m.SeatSwapPage })));
const VisitBuddyPage = React.lazy(() => import('../features/living/VisitBuddyPage').then((m) => ({ default: m.VisitBuddyPage })));
const TenantCardPage = React.lazy(() => import('../features/living/TenantCard').then((m) => ({ default: m.TenantCardPage })));
const OwnerMoneyPage = React.lazy(() => import('../features/owner/OwnerMoneyPage').then((m) => ({ default: m.OwnerMoneyPage })));
const OwnerWidgetPage = React.lazy(() => import('../features/widget/OwnerWidgetPage').then((m) => ({ default: m.OwnerWidgetPage })));
const OwnerEmbedPage = React.lazy(() => import('../features/widget/OwnerEmbedPage').then((m) => ({ default: m.OwnerEmbedPage })));

export const ClientRoutes: React.FC = () => {
  return (
    <React.Suspense fallback={<Loading />}>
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
        <Route path="/budget" element={<RentBudgetPage />} />
        <Route path="/roommates" element={<RoommatesPage />} />
        <Route path="/neighborhood" element={<NeighborhoodPage />} />
        <Route path="/rent-index" element={<RentIndexPage />} />
        <Route path="/areas" element={<AreasPage />} />
        <Route path="/area/:area" element={<AreaPage />} />
        <Route path="/tenant-rights" element={<TenantRightsPage />} />
        <Route path="/visits" element={<VisitsPage />} />
        <Route path="/mess" element={<MessPage />} />
        <Route path="/wanted" element={<WantedPage />} />
        <Route path="/coming-soon" element={<ComingSoonPage />} />
        <Route path="/fit" element={<FitPage />} />
        <Route path="/check-message" element={<CheckMessagePage />} />
        <Route path="/moving" element={<MovingPage />} />
        <Route path="/together" element={<TogetherPage />} />
        <Route path="/seat-swap" element={<SeatSwapPage />} />
        <Route path="/visit-buddy" element={<VisitBuddyPage />} />
        <Route path="/card/:token" element={<TenantCardPage />} />
        <Route path="/family/:token" element={<FamilyPage />} />
        <Route path="/near/:campus" element={<NearCampusPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/payment/result" element={<PaymentResultPage />} />
        <Route path="/verify-agreement" element={<VerifyAgreementPage />} />
        <Route path="/verify-agreement/:code" element={<VerifyAgreementPage />} />
      </Route>

      {/* Shown inside other websites */}
      <Route path="/embed/owner/:ownerId" element={<OwnerEmbedPage />} />

      {/* Auth */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<LoginPage defaultTab="register" />} />

      {/* Tenant Portal */}
      <Route path="/portal/tenant" element={<TenantLayout />}>
        <Route index element={<TenantDashboardPage />} />
        <Route path="profile" element={<TenantProfilePage />} />
        <Route path="bookings" element={<TenantBookingsPage />} />
        <Route path="invoices" element={<TenantInvoicesPage />} />
        <Route path="deposits" element={<DepositsPage mode="tenant" />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="safety" element={<SafetyCenterPage />} />
        <Route path="leave-notice" element={<TenantLeaveNoticePage />} />
        <Route path="agreement" element={<TenantAgreementPage />} />
        <Route path="complaints" element={<TenantComplaintsPage />} />
        <Route path="home" element={<HomeBoardPage />} />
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
        <Route path="verification" element={<OwnerVerificationPage />} />
        <Route path="allocations" element={<OwnerAllocationsPage />} />
        <Route path="invoices" element={<OwnerInvoicesPage />} />
        <Route path="deposits" element={<DepositsPage mode="owner" />} />
        <Route path="messages" element={<MessagesPage />} />
        <Route path="visits" element={<OwnerVisitsPage />} />
        <Route path="widget" element={<OwnerWidgetPage />} />
        <Route path="complaints" element={<OwnerComplaintsPage />} />
        <Route path="money" element={<OwnerMoneyPage />} />
        <Route path="home" element={<HomeBoardPage />} />
      </Route>

      {/* Fallback */}
      <Route element={<PublicLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </React.Suspense>
  );
};

