import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AdminLayout } from '../components/layout/AdminLayout'
import AdminLoginPage from '../features/auth/AdminLoginPage'
import DashboardPage from '../features/dashboard/DashboardPage'
import OwnerKycPage from '../features/kyc/OwnerKycPage'
import PropertyModerationPage from '../features/moderation/PropertyModerationPage'
import AdminAdsPage from '../features/ads/AdminAdsPage'
import AdminPolicePage from '../features/police/AdminPolicePage'
import SubscriptionsPage from '../features/subscriptions/SubscriptionsPage'
import AuditLogsPage from '../features/audit/AuditLogsPage'

export function AdminRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Protected — AdminLayout handles the auth redirect */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="kyc" element={<OwnerKycPage />} />
          <Route path="police" element={<AdminPolicePage />} />
          <Route path="moderation" element={<PropertyModerationPage />} />
          <Route path="ads" element={<AdminAdsPage />} />
          <Route path="subscriptions" element={<SubscriptionsPage />} />
          <Route path="audit" element={<AuditLogsPage />} />
        </Route>

        {/* Catch-all → redirect to admin */}
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
