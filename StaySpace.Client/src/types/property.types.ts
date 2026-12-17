export type PropertyType = 'Hostel' | 'Mess' | 'Apartment' | 'Sublet' | 'Room';
export type RentalTarget = 'WholeFlat' | 'SingleRoom' | 'PerSeat';
export type GenderTarget = 'Male' | 'Female' | 'Family' | 'Any';
export type SeatStatus = 'Available' | 'Reserved' | 'Occupied' | 'Maintenance';
export type BookingStatus = 'Pending' | 'Approved' | 'Rejected' | 'CheckedIn' | 'Cancelled' | 'Completed';
export type InvoiceStatus = 'Pending' | 'Paid' | 'PartiallyPaid' | 'Overdue';
export type PaymentMethod = 'Cash' | 'DigitalPayment' | 'Card' | 'SSLCommerz' | 'bKash' | 'Stripe' | 'Nagad';

export interface Amenity {
  id: string;
  name: string;
  icon: string;
}

export interface Seat {
  id: string;
  seatLabel: string;
  seatRent: number;
  status: SeatStatus;
}

export interface Room {
  id: string;
  roomNumber: string;
  floorNumber: number;
  rentalTarget: RentalTarget;
  baseRent: number;
  maxCapacity: number;
  attachedBath: boolean;
  balcony: boolean;
  seats: Seat[];
}

export interface PropertyImage {
  id: string;
  imageUrl: string;
  isFeatured: boolean;
}

export interface Property {
  id: string;
  ownerId?: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  title: string;
  description: string;
  propertyType: PropertyType;
  genderTarget: GenderTarget;
  rentalTarget?: RentalTarget;
  address: string;
  city: string;
  area: string;
  houseHoldingNumber?: string;
  latitude?: number;
  longitude?: number;
  /** No pin from the owner: the point is the middle of the area. */
  isApproximateLocation?: boolean;
  flatSizeSqFt?: number;
  roomCount?: number;
  baseRent: number;
  gasBill?: number;
  waterBill?: number;
  termsAndConditions?: string;
  coverImageUrl?: string;
  amenities: (Amenity | string)[];
  images: (PropertyImage | string)[];
  rooms: Room[];
  isVerified: boolean;
  isPoliceVerified?: boolean;
  policeVerifiedAt?: string;
  policeVerificationExpiresAt?: string;
  isApproved: boolean;
  isActive?: boolean;
  lastConfirmedAt?: string;
  videoUrl?: string;
  isBoosted?: boolean;
  averageRating?: number;
  reviewCount?: number;
  availableSeatCount: number;
}

export interface PropertySearchFilter {
  query?: string;
  propertyType?: PropertyType;
  rentalTarget?: RentalTarget;
  genderTarget?: GenderTarget;
  minRent?: number;
  maxRent?: number;
  minFlatSizeSqFt?: number;
  maxFlatSizeSqFt?: number;
  minRooms?: number;
  amenities?: string[];
  bachelorsOk?: boolean;
  city?: string;
  area?: string;
  latitude?: number;
  longitude?: number;
  /** No pin from the owner: the point is the middle of the area. */
  isApproximateLocation?: boolean;
  radiusKm?: number;
  pageNumber: number;
  pageSize: number;
  sortBy?: 'Nearest' | 'LowestRent' | 'HighestRent' | 'Newest' | 'MostAvailable';
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
  isRelatedFallback?: boolean;
  relatedSuggestions?: T[];
  queryElapsedMs?: number;
  apiOffline?: boolean;
}

export interface PropertySearchResult {
  id: string;
  title: string;
  area: string;
  city: string;
  address?: string;
  propertyType: PropertyType;
  genderTarget: GenderTarget;
  rentalTarget?: RentalTarget;
  flatSizeSqFt?: number;
  roomCount?: number;
  baseRent: number;
  coverImageUrl?: string;
  availableSeatCount: number;
  totalSeatCount?: number;
  isVerified?: boolean;
  isPoliceVerified?: boolean;
  policeVerifiedAt?: string;
  policeVerificationExpiresAt?: string;
  isBoosted?: boolean;
  latitude?: number;
  longitude?: number;
  /** No pin from the owner: the point is the middle of the area. */
  isApproximateLocation?: boolean;
  distanceKm?: number;
  averageRating?: number;
  reviewCount?: number;
  amenities: string[];
}

export interface Booking {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  roomId?: string;
  seatId?: string;
  roomNumber?: string;
  seatLabel?: string;
  moveInDate: string;
  status: BookingStatus;
  bookingFee: number;
  isDepositPaid?: boolean;
  depositTransactionId?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  month: number;
  year: number;
  rentAmount: number;
  utilityAmount: number;
  previousDue: number;
  totalAmount: number;
  status: InvoiceStatus;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: PaymentMethod;
}

export interface Complaint {
  id: string;
  propertyId: string;
  category: string;
  title: string;
  description: string;
  status: 'Pending' | 'InProgress' | 'Resolved';
  createdAt: string;
  resolvedAt?: string;
}

export interface Advertisement {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyArea: string;
  propertyCity: string;
  coverImageUrl?: string;
  ownerId: string;
  ownerName: string;
  title: string;
  description: string;
  monthlyRent: number;
  gasBill: number;
  waterBill: number;
  securityDeposit: number;
  termsAndConditions?: string;
  durationDays: number;
  packageFee: number;
  startDate: string;
  endDate: string;
  remainingDays: number;
  status: string;
  isApprovedByAdmin: boolean;
  isBoosted: boolean;
  boostExpiresAt?: string;
  boostPriority: number;
  createdAt: string;
}

export interface AdvertisementPayment {
  id: string;
  advertisementId: string;
  advertisementTitle: string;
  paymentType: string;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionId: string;
  receiptNumber: string;
  paidAt: string;
}

export interface RefundRecord {
  id: string;
  advertisementId: string;
  advertisementTitle: string;
  ownerId: string;
  totalPaidAmount: number;
  totalDays: number;
  usedDays: number;
  remainingDays: number;
  refundAmount: number;
  status: 'Pending' | 'Processed' | 'Rejected' | string;
  reason: string;
  createdAt: string;
  processedAt?: string;
  adminNote?: string;
}

export interface PropertyReview {
  id: string;
  propertyId: string;
  reviewerId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  isVerifiedTenant: boolean;
  createdAt: string;
}

export interface PropertyReviewsSummary {
  averageRating: number;
  reviewCount: number;
  canReview: boolean;
  reviews: PropertyReview[];
}

export interface SavedSearchItem {
  id: string;
  label: string;
  city?: string;
  area?: string;
  maxRent?: number;
  latitude?: number;
  longitude?: number;
  /** No pin from the owner: the point is the middle of the area. */
  isApproximateLocation?: boolean;
  radiusKm: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  targetUrl?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreference {
  nearbyAlertsEnabled: boolean;
  bookingAlertsEnabled: boolean;
  paymentAlertsEnabled: boolean;
  emailDigestEnabled: boolean;
}

