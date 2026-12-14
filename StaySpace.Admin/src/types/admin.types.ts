export type AdminActorRole = 'SuperAdmin' | 'Police'

export interface AdminUser {
  id: string
  fullName: string
  email: string
  role: AdminActorRole
}

export interface OwnerKycRecord {
  id: string
  ownerId?: string
  ownerName: string
  email: string
  phone: string
  businessName: string
  nidNumber: string
  nidDocumentUrl: string
  nidBackDocumentUrl: string
  rejectionReason: string
  propertyCount: number
  verificationStatus: 'Pending' | 'Verified' | 'Rejected'
  submittedAt: string
}

export interface PropertyModerationItem {
  id: string
  title: string
  ownerName: string
  propertyType: string
  area: string
  city: string
  coverImageUrl: string
  submittedAt: string
  status: 'Pending' | 'Approved' | 'Flagged'
  isPoliceVerified?: boolean
  policeVerifiedAt?: string
  policeVerificationExpiresAt?: string
}

export interface SubscriptionPlan {
  id: string
  name: string
  maxProperties: number
  maxRooms: number
  monthlyPrice: number
  platformCommissionPct: number
  isActive: boolean
}

export interface MonthlyRevenuePoint {
  month: string
  revenue: number
}

export interface SystemAnalytics {
  totalOwners: number
  totalProperties: number
  totalActiveTenants: number
  totalRevenueThisMonth: number
  occupancyRate: number
  pendingKycCount: number
  pendingModerationCount: number
  monthlyRevenueTrend?: MonthlyRevenuePoint[]
}

export interface AuditLog {
  id: string
  action: string
  performedBy: string
  targetId: string
  targetType: string
  timestamp: string
  details: string
}

export interface PagedResult<T> {
  items: T[]
  totalCount: number
  pageNumber: number
  pageSize: number
  totalPages: number
}
