import apiClient from '../../lib/apiClient';
import { searchProperties } from '../../features/search/services/searchApi';
import type { PropertySearchFilter, PropertySearchResult } from '../../types/property.types';
import { queryStaySpaceAI, type AIResponse } from '../aiAssistantEngine';
import {
  buildChipsFromFilter,
  createEmptyMemory,
  isCompareCommand,
  isResetCommand,
  isSaveAlertCommand,
  mergeRefinementSlots,
  removeChipFromFilter,
  resolveOpenPropertyCommand,
  type CopilotMemory,
} from './conversationMemory';
import { extractSearchSlots } from './queryParser';
import {
  tryHandlePortalQuery,
  type PortalAuthContext,
  type PortalSummaryCard,
} from './portalCopilot';

export interface CopilotResponse extends AIResponse {
  propertyCards?: PropertySearchResult[];
  compareCards?: PropertySearchResult[];
  portalCard?: PortalSummaryCard;
  totalMatchCount?: number;
  isRelaxedMatch?: boolean;
  relaxedNote?: string;
  apiOffline?: boolean;
  gpsFallbackUsed?: boolean;
  openedProperty?: PropertySearchResult;
  alertSaved?: boolean;
  didRefinePrevious?: boolean;
}

export interface CopilotTurnResult {
  response: CopilotResponse;
  nextMemory: CopilotMemory;
  autoNavigateRoute?: string;
}

interface HybridAssistApiPayload {
  enabled?: boolean;
  mode?: string;
  intent?: string;
  answer?: string;
  route?: string;
  suggestedSearch?: {
    query?: string | null;
    city?: string | null;
    propertyType?: string | null;
    genderTarget?: string | null;
    maxRent?: number | null;
    minRent?: number | null;
    amenities?: string[] | null;
  } | null;
}

// Cached session flag: avoids repeating HTTP probe in ৳0 local NLU mode once backend confirms enabled=false
let hybridBackendAvailable: boolean | null = null;

export function resetHybridProbeCache(): void {
  hybridBackendAvailable = null;
}

async function tryOptionalHybridAssist(
  question: string,
  lang: 'bn' | 'en',
  auth: PortalAuthContext,
  currentArea?: string,
): Promise<HybridAssistApiPayload | null> {
  if (hybridBackendAvailable === false) return null;

  try {
    const res = await apiClient.post(
      '/client/ai/assist',
      {
        question,
        lang,
        role: auth.role ?? 'Guest',
        currentArea,
      },
      { timeout: 4500 },
    );
    const payload = (res.data?.data ?? res.data) as HybridAssistApiPayload | undefined;
    if (!payload || !payload.enabled) {
      hybridBackendAvailable = false;
      return null;
    }
    hybridBackendAvailable = true;
    return payload;
  } catch {
    hybridBackendAvailable = false;
    return null;
  }
}

async function resolveGpsCoordinates(): Promise<{
  lat: number;
  lng: number;
  fallbackUsed: boolean;
}> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return { lat: 23.8103, lng: 90.4125, fallbackUsed: true };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          fallbackUsed: false,
        });
      },
      () => {
        resolve({ lat: 23.8103, lng: 90.4125, fallbackUsed: true });
      },
      { timeout: 5500, enableHighAccuracy: false },
    );
  });
}

