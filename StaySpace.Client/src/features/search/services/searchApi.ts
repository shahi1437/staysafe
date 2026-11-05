import apiClient from '../../../lib/apiClient';
import type {
  PagedResult,
  PropertySearchFilter,
  PropertySearchResult,
  Property,
} from '../../../types/property.types';

const MOCK_SEARCH_RESULTS: PropertySearchResult[] = [
  {
    id: 'prop-1',
    title: 'Dhanmondi Executive Boys Hostel & Mess',
    area: 'Dhanmondi',
    city: 'Dhaka',
    propertyType: 'Hostel',
    genderTarget: 'Male',
    baseRent: 6500,
    coverImageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&q=70',
    availableSeatCount: 3,
    amenities: ['WiFi', 'Generator', 'Meal', 'CCTV', 'Lift'],
  },
  {
    id: 'prop-2',
    title: 'Bashundhara Girls Academic Residence',
    area: 'Bashundhara R/A',
    city: 'Dhaka',
    propertyType: 'Hostel',
    genderTarget: 'Female',
    baseRent: 7200,
    coverImageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=600&q=70',
    availableSeatCount: 2,
    amenities: ['WiFi', 'AC', 'Meal', 'Security Guard', 'Attached Bath'],
  },
  {
    id: 'prop-3',
    title: 'Mirpur-2 Student & Job Holders Mess',
    area: 'Mirpur',
    city: 'Dhaka',
    propertyType: 'Mess',
    genderTarget: 'Male',
    baseRent: 5200,
    coverImageUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&q=70',
    availableSeatCount: 4,
    amenities: ['WiFi', 'Generator', 'Attached Bath'],
  },
  {
    id: 'prop-4',
    title: 'Uttara Sector 7 Premium 3-BHK Flat',
    area: 'Uttara',
    city: 'Dhaka',
    propertyType: 'Apartment',
    genderTarget: 'Family',
    baseRent: 38000,
    coverImageUrl: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600&q=70',
    availableSeatCount: 1,
    amenities: ['Lift', 'Parking', 'Generator', 'CCTV', 'Balcony'],
  },
  {
    id: 'prop-5',
    title: 'Farmgate University Students Mess',
    area: 'Farmgate',
    city: 'Dhaka',
    propertyType: 'Mess',
    genderTarget: 'Male',
    baseRent: 4800,
    coverImageUrl: 'https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?w=600&q=70',
    availableSeatCount: 5,
    amenities: ['WiFi', 'Meal', 'Daily Cleaning'],
  },
  {
    id: 'prop-6',
    title: 'Mohammadpur Japan Garden City Sublet',
    area: 'Mohammadpur',
    city: 'Dhaka',
    propertyType: 'Sublet',
    genderTarget: 'Any',
    baseRent: 9500,
    coverImageUrl: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=600&q=70',
    availableSeatCount: 1,
    amenities: ['WiFi', 'Lift', 'Attached Bath', 'Balcony'],
  },
];

const MOCK_PROPERTY_DETAIL: Property = {
  id: 'prop-1',
  title: 'Dhanmondi Executive Boys Hostel & Mess',
  description:
    'Premier student and bachelor accommodation located right beside Dhanmondi Road 8. Walking distance from Daffodil International University (DIU), State University, and City College. Includes high-speed 100Mbps fiber internet, full IPS/generator backup during load-shedding, 3-times hygienic buffet meal service, and 24/7 CCTV surveillance.',
  propertyType: 'Hostel',
  genderTarget: 'Male',
  address: 'House 15, Road 8/A',
  city: 'Dhaka',
  area: 'Dhanmondi',
  baseRent: 6500,
  coverImageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70',
  isVerified: true,
  isApproved: true,
  availableSeatCount: 3,
  amenities: [
    { id: '1', name: 'WiFi', icon: 'Wifi' },
    { id: '2', name: 'Generator', icon: 'Zap' },
    { id: '3', name: 'Meal', icon: 'ChefHat' },
    { id: '4', name: 'CCTV', icon: 'ShieldCheck' },
    { id: '5', name: 'Lift', icon: 'DoorOpen' },
  ],
  images: [
    { id: 'img-1', imageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70', isFeatured: true },
    { id: 'img-2', imageUrl: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800&q=70', isFeatured: false },
    { id: 'img-3', imageUrl: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800&q=70', isFeatured: false },
  ],
  rooms: [
    {
      id: 'rm-101',
      roomNumber: '101',
      floorNumber: 1,
      rentalTarget: 'PerSeat',
      baseRent: 6000,
      maxCapacity: 3,
      attachedBath: false,
      balcony: false,
      seats: [
        { id: 's1', seatLabel: 'Bed A (Window)', seatRent: 6500, status: 'Occupied' },
        { id: 's2', seatLabel: 'Bed B (Middle)', seatRent: 6000, status: 'Occupied' },
        { id: 's3', seatLabel: 'Bed C (Door)', seatRent: 6000, status: 'Available' },
      ],
    },
    {
      id: 'rm-204',
      roomNumber: '204',
      floorNumber: 2,
      rentalTarget: 'PerSeat',
      baseRent: 6500,
      maxCapacity: 4,
      attachedBath: true,
      balcony: true,
      seats: [
        { id: 's4', seatLabel: 'Bed A', seatRent: 6500, status: 'Occupied' },
        { id: 's5', seatLabel: 'Bed B', seatRent: 6500, status: 'Occupied' },
        { id: 's6', seatLabel: 'Bed C', seatRent: 6500, status: 'Available' },
        { id: 's7', seatLabel: 'Bed D', seatRent: 6500, status: 'Available' },
      ],
    },
  ],
};

export const searchProperties = async (
  filter: PropertySearchFilter,
): Promise<PagedResult<PropertySearchResult>> => {
  try {
    const params: Record<string, unknown> = { ...filter };
    if (filter.amenities?.length) params.amenities = filter.amenities.join(',');
    const res = await apiClient.get('/client/search', { params });
    return res.data.data;
  } catch {
    // Elegant fallback simulation
    let filtered = [...MOCK_SEARCH_RESULTS];
    if (filter.query) {
      const q = filter.query.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.area.toLowerCase().includes(q) ||
          p.propertyType.toLowerCase().includes(q),
      );
    }
    if (filter.propertyType) {
      filtered = filtered.filter((p) => p.propertyType === filter.propertyType);
    }
    if (filter.genderTarget) {
      filtered = filtered.filter((p) => p.genderTarget === filter.genderTarget);
    }
    if (filter.minRent) {
      filtered = filtered.filter((p) => p.baseRent >= filter.minRent!);
    }
    if (filter.maxRent) {
      filtered = filtered.filter((p) => p.baseRent <= filter.maxRent!);
    }
    return {
      items: filtered,
      totalCount: filtered.length,
      pageNumber: filter.pageNumber || 1,
      pageSize: filter.pageSize || 12,
      totalPages: Math.ceil(filtered.length / (filter.pageSize || 12)) || 1,
    };
  }
};

export const getPropertyDetails = async (id: string): Promise<Property> => {
  try {
    const res = await apiClient.get(`/client/properties/${id}`);
    return res.data.data;
  } catch {
    const match = MOCK_SEARCH_RESULTS.find((p) => p.id === id);
    if (match) {
      return {
        ...MOCK_PROPERTY_DETAIL,
        id: match.id,
        title: match.title,
        area: match.area,
        baseRent: match.baseRent,
        propertyType: match.propertyType,
        genderTarget: match.genderTarget,
        coverImageUrl: match.coverImageUrl,
      };
    }
    return MOCK_PROPERTY_DETAIL;
  }
};
