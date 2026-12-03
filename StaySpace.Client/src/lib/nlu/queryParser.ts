import type {
  GenderTarget,
  PropertySearchFilter,
  PropertyType,
  RentalTarget,
} from '../../types/property.types';
import { matchBangladeshiLocation, type GeoMatchResult } from './bdGeoIndex';

export interface QueryChip {
  key: string;
  label: string;
  labelBn: string;
}

export interface SearchSlotExtraction {
  filter: Partial<PropertySearchFilter>;
  chips: QueryChip[];
  locationMatch: GeoMatchResult | null;
  nearMeIntent: boolean;
  /** Number of concrete search constraints extracted (location, budget, type, gender, amenities, nearMe, sort) */
  signalCount: number;
  /** Whether phrasing clearly asks to find/show/need accommodation rather than asking a "how-to" UI question */
  isDiscoveryRequest: boolean;
}

const BENGALI_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/** Normalizes Bengali digits, currency shorthands (5k, 5 hajar), and spacing */
export function normalizeBilingualText(raw: string): string {
  let text = raw.trim().replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] ?? d);
  // Remove commas inside digits (e.g., 5,000 -> 5000)
  text = text.replace(/(\d),(?=\d{3}\b)/g, '$1');
  // Convert "5k", "4.5 k", "5 hajar", "5 হাজার" into plain numbers
  text = text.replace(
    /(\d+(?:\.\d+)?)\s*(?:k|hajar|hazar|হাজার)\b/gi,
    (_, num) => String(Math.round(parseFloat(num) * 1000)),
  );
  // Separate number+tk/bdt/taka seamlessly (5000tk -> 5000 tk)
  text = text.replace(/(\d+)(tk|bdt|taka|টাকা)/gi, '$1 $2');
  text = text.replace(/৳\s*(\d+)/g, '$1 tk');
  return text;
}

export function extractBudget(normalizedText: string): {
  minRent?: number;
  maxRent?: number;
} {
  const q = normalizedText.toLowerCase();

  // 1. Range: "4000 to 6000", "4000-6000", "4000 theke 6000", "between 4000 and 6000"
  const rangeMatch = q.match(
    /\b(\d{3,6})\s*(?:-|to|theke|থেকে|and)\s*(\d{3,6})\b/i,
  );
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (a >= 500 && b >= 500) {
      return { minRent: Math.min(a, b), maxRent: Math.max(a, b) };
    }
  }

  // 2. Max cap (English + Banglish + Bengali patterns)
  const capPatterns = [
    /(?:under|below|within|upto|up\s+to|less\s+than|max|maximum|budget|under\s+tk|<=)\s*(\d{3,6})\b/i,
    /\b(\d{3,6})\s*(?:tk|taka|bdt|টাকা)?\s*(?:er\s+moddhe|moddhe|takar\s+kom|er\s+kom|kom|niche|under|below|max|মধ্যে|নিচে|কম)\b/i,
    /(?:কম|সর্বোচ্চ|বাজেট)\s*(\d{3,6})\b/i,
  ];
  for (const pat of capPatterns) {
    const m = q.match(pat);
    if (m) {
      const val = Number(m[1]);
      if (val >= 500) return { maxRent: val };
    }
  }

  // 3. Min floor
  const floorPatterns = [
    /(?:above|over|more\s+than|min|minimum|at\s+least|>=)\s*(\d{3,6})\b/i,
    /\b(\d{3,6})\s*(?:tk|taka|bdt|টাকা)?\s*(?:er\s+beshi|beshi|upore|above|বেশি|উপরে)\b/i,
  ];
  for (const pat of floorPatterns) {
    const m = q.match(pat);
    if (m) {
      const val = Number(m[1]);
      if (val >= 500) return { minRent: val };
    }
  }

  // 4. Explicit currency tag or "around X" without upper/lower word
  const currencyMatch = q.match(
    /(?:around|approx|rent|vara|bhara|ভাড়া)?\s*(\d{3,6})\s*(?:tk|taka|bdt|টাকা)\b/i,
  );
  if (currencyMatch) {
    const val = Number(currencyMatch[1]);
    if (val >= 500) return { maxRent: val };
  }

  // 5. Fallback: standalone plausible rent >= 1200 (ignores road/sector/flat sqft)
  const scrubbed = q.replace(/\b\d+\s*(?:sqft|sft|sq\.?ft|km|bed|beds|room|rooms|seat|seats|road|rd|sector|sec|block|floor)\b/gi, '');
  const bareMatch = scrubbed.match(/\b(\d{4,6})\b/);
  if (bareMatch) {
    const val = Number(bareMatch[1]);
    if (val >= 1200 && val <= 250000) {
      return { maxRent: val };
    }
  }

  return {};
}

