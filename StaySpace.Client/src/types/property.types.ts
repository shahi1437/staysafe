export type PropertyType = 'Hostel' | 'Mess' | 'Apartment' | 'Sublet' | 'Room';
export type RentalTarget = 'WholeFlat' | 'SingleRoom' | 'PerSeat';
export type GenderTarget = 'Male' | 'Female' | 'Family' | 'Any';
export type SeatStatus = 'Available' | 'Reserved' | 'Occupied' | 'Maintenance';
export type BookingStatus = 'Pending' | 'Approved' | 'Rejected' | 'CheckedIn' | 'Cancelled';
export type InvoiceStatus = 'Pending' | 'Paid' | 'PartiallyPaid' | 'Overdue';
export type PaymentMethod = 'Cash' | 'SSLCommerz' | 'bKash' | 'Stripe';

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
  title: string;
  description: string;
  propertyType: PropertyType;
  genderTarget: GenderTarget;
  address: string;
  city: string;
  area: string;
  latitude?: number;
  longitude?: number;
  baseRent: number;
  coverImageUrl?: string;
  amenities: Amenity[];
  images: PropertyImage[];
  rooms: Room[];
  isVerified: boolean;
  isApproved: boolean;
  availableSeatCount: number;
}

export interface PropertySearchFilter {
  query?: string;
  propertyType?: PropertyType;
  rentalTarget?: RentalTarget;
  genderTarget?: GenderTarget;
  minRent?: number;
  maxRent?: number;
  amenities?: string[];
  city?: string;
  area?: string;
  pageNumber: number;
  pageSize: number;
  sortBy?: 'LowestRent' | 'HighestRent' | 'Newest' | 'MostAvailable';
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
  totalPages: number;
}

export interface PropertySearchResult {
  id: string;
  title: string;
  area: string;
  city: string;
  propertyType: PropertyType;
  genderTarget: GenderTarget;
  baseRent: number;
  coverImageUrl?: string;
  availableSeatCount: number;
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

