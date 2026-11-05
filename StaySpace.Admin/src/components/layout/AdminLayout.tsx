import { Outlet, Navigate } from 'react-router-dom'
import { AdminSidebar } from './AdminSidebar'
import { AdminTopbar } from './AdminTopbar'
import { useAdminAuthStore } from '../../store/adminAuthStore'

export function AdminLayout() {
  const { isAuthenticated } = useAdminAuthStore()

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminSidebar />
      <AdminTopbar />
      <main className="min-h-screen pt-14" style={{ marginLeft: '240px' }}>
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