const AMENITY_MATCHERS: { name: string; labelBn: string; patterns: RegExp[] }[] = [
  { name: 'WiFi', labelBn: 'ওয়াইফাই', patterns: [/\b(wifi|wi-fi|internet|broadband|fiber|net)\b/i, /ওয়াইফাই|ইন্টারনেট|নেট/] },
  { name: 'AC', labelBn: 'এসি', patterns: [/\b(ac|air\s*condition|aircon)\b/i, /এসি/] },
  { name: 'Generator', labelBn: 'জেনারেটর/আইপিএস', patterns: [/\b(generator|ips|backup|power\s*backup)\b/i, /জেনারেটর|আইপিএস/] },
  { name: 'Meal', labelBn: 'খাবার/মিল', patterns: [/\b(meal|meals|food|khawa|khabar|dining|canteen)\b/i, /(?:^|[\s,])(?:খাবার|মিল|মীল|ডাইনিং)(?:[\s,।]|$)/] },
  { name: 'CCTV', labelBn: 'সিসিটিভি', patterns: [/\b(cctv|cc\s*camera|camera|security|guard)\b/i, /সিসিটিভি|নিরাপত্তা|গার্ড/] },
  { name: 'Lift', labelBn: 'লিফট', patterns: [/\b(lift|elevator)\b/i, /লিফট/] },
  { name: 'Attached Bath', labelBn: 'এটাচড বাথ', patterns: [/\b(attached\s*bath|attach\s*bath|attached|bath)\b/i, /এটাচড|বাথরুম/] },
  { name: 'Parking', labelBn: 'পার্কিং', patterns: [/\b(parking|garage|bike\s*park)\b/i, /পার্কিং|গ্যারেজ/] },
];

const HOW_TO_PATTERNS = [
  /^(how\s+(do|can|to)|where\s+(is|can|to)|what\s+is|tell\s+me\s+how|why\s+is)/i,
  /(kivabe|kmne|kemne|kothay|কিভাবে|কীভাবে|কেমনে|কোথায়)\b/i,
];

const EXPLICIT_NEED_VERBS = /\b(need|want|find|look|looking|show|give|get|suggest|recommend|list|open|lagbe|chai|khuj|khujtesi|dekhaw|dekhao|ase|ache)\b|দরকার|লাগবে|চাই|খুঁজ|দেখাও|আছে/i;

