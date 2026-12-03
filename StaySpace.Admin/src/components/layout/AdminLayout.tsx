import { useState } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { AdminSidebar } from './AdminSidebar'
import { AdminTopbar } from './AdminTopbar'
import { useAdminAuthStore } from '../../store/adminAuthStore'

export function AdminLayout() {
  const { isAuthenticated, user } = useAdminAuthStore()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login" replace />
  }

  if (user.role === 'Police') {
    return <Navigate to="/police" replace />
  }

  if (user.role !== 'SuperAdmin') {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminSidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
      <AdminTopbar onMenuClick={() => setMobileNavOpen(true)} />
      <main className="min-h-screen pt-14 lg:pl-60">
        <div className="p-4 sm:p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