export async function runCopilotTurn(
  rawQuestion: string,
  memory: CopilotMemory,
  lang: 'bn' | 'en',
  auth: PortalAuthContext,
): Promise<CopilotTurnResult> {
  const qClean = rawQuestion.trim();
  if (!qClean) {
    return {
      response: queryStaySpaceAI(rawQuestion, lang),
      nextMemory: memory,
    };
  }

  // 1. Reset search filter context
  if (isResetCommand(qClean)) {
    return {
      response: {
        intent: 'reset_search',
        answer:
          lang === 'bn'
            ? 'সার্চ ফিল্টার ও মেমোরি পরিষ্কার করা হয়েছে। নতুন করে যেকোনো এলাকা ও বাজেট লিখে খুঁজতে পারেন।'
            : 'Search filters cleared. Ask for a fresh area, property type, or budget whenever you are ready.',
        suggestedPrompts:
          lang === 'bn'
            ? ['ধানমন্ডি ৫০০০ টাকার মধ্যে ব্যাচেলর রুম', 'near me mess under 6000']
            : ['room need in dhanmondi', 'bachelor room under 5000tk'],
        confidence: 1,
        isRefused: false,
      },
      nextMemory: createEmptyMemory(),
    };
  }

  // 2. Open Nth / specific room from previous results ("open first one", "2 number ta khulo", "open cheapest")
  const openTarget = resolveOpenPropertyCommand(qClean, memory.lastResults);
  if (openTarget) {
    const p = openTarget.property;
    const route = `/property/${p.id}`;
    return {
      response: {
        intent: 'open_property',
        answer:
          lang === 'bn'
            ? `${openTarget.matchedIndex + 1} নম্বর অপশন খোলা হচ্ছে: "${p.title}" (${p.area}, ৳${p.baseRent.toLocaleString()}/মাস)।`
            : `Opening #${openTarget.matchedIndex + 1}: "${p.title}" in ${p.area} (৳${p.baseRent.toLocaleString()}/mo).`,
        route,
        actionLabel: lang === 'bn' ? 'রুম পেজ খুলুন' : 'Open Listing',
        openedProperty: p,
        confidence: 1,
        isRefused: false,
      },
      nextMemory: memory,
      autoNavigateRoute: route,
    };
  }

  // 3. Compare top results side by side
  if (isCompareCommand(qClean)) {
    if (memory.lastResults.length >= 2) {
      const top = memory.lastResults.slice(0, 3);
      return {
        response: {
          intent: 'compare_properties',
          answer:
            lang === 'bn'
              ? `আগের ফলাফল থেকে সেরা ${top.length}টি বাসার তুলনা নিচে দেওয়া হলো (যেকোনোটিতে ক্লিক করে সরাসরি ওপেন করতে পারবেন):`
              : `Here is a side-by-side comparison of your top ${top.length} matches (click any title to open details):`,
          compareCards: top,
          confidence: 1,
          isRefused: false,
        },
        nextMemory: memory,
      };
    }

    return {
      response: {
        intent: 'compare_properties',
        answer:
          lang === 'bn'
            ? 'তুলনা করার জন্য আগে কমপক্ষে ২টি বাসা খুঁজুন—যেমন: "ধানমন্ডি বা মিরপুরে রুম"।'
            : 'Search for at least 2 listings first (for example: "room need in dhanmondi") so I can compare them side by side.',
        suggestedPrompts:
          lang === 'bn'
            ? ['ধানমন্ডিতে রুম লাগবে', 'মিরপুরে মেস ৬০০০ টাকার মধ্যে']
            : ['room need in dhanmondi', 'bachelor room under 5000tk'],
        confidence: 0.9,
        isRefused: false,
      },
      nextMemory: memory,
    };
  }

  // 4. Save current active search as a Saved Search Alert
  if (isSaveAlertCommand(qClean)) {
    const hasFilter = Object.keys(memory.activeFilter).length > 0;
    if (!hasFilter) {
      return {
        response: {
          intent: 'save_alert',
          answer:
            lang === 'bn'
              ? 'অ্যালার্ট সেভ করার আগে এলাকা বা বাজেট দিয়ে একটি সার্চ করুন।'
              : 'Run a property search with an area or budget first, then tell me to save it as an alert.',
          confidence: 0.85,
          isRefused: false,
        },
        nextMemory: memory,
      };
    }

    if (!auth.isAuthenticated) {
      return {
        response: {
          intent: 'save_alert',
          answer:
            lang === 'bn'
              ? 'সার্চ অ্যালার্ট সেভ করতে Seeker বা Tenant অ্যাকাউন্টে লগইন করতে হবে।'
              : 'Please sign in with a Seeker or Tenant account to save search alerts.',
          route: '/login?redirect=/favorites',
          actionLabel: lang === 'bn' ? 'সাইন ইন করুন' : 'Sign In',
          confidence: 0.9,
          isRefused: false,
        },
        nextMemory: memory,
      };
    }

    if (auth.role !== 'Seeker' && auth.role !== 'Tenant' && auth.role !== 'SuperAdmin') {
      return {
        response: {
          intent: 'save_alert',
          answer:
            lang === 'bn'
              ? 'সার্চ অ্যালার্ট শুধু Seeker এবং Tenant অ্যাকাউন্টের জন্য প্রযোজ্য।'
              : 'Saved search alerts are only enabled for Seeker and Tenant accounts.',
          confidence: 0.9,
          isRefused: false,
        },
        nextMemory: memory,
      };
    }

    try {
      const label =
        memory.activeChips.map((c) => (lang === 'bn' ? c.labelBn : c.label)).join(' · ') ||
        'StaySpace Alert';
      await apiClient.post('/client/engagement/saved-searches', {
        label: label.slice(0, 110),
        city: memory.activeFilter.city ?? memory.activeFilter.query,
        area: memory.activeFilter.query,
        maxRent: memory.activeFilter.maxRent,
        latitude: memory.activeFilter.latitude,
        longitude: memory.activeFilter.longitude,
        radiusKm: memory.activeFilter.radiusKm ?? 10,
      });

      return {
        response: {
          intent: 'save_alert',
          answer:
            lang === 'bn'
              ? `সার্চ অ্যালার্ট সেভ হয়েছে: "${label}"। নতুন ম্যাচ এলেই নোটিফিকেশন পাবেন!`
              : `Search alert saved ("${label}") and scanned for matching listings!`,
          route: '/favorites',
          actionLabel: lang === 'bn' ? 'Favorites ও অ্যালার্ট দেখুন' : 'View Saved Alerts',
          alertSaved: true,
          confidence: 1,
          isRefused: false,
        },
        nextMemory: memory,
      };
    } catch {
      return {
        response: {
          intent: 'save_alert',
          answer:
            lang === 'bn'
              ? 'এই মুহূর্তে অ্যালার্ট সেভ করা যায়নি। অনুগ্রহ করে Favorites পেজ থেকে চেষ্টা করুন।'
              : 'Could not save the search alert right now. You can manage alerts directly from Favorites.',
          route: '/favorites',
          actionLabel: lang === 'bn' ? 'Favorites-এ যান' : 'Open Favorites',
          confidence: 0.7,
          isRefused: false,
        },
        nextMemory: memory,
      };
    }
  }

  // 4.5 Role-Aware Live Portal & Security Boundary Copilot (Phase 3)
  const portalRes = await tryHandlePortalQuery(qClean, lang, auth);
  if (portalRes) {
    return {
      response: portalRes,
      nextMemory: memory,
    };
  }

  // 5. Run Phase 1 NLU Router
  const baseRes = queryStaySpaceAI(qClean, lang);
  const slots = extractSearchSlots(qClean);

  // 5.5 Optional Hybrid LLM Backend Proxy ONLY for ambiguous queries when optional API key is configured
  if (
    (baseRes.intent === 'guided_discovery' || baseRes.intent === 'unrecognized') &&
    hybridBackendAvailable !== false
  ) {
    const hybrid = await tryOptionalHybridAssist(
      qClean,
      lang,
      auth,
      memory.activeFilter.query,
    );
    if (hybrid?.enabled && hybrid.answer) {
      const s = hybrid.suggestedSearch;
      if (s && (s.query || s.city || s.maxRent || s.propertyType || s.genderTarget)) {
        const hFilter: Partial<PropertySearchFilter> = {
          ...(s.query ? { query: s.query } : {}),
          ...(s.city ? { city: s.city } : {}),
          ...(s.maxRent ? { maxRent: Number(s.maxRent) } : {}),
          ...(s.minRent ? { minRent: Number(s.minRent) } : {}),
          ...(s.propertyType ? { propertyType: s.propertyType as PropertySearchFilter['propertyType'] } : {}),
          ...(s.genderTarget ? { genderTarget: s.genderTarget as PropertySearchFilter['genderTarget'] } : {}),
          ...(s.amenities?.length ? { amenities: s.amenities } : {}),
        };
        const hPaged = await searchProperties({ ...hFilter, pageNumber: 1, pageSize: 4 });
        const hChips = buildChipsFromFilter(hFilter);
        return {
          response: {
            intent: hybrid.intent || 'property_search',
            answer: hybrid.answer,
            route: hybrid.route || '/search',
            actionLabel:
              hPaged.items.length > 0
                ? lang === 'bn'
                  ? `সবগুলো ম্যাপে দেখুন (${hPaged.totalCount})`
                  : `View All on Map (${hPaged.totalCount})`
                : lang === 'bn'
                  ? 'Search ম্যাপ খুলুন'
                  : 'Open Search Map',
            searchFilter: hFilter,
            extractedChips: hChips,
            propertyCards: hPaged.items.slice(0, 4),
            totalMatchCount: hPaged.totalCount,
            confidence: 0.9,
            isRefused: false,
          },
          nextMemory: {
            activeFilter: hFilter,
            activeChips: hChips,
            lastResults: hPaged.items.slice(0, 4),
            lastNearMe: false,
          },
        };
      }

      return {
        response: {
          intent: hybrid.intent || 'support',
          answer: hybrid.answer,
          route: hybrid.route || undefined,
          actionLabel: hybrid.route
            ? lang === 'bn'
              ? 'পেজে যান'
              : 'Open Page'
            : undefined,
          confidence: 0.9,
          isRefused: hybrid.intent === 'refused',
        },
        nextMemory: memory,
      };
    }
  }

  if (baseRes.intent !== 'property_search') {
    return {
      response: baseRes,
      nextMemory: memory,
    };
  }

  // 6. Merge multi-turn refinement filters & handle GPS Near Me
  const { mergedFilter, didMergePrev } = mergeRefinementSlots(memory, slots);
  const usingGps =
    slots.nearMeIntent ||
    (didMergePrev &&
      memory.lastNearMe &&
      !slots.locationMatch &&
      mergedFilter.latitude === undefined);

  let gpsFallbackUsed = false;
  let resolvedCoords = memory.lastCoords;

  if (usingGps) {
    if (!resolvedCoords || slots.nearMeIntent) {
      const gps = await resolveGpsCoordinates();
      resolvedCoords = { lat: gps.lat, lng: gps.lng };
      gpsFallbackUsed = gps.fallbackUsed;
    }
    mergedFilter.latitude = resolvedCoords.lat;
    mergedFilter.longitude = resolvedCoords.lng;
    mergedFilter.radiusKm = mergedFilter.radiusKm ?? 10;
    mergedFilter.sortBy = mergedFilter.sortBy ?? 'Nearest';
  }

  const finalChips = buildChipsFromFilter(mergedFilter);
  const liveFilter: PropertySearchFilter = {
    ...mergedFilter,
    pageNumber: 1,
    pageSize: 6,
  };

  // 7. Execute live backend search
  const paged = await searchProperties(liveFilter);

  if (paged.apiOffline) {
    return {
      response: {
        ...baseRes,
        answer:
          lang === 'bn'
            ? 'ফিল্টার প্রস্তুত হয়েছে, তবে লাইভ সার্ভারের সাথে সংযোগ পাওয়া যায়নি। নিচের বাটনে ক্লিক করে Search ম্যাপ খুলতে পারেন।'
            : 'Filters are ready, but live listings could not be loaded right now. Click below to open the Search Map and retry.',
        searchFilter: mergedFilter,
        extractedChips: finalChips,
        nearMeIntent: usingGps,
        apiOffline: true,
        gpsFallbackUsed,
      },
      nextMemory: {
        activeFilter: mergedFilter,
        activeChips: finalChips,
        lastResults: memory.lastResults,
        lastCoords: resolvedCoords,
        lastNearMe: usingGps,
      },
    };
  }

  let shownCards = paged.items;
  let totalCount = paged.totalCount;
  let isRelaxedMatch = false;
  let relaxedNote: string | undefined;

  if (shownCards.length === 0) {
    if (paged.relatedSuggestions && paged.relatedSuggestions.length > 0) {
      shownCards = paged.relatedSuggestions;
      totalCount = paged.relatedSuggestions.length;
      isRelaxedMatch = true;
      relaxedNote =
        lang === 'bn'
          ? 'হুবহু ফিল্টারে বাসা পাওয়া যায়নি, তাই কাছাকাছি রিলেটেড অপশন দেখানো হলো।'
          : 'No exact match found—showing closest related listings nearby.';
    } else if (mergedFilter.maxRent || mergedFilter.amenities?.length) {
      const relaxedBudget = mergedFilter.maxRent ? Math.round(mergedFilter.maxRent * 1.25) : undefined;
      const relaxedFilter: PropertySearchFilter = {
        query: mergedFilter.query,
        city: mergedFilter.city,
        genderTarget: mergedFilter.genderTarget,
        propertyType: mergedFilter.propertyType,
        maxRent: relaxedBudget,
        latitude: mergedFilter.latitude,
        longitude: mergedFilter.longitude,
        radiusKm: mergedFilter.radiusKm ? Math.min(25, mergedFilter.radiusKm + 5) : undefined,
        pageNumber: 1,
        pageSize: 4,
      };
      const relaxedPaged = await searchProperties(relaxedFilter);
      if (!relaxedPaged.apiOffline && relaxedPaged.items.length > 0) {
        shownCards = relaxedPaged.items;
        totalCount = relaxedPaged.totalCount;
        isRelaxedMatch = true;
        relaxedNote = relaxedBudget
          ? lang === 'bn'
            ? `৳${mergedFilter.maxRent?.toLocaleString()}-এর ভেতর না পাওয়ায় ৳${relaxedBudget.toLocaleString()} পর্যন্ত কাছাকাছি অপশন দেখানো হলো।`
            : `No exact match under ৳${mergedFilter.maxRent?.toLocaleString()}—showing closest options up to ৳${relaxedBudget.toLocaleString()}.`
          : lang === 'bn'
            ? 'কিছু অ্যামেনিটি শর্ত শিথিল করে কাছাকাছি ফলাফল দেখানো হলো।'
            : 'Relaxed optional amenity filters to show closest matching spaces.';
      }
    }
  }

  const topCards = shownCards.slice(0, 4);
  const summaryText = finalChips.map((c) => (lang === 'bn' ? c.labelBn : c.label)).join(' · ');

  let answer: string;
  if (topCards.length > 0) {
    const gpsPrefix =
      usingGps && gpsFallbackUsed
        ? lang === 'bn'
          ? '(GPS অনুমতি না থাকায় ঢাকার কেন্দ্র অনুযায়ী খোঁজা হয়েছে) '
          : '(Location access skipped—searching Dhaka center nearby) '
        : '';
    const refinedPrefix = didMergePrev
      ? lang === 'bn'
        ? 'আগের সার্চ আপডেট করা হয়েছে'
        : 'Updated your search'
      : lang === 'bn'
        ? 'সার্চ সম্পন্ন হয়েছে'
        : 'Live search complete';

    answer =
      lang === 'bn'
        ? `${gpsPrefix}${refinedPrefix}: ${totalCount}টি বাসা পাওয়া গেছে${summaryText ? ` (${summaryText})` : ''}। নিচের যেকোনো রুমে ক্লিক করে সরাসরি খুলতে পারেন, অথবা বলুন "open first one" বা "compare"।`
        : `${gpsPrefix}${refinedPrefix}: found ${totalCount} matching listing${totalCount === 1 ? '' : 's'}${summaryText ? ` (${summaryText})` : ''}. Click any card to open it, or ask "open first one" / "compare".`;
  } else {
    answer =
      lang === 'bn'
        ? `দুঃখিত, এই ফিল্টারে (${summaryText || 'বর্তমান শর্ত'}) এখনো কোনো অনুমোদিত বাসা পাওয়া যায়নি। বাজেট বাড়িয়ে বা "reset" লিখে নতুনভাবে চেষ্টা করতে পারেন।`
        : `No approved listings matched ${summaryText || 'these filters'} right now. Try adjusting your budget/area, or say "reset" to start fresh.`;
  }

  return {
    response: {
      ...baseRes,
      answer,
      route: '/search',
      actionLabel:
        topCards.length > 0
          ? lang === 'bn'
            ? `সবগুলো ম্যাপে দেখুন (${totalCount})`
            : `View All on Map (${totalCount})`
          : lang === 'bn'
            ? 'Search ম্যাপ খুলুন'
            : 'Open Search Map',
      searchFilter: mergedFilter,
      extractedChips: finalChips,
      nearMeIntent: usingGps,
      gpsFallbackUsed,
      propertyCards: topCards,
      totalMatchCount: totalCount,
      isRelaxedMatch,
      relaxedNote,
      didRefinePrevious: didMergePrev,
      suggestedPrompts:
        topCards.length >= 2
          ? lang === 'bn'
            ? ['১ নম্বরটা খোলো', 'তুলনা করো', 'অ্যালার্ট সেভ করো']
            : ['open first one', 'compare', 'save alert']
          : topCards.length === 1
            ? lang === 'bn'
              ? ['১ নম্বরটা খোলো', 'ফিল্টার রিসেট করো']
              : ['open first one', 'reset']
            : lang === 'bn'
              ? ['বাজেট ১০০০০ পর্যন্ত', 'ফিল্টার রিসেট করো']
              : ['under 10000', 'reset'],
    },
    nextMemory: {
      activeFilter: mergedFilter,
      activeChips: finalChips,
      lastResults: topCards,
      lastCoords: resolvedCoords,
      lastNearMe: usingGps,
    },
  };
}