export function extractSearchSlots(rawQuery: string): SearchSlotExtraction {
  const normalized = normalizeBilingualText(rawQuery);
  const q = normalized.toLowerCase();

  const filter: Partial<PropertySearchFilter> = {};
  const chips: QueryChip[] = [];
  let signalCount = 0;

  // 1. Location
  const locationMatch = matchBangladeshiLocation(normalized);
  if (locationMatch) {
    filter.query = locationMatch.queryTerm;
    if (locationMatch.city) {
      filter.city = locationMatch.city;
    }
    chips.push({
      key: 'location',
      label: locationMatch.isFuzzyCorrected
        ? `${locationMatch.queryTerm} (auto-corrected)`
        : locationMatch.queryTerm,
      labelBn: locationMatch.displayLabelBn,
    });
    signalCount++;
  }

  // 2. Budget
  const { minRent, maxRent } = extractBudget(normalized);
  if (minRent !== undefined) {
    filter.minRent = minRent;
    signalCount++;
  }
  if (maxRent !== undefined) {
    filter.maxRent = maxRent;
    signalCount++;
  }
  if (minRent !== undefined && maxRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `৳${minRent.toLocaleString()}–৳${maxRent.toLocaleString()}`,
      labelBn: `৳${minRent.toLocaleString()}–৳${maxRent.toLocaleString()}`,
    });
  } else if (maxRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `≤ ৳${maxRent.toLocaleString()}`,
      labelBn: `সর্বোচ্চ ৳${maxRent.toLocaleString()}`,
    });
  } else if (minRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `≥ ৳${minRent.toLocaleString()}`,
      labelBn: `সর্বনিম্ন ৳${minRent.toLocaleString()}`,
    });
  }

  // 3. Property Type & Rental Target
  let explicitPropertyType: PropertyType | undefined;
  let explicitRentalTarget: RentalTarget | undefined;

  if (/\bhostel\b|হোস্টেল/i.test(q)) {
    explicitPropertyType = 'Hostel';
  } else if (/\bmess\b|মেস/i.test(q)) {
    explicitPropertyType = 'Mess';
  } else if (/\b(sublet|studio|paying\s*guest)\b|সাবলেট|স্টুডিও/i.test(q)) {
    explicitPropertyType = 'Sublet';
  } else if (/\b(flat|apartment|apt|bhk|basha|bari)\b|ফ্ল্যাট|অ্যাপার্টমেন্ট|ফ্যামিলি\s*বাসা/i.test(q)) {
    explicitPropertyType = 'Apartment';
  } else if (/\b(single\s*room|private\s*room)\b|সিঙ্গেল\s*রুম/i.test(q)) {
    explicitRentalTarget = 'SingleRoom';
  }

  if (
    /\b(per\s*seat|seat|seats)\b|সিট/i.test(q) ||
    ((/\b(bed|beds)\b|বেড/i.test(q)) && !/\b\d+\s*(?:bed|beds)\b/i.test(q) && explicitPropertyType !== 'Apartment')
  ) {
    explicitRentalTarget = 'PerSeat';
  } else if (/\b(whole\s*flat|entire\s*flat|full\s*flat)\b|পুরো\s*ফ্ল্যাট/i.test(q)) {
    explicitRentalTarget = 'WholeFlat';
  }

  if (explicitPropertyType) {
    filter.propertyType = explicitPropertyType;
    chips.push({
      key: 'propertyType',
      label: explicitPropertyType,
      labelBn: explicitPropertyType,
    });
    signalCount++;
  }
  if (explicitRentalTarget) {
    filter.rentalTarget = explicitRentalTarget;
    chips.push({
      key: 'rentalTarget',
      label: explicitRentalTarget === 'PerSeat' ? 'Per Seat / Bed' : explicitRentalTarget === 'WholeFlat' ? 'Whole Flat' : 'Single Room',
      labelBn: explicitRentalTarget === 'PerSeat' ? 'প্রতি সিট' : explicitRentalTarget === 'WholeFlat' ? 'সম্পূর্ণ ফ্ল্যাট' : 'সিঙ্গেল রুম',
    });
    signalCount++;
  }

  // 4. Gender Target
  let genderTarget: GenderTarget | undefined;
  if (/\b(female|girl|girls|ladies|lady|women|woman)\b|মেয়ে|মেয়েদের|ছাত্রী|মহিলা/i.test(q)) {
    genderTarget = 'Female';
  } else if (/\b(bachelor|boys|boy|male|men|gent|gents)\b|ছেলে|ছেলেদের|ছাত্র|ব্যাচেলর/i.test(q)) {
    genderTarget = 'Male';
  } else if (/\b(family|couple|married)\b|ফ্যামিলি|পরিবার/i.test(q)) {
    genderTarget = 'Family';
  }

  if (genderTarget) {
    filter.genderTarget = genderTarget;
    chips.push({
      key: 'genderTarget',
      label: genderTarget === 'Male' ? 'Boys / Bachelor' : genderTarget === 'Female' ? 'Girls / Ladies' : 'Family',
      labelBn: genderTarget === 'Male' ? 'ছেলে / ব্যাচেলর' : genderTarget === 'Female' ? 'মেয়ে / লেডিস' : 'ফ্যামিলি',
    });
    signalCount++;
  }

  // 5. Room count & Flat Size
  const roomCountMatch = q.match(/\b(\d)\s*(?:bed|beds|bhk|bedroom|bedrooms|rooms)\b/i);
  if (roomCountMatch) {
    const rooms = Number(roomCountMatch[1]);
    if (rooms >= 1 && rooms <= 12) {
      filter.minRooms = rooms;
      chips.push({ key: 'minRooms', label: `${rooms}+ Rooms`, labelBn: `${rooms}+ রুম` });
      signalCount++;
    }
  }
  const sizeMatch = q.match(/\b(\d{3,4})\s*(?:sqft|sft|sq\.?ft)\b/i);
  if (sizeMatch) {
    const sqft = Number(sizeMatch[1]);
    if (sqft >= 200) {
      filter.minFlatSizeSqFt = sqft;
      chips.push({ key: 'sqft', label: `${sqft}+ sq ft`, labelBn: `${sqft}+ বর্গফুট` });
      signalCount++;
    }
  }

  // 6. Amenities
  const matchedAmenities: string[] = [];
  for (const am of AMENITY_MATCHERS) {
    if (am.patterns.some((pat) => pat.test(normalized))) {
      matchedAmenities.push(am.name);
      chips.push({ key: `am-${am.name}`, label: am.name, labelBn: am.labelBn });
    }
  }
  if (matchedAmenities.length > 0) {
    filter.amenities = matchedAmenities;
    signalCount += matchedAmenities.length;
  }

  // 7. Radius, Sort, & Near Me
  const nearMeIntent = /\b(near\s*me|nearby|closest|around\s*me|gps|location)\b|আমার\s*কাছে|আশেপাশে|কাছাকাছি/i.test(q);
  if (nearMeIntent) {
    filter.sortBy = 'Nearest';
    chips.push({ key: 'nearMe', label: 'Near My GPS', labelBn: 'আমার কাছাকাছি (GPS)' });
    signalCount++;
  }

  const radiusMatch = q.match(/\b(\d{1,2})\s*km\b/i);
  if (radiusMatch) {
    const km = Number(radiusMatch[1]);
    if (km >= 1 && km <= 50) {
      filter.radiusKm = km;
      chips.push({ key: 'radius', label: `Within ${km} km`, labelBn: `${km} কি.মি.` });
      signalCount++;
    }
  }

  if (/\b(cheap|cheapest|lowest|low\s*rent|budget\s*friendly|affordable|sosta|kom\s*dam)\b|সস্তা|কম\s*ভাড়া|কম\s*দাম/i.test(q)) {
    filter.sortBy = 'LowestRent';
    chips.push({ key: 'sort', label: 'Lowest Rent First', labelBn: 'সবচেয়ে কম ভাড়া আগে' });
    signalCount++;
  } else if (/\b(newest|latest|recent|notun)\b|নতুন\s*লিস্টিং/i.test(q)) {
    filter.sortBy = 'Newest';
    chips.push({ key: 'sort', label: 'Newest First', labelBn: 'নতুন লিস্টিং' });
    signalCount++;
  }

  // Generic housing keyword presence (e.g. "room", "flat", "basha", "stay")
  const hasGenericAccommodationWord = /\b(room|rooms|seat|seats|bed|hostel|mess|flat|sublet|apartment|basha|bari|bhara|vara|accom|accommodation|stay|house|home)\b|রুম|সিট|মেস|হোস্টেল|বাসা|ফ্ল্যাট|সাবলেট/i.test(q);
  const isHowTo = HOW_TO_PATTERNS.some((p) => p.test(q));
  const hasNeedVerb = EXPLICIT_NEED_VERBS.test(q);

  const isDiscoveryRequest =
    signalCount > 0 ||
    (!isHowTo && hasGenericAccommodationWord && hasNeedVerb);

  return {
    filter,
    chips,
    locationMatch,
    nearMeIntent,
    signalCount,
    isDiscoveryRequest,
  };
}
