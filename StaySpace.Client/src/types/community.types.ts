export interface RoommateProfile {
  gender: 'Male' | 'Female';
  sleepSchedule: number;
  foodHabit: number;
  smokes: boolean;
  acceptsSmoker: boolean;
  studyHabit: number;
  cleanliness: number;
  preferredArea: string;
  maxBudget?: number | null;
  bio: string;
  isVisible: boolean;
}

export interface RoommateMatch {
  userId: string;
  firstName: string;
  score: number;
  profile: RoommateProfile;
  requestStatus: 'None' | 'Sent' | 'Received' | 'Accepted' | 'Declined';
}

export interface RoommateRequest {
  id: string;
  isIncoming: boolean;
  otherName: string;
  otherPhone?: string;
  otherEmail?: string;
  message: string;
  status: 'Pending' | 'Accepted' | 'Declined';
  createdAt: string;
}

export interface NeighborhoodAnswer {
  id: string;
  body: string;
  authorName: string;
  authorRole: string;
  canDelete: boolean;
  createdAt: string;
}

export interface NeighborhoodQuestion {
  id: string;
  area: string;
  city: string;
  body: string;
  authorName: string;
  canDelete: boolean;
  createdAt: string;
  answers: NeighborhoodAnswer[];
}

export interface VisitSlot {
  id: string;
  propertyId: string;
  propertyTitle: string;
  propertyAddress: string;
  startsAt: string;
  durationMinutes: number;
  status: string;
  visitorName?: string;
  isMine: boolean;
  /** Both sides compare this at the door. */
  meetCode?: string;
}

export interface RentIndexRow {
  area: string;
  city: string;
  rentalTarget: string;
  sampleSize: number;
  hasEnoughData: boolean;
  averageRent?: number;
  medianRent?: number;
  lowestRent?: number;
  highestRent?: number;
  trend: { month: string; sampleSize: number; averageRent?: number }[];
}

export interface AreaSummary {
  area: string;
  city: string;
  listingCount: number;
}

export interface ListingInsight {
  typicalRent?: number;
  sampleSize: number;
  comparedWith: string;
  isUnusuallyLow: boolean;
  ownerReplyMinutes?: number;
  ownerReplySamples: number;
}

export interface CommutePlace {
  name: string;
  latitude: number;
  longitude: number;
  address?: string;
  area?: string;
  district?: string;
  source?: 'barikoi' | 'osm';
}

export interface CommuteResult {
  propertyId: string;
  distanceKm: number;
  minutes: number;
  isApproximate: boolean;
}