/** Removes one active filter chip in-place and executes an updated live search */
export async function runChipRemovalTurn(
  chipKey: string,
  memory: CopilotMemory,
  lang: 'bn' | 'en',
): Promise<CopilotTurnResult> {
  const { nextFilter, nextChips, removedGps } = removeChipFromFilter(
    memory.activeFilter,
    chipKey,
  );

  if (Object.keys(nextFilter).length === 0) {
    return {
      response: {
        intent: 'reset_search',
        answer:
          lang === 'bn'
            ? 'সব ফিল্টার সরানো হয়েছে। নতুন এলাকা বা বাজেট লিখে আবার খুঁজতে পারেন।'
            : 'All active filters were removed. Enter any area or budget to run a fresh search.',
        suggestedPrompts:
          lang === 'bn'
            ? ['ধানমন্ডিতে রুম লাগবে', 'near me mess']
            : ['room need in dhanmondi', 'bachelor room under 5000tk'],
        confidence: 1,
        isRefused: false,
      },
      nextMemory: createEmptyMemory(),
    };
  }

  const paged = await searchProperties({
    ...nextFilter,
    pageNumber: 1,
    pageSize: 6,
  });

  const topCards = paged.items.slice(0, 4);
  const summaryText = nextChips
    .map((c) => (lang === 'bn' ? c.labelBn : c.label))
    .join(' · ');

  return {
    response: {
      intent: 'property_search',
      answer: paged.apiOffline
        ? lang === 'bn'
          ? 'ফিল্টার আপডেট হয়েছে, তবে লাইভ সার্ভার পাওয়া যায়নি।'
          : 'Filters updated, though live server is currently unreachable.'
        : lang === 'bn'
          ? `ফিল্টার আপডেট হয়েছে (${summaryText}): ${paged.totalCount}টি বাসা পাওয়া গেছে।`
          : `Filter updated (${summaryText}): found ${paged.totalCount} matching listing${paged.totalCount === 1 ? '' : 's'}.`,
      route: '/search',
      actionLabel:
        lang === 'bn'
          ? `ম্যাপে দেখুন (${paged.totalCount})`
          : `View All on Map (${paged.totalCount})`,
      searchFilter: nextFilter,
      extractedChips: nextChips,
      propertyCards: topCards,
      totalMatchCount: paged.totalCount,
      apiOffline: paged.apiOffline,
      confidence: 0.95,
      isRefused: false,
    },
    nextMemory: {
      activeFilter: nextFilter,
      activeChips: nextChips,
      lastResults: topCards,
      lastCoords: removedGps ? undefined : memory.lastCoords,
      lastNearMe: removedGps ? false : memory.lastNearMe,
    },
  };
}
