import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AdminLayout } from '../components/layout/AdminLayout'
import AdminLoginPage from '../features/auth/AdminLoginPage'
import DashboardPage from '../features/dashboard/DashboardPage'
import OwnerKycPage from '../features/kyc/OwnerKycPage'
import PropertyModerationPage from '../features/moderation/PropertyModerationPage'
import AdminAdsPage from '../features/ads/AdminAdsPage'
import AdminVacateNoticesPage from '../features/vacate/AdminVacateNoticesPage'
import AdminSafetyPage from '../features/safety/AdminSafetyPage'
import AdminDepositsPage from '../features/deposits/AdminDepositsPage'
import AdminPolicePage from '../features/police/AdminPolicePage'
import SubscriptionsPage from '../features/subscriptions/SubscriptionsPage'
import AuditLogsPage from '../features/audit/AuditLogsPage'
import AdminSecurityPage from '../features/security/AdminSecurityPage'
import AdminMapPage from '../features/map/AdminMapPage'
import AdminTeamPage from '../features/team/AdminTeamPage'
import SignInsPage from '../features/sign-ins/SignInsPage'
import { PolicePortalLayout } from '../features/police-portal/PolicePortalLayout'
import PoliceVerifyPage from '../features/police-portal/PoliceVerifyPage'

export function AdminRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Shared Auth Portal with Actor Switcher (SuperAdmin | Police) */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/police/login" element={<Navigate to="/admin/login?actor=police" replace />} />

        {/* Super Admin Governance Routes */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="kyc" element={<OwnerKycPage />} />
          <Route path="police" element={<AdminPolicePage />} />
          <Route path="moderation" element={<PropertyModerationPage />} />
          <Route path="ads" element={<AdminAdsPage />} />
          <Route path="vacate-notices" element={<AdminVacateNoticesPage />} />
          <Route path="deposits" element={<AdminDepositsPage />} />
          <Route path="safety" element={<AdminSafetyPage />} />
          <Route path="subscriptions" element={<SubscriptionsPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
          <Route path="sign-ins" element={<SignInsPage />} />
          <Route path="team" element={<AdminTeamPage />} />
          <Route path="map" element={<AdminMapPage />} />
          <Route path="security" element={<AdminSecurityPage />} />
        </Route>

        {/* Dedicated Police Officer Verification Routes (Verify Only) */}
        <Route path="/police" element={<PolicePortalLayout />}>
          <Route index element={<PoliceVerifyPage />} />
          <Route path="logs" element={<PoliceVerifyPage />} />
          <Route path="badge" element={<PoliceVerifyPage />} />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
