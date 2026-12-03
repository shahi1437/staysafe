import type { PropertySearchFilter, PropertySearchResult } from '../../types/property.types';
import type { QueryChip, SearchSlotExtraction } from './queryParser';

export interface CopilotMemory {
  activeFilter: Partial<PropertySearchFilter>;
  activeChips: QueryChip[];
  lastResults: PropertySearchResult[];
  lastCoords?: { lat: number; lng: number };
  lastNearMe: boolean;
}

export function createEmptyMemory(): CopilotMemory {
  return {
    activeFilter: {},
    activeChips: [],
    lastResults: [],
    lastNearMe: false,
  };
}

export function isResetCommand(raw: string): boolean {
  const q = raw.trim().toLowerCase();
  return /^(?:reset|clear(?:\s+(?:all|filter|filters|search))?|new\s+search|start\s+over|fresh\s+search)$/i.test(q) ||
    /^(?:ফিল্টার\s*(?:মুছো|রিসেট|বাতিল)|নতুন\s*(?:করে\s*)?(?:খোঁজো|সার্চ))$/i.test(q);
}

export function isCompareCommand(raw: string): boolean {
  const q = raw.trim().toLowerCase();
  return /\b(?:compare|comparison|vs|versus|difference\s+between|which\s+is\s+better)\b/i.test(q) ||
    /(?:তুলনা|কোনটা\s*ভালো|পার্থক্য)/i.test(q);
}

export function isSaveAlertCommand(raw: string): boolean {
  const q = raw.trim().toLowerCase();
  return /\b(?:save\s+(?:this\s+)?(?:search|alert|filter)|create\s+alert|notify\s+me\s+for\s+this)\b/i.test(q) ||
    /(?:অ্যালার্ট\s*সেভ|সার্চ\s*সেভ)/i.test(q);
}

/**
 * Resolves commands like "open first one", "open #2", "prothom ta khulo", "open cheapest", or title partial match
 * against previously displayed PropertySearchResult cards.
 */
export function resolveOpenPropertyCommand(
  raw: string,
  lastResults: PropertySearchResult[],
): { matchedIndex: number; property: PropertySearchResult } | null {
  if (!lastResults.length) return null;
  const q = raw.trim().toLowerCase();

  const hasActionVerb =
    /\b(?:open|view|show|select|pick|click|go\s+to|details?|khulo|dakho|dekhao|nibo|choose)\b|খোলো|খুলুন|দেখাও|ওপেন/i.test(
      q,
    ) || /^(?:#?\d|first|second|third|fourth|1st|2nd|3rd|4th)$/i.test(q);

  if (!hasActionVerb) return null;

  // Superlatives against last shown results (checked before ordinals so "cheapest one" doesn't hit #1)
  if (/\b(?:cheapest|lowest|sosta|kom\s*vara|kom\s*dam)\b|সবচেয়ে\s*কম|সস্তা/i.test(q)) {
    let bestIdx = 0;
    for (let i = 1; i < lastResults.length; i++) {
      if (lastResults[i].baseRent < lastResults[bestIdx].baseRent) bestIdx = i;
    }
    return { matchedIndex: bestIdx, property: lastResults[bestIdx] };
  }

  if (/\b(?:verified|best|top|highest\s*rated)\b|ভেরিফায়েড|সেরা/i.test(q)) {
    const idx = lastResults.findIndex((p) => p.isVerified);
    const pickedIdx = idx >= 0 ? idx : 0;
    return { matchedIndex: pickedIdx, property: lastResults[pickedIdx] };
  }

  // Ordinal / number match (separate `#N` cleanly because `#` is non-word so `\b#` fails)
  const ordinalPatterns: [RegExp, number][] = [
    [/(?:^|\s)#\s*1\b|\b(?:first|1st|prothom|1\s*number|1\s*no)\b|^1$|১ম|প্রথম|১\s*নম্বর/i, 0],
    [/(?:^|\s)#\s*2\b|\b(?:second|2nd|ditiyo|2\s*number|2\s*no)\b|^2$|২য়|দ্বিতীয়|২\s*নম্বর/i, 1],
    [/(?:^|\s)#\s*3\b|\b(?:third|3rd|tritiyo|3\s*number|3\s*no)\b|^3$|৩য়|তৃতীয়|৩\s*নম্বর/i, 2],
    [/(?:^|\s)#\s*4\b|\b(?:fourth|4th|choturtho|4\s*number|4\s*no)\b|^4$|৪র্থ|চতুর্থ|৪\s*নম্বর/i, 3],
  ];

  for (const [pat, idx] of ordinalPatterns) {
    if (pat.test(q) && idx < lastResults.length) {
      return { matchedIndex: idx, property: lastResults[idx] };
    }
  }

  // Partial title word match
  for (let i = 0; i < lastResults.length; i++) {
    const words = lastResults[i].title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    if (words.some((w) => q.includes(w))) {
      return { matchedIndex: i, property: lastResults[i] };
    }
  }

  return null;
}

/** Builds readable filter chips directly from a PropertySearchFilter object */
export function buildChipsFromFilter(filter: Partial<PropertySearchFilter>): QueryChip[] {
  const chips: QueryChip[] = [];

  if (filter.query) {
    chips.push({ key: 'location', label: filter.query, labelBn: filter.query });
  } else if (filter.city) {
    chips.push({ key: 'city', label: filter.city, labelBn: filter.city });
  }

  if (filter.latitude !== undefined && filter.longitude !== undefined) {
    const km = filter.radiusKm ?? 10;
    chips.push({
      key: 'gps',
      label: `GPS · Within ${km} km`,
      labelBn: `GPS · ${km} কি.মি. এর মধ্যে`,
    });
  }

  if (filter.minRent !== undefined && filter.maxRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `৳${filter.minRent.toLocaleString()}–৳${filter.maxRent.toLocaleString()}`,
      labelBn: `৳${filter.minRent.toLocaleString()}–৳${filter.maxRent.toLocaleString()}`,
    });
  } else if (filter.maxRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `≤ ৳${filter.maxRent.toLocaleString()}`,
      labelBn: `সর্বোচ্চ ৳${filter.maxRent.toLocaleString()}`,
    });
  } else if (filter.minRent !== undefined) {
    chips.push({
      key: 'budget',
      label: `≥ ৳${filter.minRent.toLocaleString()}`,
      labelBn: `সর্বনিম্ন ৳${filter.minRent.toLocaleString()}`,
    });
  }

  if (filter.propertyType) {
    chips.push({
      key: 'propertyType',
      label: filter.propertyType,
      labelBn: filter.propertyType,
    });
  }

  if (filter.rentalTarget) {
    chips.push({
      key: 'rentalTarget',
      label:
        filter.rentalTarget === 'PerSeat'
          ? 'Per Seat / Bed'
          : filter.rentalTarget === 'WholeFlat'
            ? 'Whole Flat'
            : 'Single Room',
      labelBn:
        filter.rentalTarget === 'PerSeat'
          ? 'প্রতি সিট'
          : filter.rentalTarget === 'WholeFlat'
            ? 'সম্পূর্ণ ফ্ল্যাট'
            : 'সিঙ্গেল রুম',
    });
  }

  if (filter.genderTarget) {
    chips.push({
      key: 'genderTarget',
      label:
        filter.genderTarget === 'Male'
          ? 'Boys / Bachelor'
          : filter.genderTarget === 'Female'
            ? 'Girls / Ladies'
            : filter.genderTarget === 'Family'
              ? 'Family'
              : 'Any',
      labelBn:
        filter.genderTarget === 'Male'
          ? 'ছেলে / ব্যাচেলর'
          : filter.genderTarget === 'Female'
            ? 'মেয়ে / লেডিস'
            : filter.genderTarget === 'Family'
              ? 'ফ্যামিলি'
              : 'যেকোনো',
    });
  }

  if (filter.minRooms) {
    chips.push({
      key: 'minRooms',
      label: `${filter.minRooms}+ Rooms`,
      labelBn: `${filter.minRooms}+ রুম`,
    });
  }

  if (filter.minFlatSizeSqFt) {
    chips.push({
      key: 'sqft',
      label: `${filter.minFlatSizeSqFt}+ sq ft`,
      labelBn: `${filter.minFlatSizeSqFt}+ বর্গফুট`,
    });
  }

  if (filter.amenities?.length) {
    for (const am of filter.amenities) {
      chips.push({ key: `am-${am}`, label: am, labelBn: am });
    }
  }

  if (filter.sortBy === 'LowestRent') {
    chips.push({ key: 'sort', label: 'Lowest Rent First', labelBn: 'কম ভাড়া আগে' });
  } else if (filter.sortBy === 'Newest') {
    chips.push({ key: 'sort', label: 'Newest First', labelBn: 'নতুন আগে' });
  }

  return chips;
}

/**
 * Merges newly extracted search constraints with previous session filters when appropriate
 * (e.g. "room in dhanmondi" followed by "under 6000" or "only girls" or "with wifi").
 */
export function mergeRefinementSlots(
  prev: CopilotMemory,
  slots: SearchSlotExtraction,
): { mergedFilter: Partial<PropertySearchFilter>; didMergePrev: boolean; chips: QueryChip[] } {
  const hasPrev = Object.keys(prev.activeFilter).length > 0;
  const incoming = slots.filter;

  if (!hasPrev) {
    return {
      mergedFilter: { ...incoming },
      didMergePrev: false,
      chips: buildChipsFromFilter(incoming),
    };
  }

  // If user enters a complete fresh multi-facet query with a new location AND new type/gender/budget, start fresh
  const hasNewLocation = Boolean(incoming.query || incoming.city || slots.nearMeIntent);
  const hasMultipleNewConstraints =
    hasNewLocation &&
    [incoming.propertyType, incoming.genderTarget, incoming.maxRent, incoming.minRent].filter(
      (v) => v !== undefined,
    ).length >= 1 &&
    Boolean(prev.activeFilter.query || prev.activeFilter.city || prev.lastNearMe) &&
    prev.activeFilter.query !== incoming.query;

  if (hasMultipleNewConstraints) {
    return {
      mergedFilter: { ...incoming },
      didMergePrev: false,
      chips: buildChipsFromFilter(incoming),
    };
  }

  const next: Partial<PropertySearchFilter> = { ...prev.activeFilter };

  // Location / GPS replacement
  if (slots.nearMeIntent) {
    delete next.query;
    delete next.city;
    delete next.area;
    if (incoming.radiusKm) next.radiusKm = incoming.radiusKm;
    next.sortBy = incoming.sortBy ?? 'Nearest';
  } else if (incoming.query || incoming.city) {
    // New explicit neighborhood/city replaces previous location & previous GPS pin
    delete next.latitude;
    delete next.longitude;
    delete next.radiusKm;
    if (incoming.query) next.query = incoming.query;
    else delete next.query;
    if (incoming.city) next.city = incoming.city;
    else delete next.city;
  }

  // Budget override
  if (incoming.minRent !== undefined || incoming.maxRent !== undefined) {
    next.minRent = incoming.minRent;
    next.maxRent = incoming.maxRent;
  }

  // Facets override
  if (incoming.propertyType !== undefined) next.propertyType = incoming.propertyType;
  if (incoming.rentalTarget !== undefined) next.rentalTarget = incoming.rentalTarget;
  if (incoming.genderTarget !== undefined) next.genderTarget = incoming.genderTarget;
  if (incoming.minRooms !== undefined) next.minRooms = incoming.minRooms;
  if (incoming.minFlatSizeSqFt !== undefined) next.minFlatSizeSqFt = incoming.minFlatSizeSqFt;
  if (incoming.sortBy !== undefined) next.sortBy = incoming.sortBy;

  if (incoming.amenities?.length) {
    const combined = new Set([...(next.amenities ?? []), ...incoming.amenities]);
    next.amenities = Array.from(combined);
  }

  return {
    mergedFilter: next,
    didMergePrev: true,
    chips: buildChipsFromFilter(next),
  };
}

/** Removes a single chip constraint cleanly and rebuilds active chips for live re-querying */
export function removeChipFromFilter(
  prevFilter: Partial<PropertySearchFilter>,
  chipKey: string,
): { nextFilter: Partial<PropertySearchFilter>; nextChips: QueryChip[]; removedGps: boolean } {
  const next: Partial<PropertySearchFilter> = { ...prevFilter };
  let removedGps = false;

  if (chipKey === 'location') delete next.query;
  else if (chipKey === 'city') delete next.city;
  else if (chipKey === 'gps') {
    delete next.latitude;
    delete next.longitude;
    delete next.radiusKm;
    if (next.sortBy === 'Nearest') delete next.sortBy;
    removedGps = true;
  } else if (chipKey === 'budget') {
    delete next.minRent;
    delete next.maxRent;
  } else if (chipKey === 'propertyType') delete next.propertyType;
  else if (chipKey === 'rentalTarget') delete next.rentalTarget;
  else if (chipKey === 'genderTarget') delete next.genderTarget;
  else if (chipKey === 'minRooms') delete next.minRooms;
  else if (chipKey === 'sqft') delete next.minFlatSizeSqFt;
  else if (chipKey === 'sort') delete next.sortBy;
  else if (chipKey.startsWith('am-') && next.amenities?.length) {
    const targetAm = chipKey.slice(3);
    next.amenities = next.amenities.filter((a) => a !== targetAm);
    if (next.amenities.length === 0) delete next.amenities;
  }

  return {
    nextFilter: next,
    nextChips: buildChipsFromFilter(next),
    removedGps,
  };
}
