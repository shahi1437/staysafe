import systemAssistantData from '../data/system_assistant.json';
import type { PropertySearchFilter } from '../types/property.types';
import {
  extractSearchSlots,
  normalizeBilingualText,
  type QueryChip,
} from './nlu/queryParser';

export interface AIResponse {
  intent: string;
  answer: string;
  route?: string;
  actionLabel?: string;
  searchFilter?: Partial<PropertySearchFilter>;
  extractedChips?: QueryChip[];
  nearMeIntent?: boolean;
  detectedComplaintCategory?: string;
  suggestedPrompts?: string[];
  confidence: number;
  isRefused: boolean;
}

interface KBEntry {
  intent: string;
  answer_bn: string;
  route: string;
  source_url?: string;
}

const kb = systemAssistantData.kb as Record<string, KBEntry>;
const aliases = systemAssistantData.aliases as Record<string, string>;

const enAnswers: Record<string, string> = {
  about:
    'StaySpace is a zero-subscription housing discovery and rental platform built for Bangladesh—connecting families, working professionals, bachelors, and students directly with landlords.',
  search:
    'Use the Search page to find flats, single rooms, sublets, hostels, or mess seats on the interactive map. You can filter by BD division/district/upazila, Near Me (GPS), rent budget, gender, and amenities.',
  budget:
    'Set minimum and maximum monthly rent filters in Search (or ask me directly, e.g., "bachelor room in Dhanmondi under 5000tk").',
  amenities:
    'Filter by amenities such as WiFi, AC, Generator, Meal, CCTV, Lift, Attached Bath, or Parking.',
  property_types:
    'Available property types include Family Apartments, Single Rooms, Sublet/Studios, Shared Mess, and Hostels—with Whole Flat, Single Room, or Per Seat targets.',
  register:
    'Open Register to create a Seeker, Tenant, or Property Owner account. Note: SuperAdmin and Police verification accounts cannot be created via public signup.',
  login:
    'Sign in to access your portal, save favorites, manage bookings, pay rent digitally, or list your properties.',
  booking:
    'Open any listing to inspect available rooms/seats, click Request Booking, track approval in Tenant Bookings, and pay advance deposit if required.',
  booking_status:
    'Check live booking statuses (Pending, Approved, CheckedIn, Cancelled) inside Tenant Portal → Bookings.',
  cancel_booking:
    'You can cancel Pending or Approved bookings from Tenant Portal → Bookings before Check-In.',
  invoice:
    'View monthly rent invoices, utility dues, and digital receipts in Tenant Portal → Invoices.',
  pay_rent:
    'Click "Pay Now" on any unpaid invoice inside Tenant Portal → Invoices to settle via verified Digital Payment. Cash & direct bank payments stay 0% fee.',
  agreement:
    'View and digitally sign your verified Rental Agreement PDF inside Tenant Portal → Rental Agreement.',
  complaint:
    'Submit maintenance complaints (Internet, Plumbing, Electrical, Cleaning, Furniture, Security) with photos inside Tenant Portal → Complaints.',
  complaint_status:
    'Track real-time maintenance ticket progress (Pending, In Progress, Resolved) inside Tenant Portal → Complaints.',
  owner_add_property:
    'List your apartment, house, room, or hostel for ৳0/month inside Owner Portal → Add Property using the 4-step wizard.',
  owner_bookings:
    'Review, approve, or reject incoming tenant booking applications and perform digital Check-In inside Owner Portal → Booking Requests.',
  owner_allocations:
    'Manage room capacities, seat availability, and occupancy assignments in Owner Portal → Room Allocations.',
  owner_invoices:
    'Run monthly rent billing cycles or record 0%-fee cash/bank rent receipts in Owner Portal → Rent Ledger.',
  owner_complaints:
    'View and update maintenance tickets submitted by your tenants inside Owner Portal → Maintenance.',
  pricing_boost:
    'Core discovery and property management are ৳0 forever. Optional Vacancy Boost packs start at ৳299 (7d), ৳899 (14d), and ৳1,499 (30d)—with automatic pro-rata refunds via Admin if rented early. Verified Move-In Pack is ৳149.',
  police_compliance:
    'Tenant residency records (NID profile + Check-In/Occupancy history) become searchable to SuperAdmin-verified Police Officers strictly for audited Case/GD verification with immutable logs.',
  favorites_alerts:
    'Save shortlisted rooms and create automated area/budget alerts inside Favorites & Alerts (available for Seekers & Tenants).',
};

const bnExtraAnswers: Record<string, string> = {
  pricing_boost:
    'মূল প্ল্যাটফর্ম ব্যবহার সম্পূর্ণ ফ্রি (৳0)। কেবল ঘর খালি থাকলে ঐচ্ছিক Vacancy Boost প্যাক নিতে পারেন: ৭ দিন ৳২৯৯, ১৪ দিন ৳৮৯৯, ৩০ দিন ৳১,৪৯৯। সময়ের আগে ভাড়া হলে প্রো-রাটা রিফান্ড পাওয়া যায়, আর ক্যাশ/ব্যাংক ভাড়ায় ০% কমিশন।',
  police_compliance:
    'ভাড়াটিয়া NID প্রোফাইল পূরণ করলে এবং মালিক Check-In করালে রেকর্ডটি অনুমোদিত পুলিশ অফিসারের ভেরিফিকেশন সার্চে আসে (প্রতিটি সার্চে GD নম্বর ও কারণ অডিট লগ হিসেবে জমা থাকে)।',
  favorites_alerts:
    'Seeker ও Tenant-রা Favorites পেজে পছন্দের বাসা সেভ করতে পারেন এবং এলাকার বাজেট অনুযায়ী অটোমেটিক অ্যালার্ট সেট করতে পারেন।',
};

const extraRoutes: Record<string, string> = {
  pricing_boost: '/pricing',
  police_compliance: '/portal/tenant/profile',
  favorites_alerts: '/favorites',
};

const routeLabelsEn: Record<string, string> = {
  '/': 'Go Home',
  '/search': 'Open Search Map',
  '/pricing': 'View Pricing & Rules',
  '/favorites': 'Open Favorites & Alerts',
  '/register': 'Create Account',
  '/login': 'Sign In',
  '/portal/tenant/profile': 'Open NID & Profile',
  '/portal/tenant/bookings': 'View My Bookings',
  '/portal/tenant/invoices': 'Open Rent Invoices',
  '/portal/tenant/agreement': 'View Agreement',
  '/portal/tenant/complaints': 'Report Issue',
  '/portal/owner/properties/new': 'Add Property Free',
  '/portal/owner/ads': 'Open Boost Marketplace',
  '/portal/owner/bookings': 'Review Bookings',
  '/portal/owner/allocations': 'Seat Matrix',
  '/portal/owner/invoices': 'Rent Ledger',
  '/portal/owner/complaints': 'View Tickets',
};

const routeLabelsBn: Record<string, string> = {
  '/': 'হোমপেজে যান',
  '/search': 'ম্যাপে বাসা দেখুন',
  '/pricing': 'প্রাইসিং ও নিয়ম দেখুন',
  '/favorites': 'ফেভারিট ও অ্যালার্ট',
  '/register': 'রেজিস্টার করুন',
  '/login': 'লগইন করুন',
  '/portal/tenant/profile': 'NID ও প্রোফাইল দেখুন',
  '/portal/tenant/bookings': 'বুকিংস দেখুন',
  '/portal/tenant/invoices': 'ভাড়ার বিল দেখুন',
  '/portal/tenant/agreement': 'চুক্তিপত্র দেখুন',
  '/portal/tenant/complaints': 'কমপ্লেইন করুন',
  '/portal/owner/properties/new': 'নতুন প্রোপার্টি যোগ',
  '/portal/owner/ads': 'বুস্ট ও বিজ্ঞাপন',
  '/portal/owner/bookings': 'বুকিং আবেদন দেখুন',
  '/portal/owner/allocations': 'সিট ম্যাট্রিক্স',
  '/portal/owner/invoices': 'ভাড়া কালেকশন',
  '/portal/owner/complaints': 'টিকেট সমাধান',
};

interface IntentRule {
  intent: string;
  keywords: RegExp[];
  boostWords?: RegExp[];
}

const INTENT_RULES: IntentRule[] = [
  {
    intent: 'pricing_boost',
    keywords: [
      /\b(pricing|price|plan|plans|package|packages|subscription|boost|refund|pro-rata|commission|brokerage|299|899|1499|149|move-in\s*pack)\b/i,
      /প্রাইসিং|প্যাকেজ|সাবস্ক্রিপশন|বুস্ট|রিফান্ড|কমিশন|ব্রোকারেজ|খরচ/,
    ],
  },
  {
    intent: 'police_compliance',
    keywords: [
      /\b(police|thana|dmp|badge|officer|gd|verification\s*log|tenant\s*compliance|nid\s*verification)\b/i,
      /পুলিশ|থানা|ভেরিফিকেশন|অডিট\s*লগ/,
    ],
  },
  {
    intent: 'favorites_alerts',
    keywords: [
      /\b(favorite|favorites|favourite|favourites|wishlist|bookmark|saved\s*search|alert|alerts)\b/i,
      /ফেভারিট|পছন্দ|বুকমার্ক|অ্যালার্ট/,
    ],
  },
  {
    intent: 'complaint',
    keywords: [
      /\b(complaint|complain|issue|problem|broken|leak|leaking|repair|fix|maintenance|ticket|slow\s*net|not\s*working|noshto)\b/i,
      /অভিযোগ|কমপ্লেইন|সমস্যা|নষ্ট|কাজ\s*করে\s*না|মেরামত/,
    ],
    boostWords: [/\b(report|submit|file|create|ticket|wifi|water|current|electric|plumbing|cleaning|lock|fan|light)\b/i],
  },
  {
    intent: 'complaint_status',
    keywords: [
      /\b(complaint\s*status|ticket\s*status|resolved|in\s*progress)\b/i,
      /অভিযোগের\s*অবস্থা|টিকেটের\s*অবস্থা/,
    ],
  },
  {
    intent: 'pay_rent',
    keywords: [
      /\b(pay\s*rent|pay\s*now|pay\s*invoice|digital\s*payment|online\s*payment|payment\s*gateway|bkash|nagad|sslcommerz|pay\s*deposit)\b/i,
      /ভাড়া\s*দে|ভাড়া\s*পরিশোধ|বিল\s*দে|পেমেন্ট\s*কর/,
    ],
  },
  {
    intent: 'invoice',
    keywords: [
      /\b(invoice|invoices|due\s*rent|rent\s*bill|monthly\s*bill|receipt|receipts|overdue|arrear)\b/i,
      /ভাড়ার\s*বিল|ইনভয়েস|বকেয়া|রিসিট/,
    ],
  },
  {
    intent: 'agreement',
    keywords: [
      /\b(agreement|contract|lease|tenancy\s*terms|digital\s*sign|sign\s*agreement)\b/i,
      /চুক্তি|চুক্তিপত্র|লিজ/,
    ],
  },
  {
    intent: 'cancel_booking',
    keywords: [
      /\b(cancel\s*booking|cancel\s*request|withdraw\s*booking)\b/i,
      /বুকিং\s*বাতিল/,
    ],
  },
  {
    intent: 'booking_status',
    keywords: [
      /\b(booking\s*status|approved|pending\s*booking|checked\s*in)\b/i,
      /বুকিং.*অবস্থা|অ্যাপ্রুভ/,
    ],
  },
  {
    intent: 'booking',
    keywords: [
      /\b(book|booking|apply\s*for|reserve|reservation|check-in|checkin)\b/i,
      /বুকিং|বুক\s*কর|আবেদন/,
    ],
  },
  {
    intent: 'owner_add_property',
    keywords: [
      /\b(add\s*property|list\s*property|post\s*property|list\s*my|become\s*owner|landlord\s*list)\b/i,
      /প্রোপার্টি\s*যোগ|বাসা\s*লিস্ট|বাড়িওয়ালা/,
    ],
  },
  {
    intent: 'owner_bookings',
    keywords: [/\b(approve\s*booking|owner\s*booking|applicant|applications|manual\s*check-?in)\b/i],
  },
  {
    intent: 'owner_allocations',
    keywords: [/\b(allocation|matrix|seat\s*status|bed\s*status|room\s*layout)\b/i, /সিট\s*বরাদ্দ/],
  },
  {
    intent: 'owner_invoices',
    keywords: [/\b(record\s*cash|monthly\s*cycle|collect\s*rent|rent\s*ledger)\b/i, /ভাড়া\s*কালেকশন|নগদ\s*ভাড়া/],
  },
  {
    intent: 'owner_complaints',
    keywords: [/\b(resolve\s*complaint|owner\s*complaint|tenant\s*ticket)\b/i],
  },
  {
    intent: 'register',
    keywords: [/\b(register|sign\s*up|signup|create\s*account|new\s*account)\b/i, /রেজিস্টার|অ্যাকাউন্ট\s*খুল/],
  },
  {
    intent: 'login',
    keywords: [/\b(log\s*in|login|sign\s*in|signin)\b/i, /লগইন|সাইন\s*ইন/],
  },
  {
    intent: 'about',
    keywords: [/\b(what\s*is\s*stayspace|about\s*stayspace|who\s*made|about\s*platform)\b/i, /stayspace\s*কি|কী\s*কাজ\s*করে/],
  },
  {
    intent: 'property_types',
    keywords: [/\b(property\s*type|types\s*of\s*property|what\s*kind\s*of)\b/i, /কি\s*ধরনের\s*বাসা/],
  },
  {
    intent: 'amenities',
    keywords: [/\b(what\s*amenities|amenities\s*filter|facilities\s*available)\b/i],
  },
  {
    intent: 'budget',
    keywords: [/\b(budget\s*filter|price\s*range\s*filter|how\s*to\s*filter\s*rent)\b/i, /বাজেট\s*ফিল্টার/],
  },
  {
    intent: 'search',
    keywords: [/\b(how\s*to\s*search|how\s*do\s*i\s*search|how\s*to\s*find)\b/i, /রুম\s*খুঁজব\s*কীভাবে/],
  },
];

const GREETING_PATTERNS = [
  /^(hi|hello|hey|hlo|yo|salam|assalamu\s*alaikum|good\s*(morning|afternoon|evening)|kmn\s*aso|kemon\s*acho|how\s*are\s*you|help|what\s*can\s*you\s*do)\b[!?. ]*$/i,
  /^(হ্যালো|হাই|সালাম|আসসালামু\s*আলাইকুম|কেমন\s*আছো?|সাহায্য\s*করো?)[\s!?.।]*$/i,
];
const GREETING_TOKEN_RE = /\b(hi|hello|hey|hlo|salam|assalamu|alaikum|kmn|kemon|aso|acho|help)\b|হ্যালো|হাই|সালাম|কেমন|আছো/i;

const OUT_OF_DOMAIN_PATTERNS = [
  /who (is|was) the/i,
  /capital of/i,
  /president|prime minister|নির্বাচন|প্রধানমন্ত্রী|রাষ্ট্রপতি/i,
  /weather|আবহাওয়া/i,
  /recipe|রান্না/i,
  /poem|কবিতা|song|গান|lyrics/i,
  /joke/i,
  /write (?:me )?(?:a )?(?:python|java|c\+\+|javascript|code)/i,
  /cricket|football|fifa|ipl|bpl/i,
  /movie|cinema/i,
];

const STAYSPACE_DOMAIN_SIGNAL =
  /\b(stayspace|staysafe|room|rooms|seat|seats|bed|mess|hostel|flat|apartment|sublet|rent|vara|bhara|deposit|booking|book|invoice|bill|agreement|lease|complaint|owner|landlord|tenant|seeker|police|nid|boost|pricing|wifi|generator|ac|mirpur|dhanmondi|uttara|bashundhara|dhaka|savar|chattogram|sylhet|rajshahi|khulna)\b|রুম|সিট|মেস|হোস্টেল|ফ্ল্যাট|বাসা|সাবলেট|ভাড়া|বুকিং|চুক্তি|পুলিশ|বুস্ট/i;

function trigramSimilarity(str1: string, str2: string): number {
  const s1 = '  ' + str1.toLowerCase().trim() + '  ';
  const s2 = '  ' + str2.toLowerCase().trim() + '  ';

  const t1 = new Set<string>();
  for (let i = 0; i < s1.length - 2; i++) t1.add(s1.substring(i, i + 3));

  const t2 = new Set<string>();
  for (let i = 0; i < s2.length - 2; i++) t2.add(s2.substring(i, i + 3));

  let intersection = 0;
  for (const t of t1) {
    if (t2.has(t)) intersection++;
  }
  return (2 * intersection) / (t1.size + t2.size);
}

function getActionLabel(route: string, lang: 'bn' | 'en'): string {
  return lang === 'bn'
    ? (routeLabelsBn[route] ?? 'পেজে যান')
    : (routeLabelsEn[route] ?? 'Open Page');
}

function buildIntentResponse(intentKey: string, lang: 'bn' | 'en', confidence: number, complaintCat?: string | null): AIResponse {
  const kbItem = kb[intentKey];
  const route = extraRoutes[intentKey] ?? kbItem?.route;
  const answer =
    lang === 'bn'
      ? (bnExtraAnswers[intentKey] ?? kbItem?.answer_bn ?? enAnswers[intentKey] ?? '')
      : (enAnswers[intentKey] ?? kbItem?.answer_bn ?? '');

  const complaintNote =
    intentKey === 'complaint' && complaintCat
      ? lang === 'bn'
        ? ` (শনাক্ত ক্যাটাগরি: ${complaintCat})`
        : ` (Auto-detected category: ${complaintCat})`
      : '';

  return {
    intent: intentKey,
    answer: `${answer}${complaintNote}`,
    route,
    actionLabel: route ? getActionLabel(route, lang) : undefined,
    detectedComplaintCategory: complaintCat ?? undefined,
    confidence: Number(confidence.toFixed(2)),
    isRefused: false,
  };
}

function scoreIntentRules(normalizedLower: string): { intent: string; score: number } | null {
  let best: { intent: string; score: number } | null = null;
  for (const rule of INTENT_RULES) {
    let score = 0;
    for (const pat of rule.keywords) {
      if (pat.test(normalizedLower)) score += 0.65;
    }
    if (score > 0 && rule.boostWords) {
      for (const bPat of rule.boostWords) {
        if (bPat.test(normalizedLower)) score += 0.25;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { intent: rule.intent, score: Math.min(1, score) };
    }
  }
  return best;
}

export function queryStaySpaceAI(question: string, lang: 'bn' | 'en' = 'bn'): AIResponse {
  const qClean = question.trim();
  if (!qClean) {
    return {
      intent: 'empty',
      answer: lang === 'bn' ? 'দয়া করে আপনার প্রশ্ন লিখুন।' : 'Please enter a question or room requirement.',
      confidence: 0,
      isRefused: false,
    };
  }

  const normalized = normalizeBilingualText(qClean);
  const qLower = normalized.toLowerCase();

  // 1. Extract Search Slots early & check Greeting
  const slots = extractSearchSlots(qClean);
  const hasDomainSignal = STAYSPACE_DOMAIN_SIGNAL.test(normalized) || Boolean(slots.locationMatch);

  if (
    !hasDomainSignal &&
    !slots.isDiscoveryRequest &&
    (GREETING_PATTERNS.some((pat) => pat.test(qLower)) ||
      (GREETING_TOKEN_RE.test(qLower) && qLower.split(/\s+/).length <= 5))
  ) {
    return {
      intent: 'greeting',
      answer:
        lang === 'bn'
          ? 'আসসালামু আলাইকুম! আমি StaySpace AI। আপনি বাংলা, ইংরেজি বা Banglish-এ সরাসরি বাসা খুঁজতে পারেন—যেমন: "bachelor room in dhanmondi under 5000tk", অথবা ভাড়া, বুকিং, বুস্ট বা কমপ্লেইন সম্পর্কে জানতে পারেন।'
          : 'Hello! I am StaySpace AI. Ask me naturally to find housing—like "room need in dhanmondi" or "bachelor room under 5000tk"—or ask about bookings, rent payments, ৳299 boosts, and NID compliance.',
      suggestedPrompts:
        lang === 'bn'
          ? ['ধানমন্ডি ৫০০০ টাকার মধ্যে ব্যাচেলর রুম', 'near me mess under 6000', '৳299 Boost ও রিফান্ড নিয়ম']
          : ['room need in dhanmondi', 'bachelor room under 5000tk', 'Explain ৳299 Boost & Refunds'],
      confidence: 1,
      isRefused: false,
    };
  }

  // 2. Maintenance / Complaint classification guard (prevents "wifi problem in room" from triggering Search)
  const detectedCat = predictComplaintCategory(normalized);
  const explicitProblemSignal =
    /\b(problem|issue|broken|leak|leaking|repair|fix|complaint|complain|ticket|not\s*working|slow|noshto|kaj\s*kore\s*na)\b|সমস্যা|নষ্ট|কাজ\s*করে\s*না|মেরামত/i.test(
      qLower,
    );
  const amenityQuestionOrFilter = /\b(filter|with|amenities|amenity|facility|facilities)\b|ফিল্টার|সহ/i.test(qLower);
  if (explicitProblemSignal || (detectedCat && !slots.isDiscoveryRequest && !amenityQuestionOrFilter)) {
    return buildIntentResponse('complaint', lang, 0.92, detectedCat);
  }

  // 3. Score explicit platform/portal intents (pricing, police, booking, invoice, owner, favorites)
  const ruleHit = scoreIntentRules(qLower);

  // 4. Out-of-Domain Guardrail (only refuse if truly off-topic AND zero housing signals)
  if (!hasDomainSignal && !ruleHit && !slots.isDiscoveryRequest) {
    if (OUT_OF_DOMAIN_PATTERNS.some((pat) => pat.test(qLower))) {
      return {
        intent: 'refused',
        answer:
          lang === 'bn'
            ? 'আমি শুধুমাত্র StaySpace প্ল্যাটফর্ম সম্পর্কিত (বাসা/রুম/মেস খোঁজা, বুকিং, ভাড়া পরিশোধ, কমপ্লেইন, প্রাইসিং ও ভেরিফিকেশন) সহায়তা দিতে পারি। নিচের যেকোনো উদাহরণ চেষ্টা করে দেখতে পারেন:'
            : 'I specialize strictly in StaySpace housing search, bookings, digital rent, boosts, and verification. Try asking something like one of the examples below:',
        suggestedPrompts:
          lang === 'bn'
            ? ['ধানমন্ডিতে রুম লাগবে', 'মিরপুরে ব্যাচেলর সিট ৫০০০ টাকায়', 'ভাড়া দেব কীভাবে?']
            : ['room need in dhanmondi', 'bachelor room under 5000tk', 'How does Police verification work?'],
        confidence: 0,
        isRefused: true,
      };
    }
  }

  // 6. Decide priority cleanly:
  // Non-search explicit portal rules (e.g. "pay rent", "cancel booking", "৳299 boost") beat generic room discovery unless user explicitly gave Search Slots AND didn't ask an explicit portal action
  const nonSearchStrongRule =
    ruleHit &&
    !['search', 'budget', 'amenities', 'property_types'].includes(ruleHit.intent) &&
    ruleHit.score >= 0.65;

  if (nonSearchStrongRule && ruleHit) {
    return buildIntentResponse(ruleHit.intent, lang, ruleHit.score);
  }

  // 7. Property Discovery / Natural Search Intent ("room need in dhanmondi", "bachelor room under 5000tk", etc.)
  if (slots.isDiscoveryRequest) {
    const summaryParts = slots.chips.map((c) => (lang === 'bn' ? c.labelBn : c.label));
    const summaryText =
      summaryParts.length > 0
        ? summaryParts.join(' · ')
        : lang === 'bn'
          ? 'সব লোকেশন'
          : 'All Bangladesh locations';

    const fuzzyNote =
      slots.locationMatch?.isFuzzyCorrected
        ? lang === 'bn'
          ? ` ("${slots.locationMatch.matchedFromToken}" থেকে "${slots.locationMatch.queryTerm}" ধরে নেওয়া হয়েছে)`
          : ` (matched "${slots.locationMatch.matchedFromToken}" → ${slots.locationMatch.queryTerm})`
        : '';

    const answer =
      lang === 'bn'
        ? `আপনার চাহিদা বুঝতে পেরেছি: ${summaryText}${fuzzyNote}। নিচের বাটনে ক্লিক করলে এই ফিল্টারগুলো সহ সরাসরি সার্চ ও ম্যাপ খুলে যাবে।`
        : `Got it — I matched your housing criteria: ${summaryText}${fuzzyNote}. Click below to open the Search & Interactive Map with these filters applied.`;

    const actionLabel = slots.locationMatch
      ? lang === 'bn'
        ? `${slots.locationMatch.queryTerm} খুঁজুন`
        : `Search ${slots.locationMatch.queryTerm}`
      : slots.nearMeIntent
        ? lang === 'bn'
          ? 'কাছাকাছি বাসা দেখুন'
          : 'Search Near Me'
        : lang === 'bn'
          ? 'ফিল্টারসহ বাসা দেখুন'
          : 'Open Filtered Search';

    return {
      intent: 'property_search',
      answer,
      route: '/search',
      actionLabel,
      searchFilter: slots.filter,
      extractedChips: slots.chips,
      nearMeIntent: slots.nearMeIntent,
      confidence: Math.min(0.99, 0.72 + slots.signalCount * 0.08),
      isRefused: false,
    };
  }

  // 8. Check exact KB alias & remaining rule/trigram matches
  if (aliases[qLower] && kb[aliases[qLower]]) {
    return buildIntentResponse(aliases[qLower], lang, 1.0);
  }

  if (ruleHit && ruleHit.score >= 0.5) {
    return buildIntentResponse(ruleHit.intent, lang, ruleHit.score);
  }

  let bestIntent: string | null = null;
  let bestScore = 0;
  for (const [aliasQuery, intent] of Object.entries(aliases)) {
    const score = trigramSimilarity(qLower, aliasQuery);
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }
  if (bestScore >= 0.34 && bestIntent && kb[bestIntent]) {
    return buildIntentResponse(bestIntent, lang, bestScore);
  }

  // 9. Smart Fallback: Housing-related phrasing gets Guided Discovery; unknown phrasing gets helpful prompts
  if (hasDomainSignal) {
    return {
      intent: 'guided_discovery',
      answer:
        lang === 'bn'
          ? 'আপনার StaySpace সংক্রান্ত চাহিদা বুঝতে পেরেছি! আরও নিখুঁত রেজাল্ট পেতে এলাকা বা বাজেট লিখে দেখতে পারেন, অথবা সরাসরি Search ম্যাপ খুলুন।'
          : 'I see you are asking about StaySpace housing or services! Tell me an area and budget (for example: "bachelor room in Mirpur under 6000tk"), or open Search directly.',
      route: '/search',
      actionLabel: getActionLabel('/search', lang),
      suggestedPrompts:
        lang === 'bn'
          ? ['ধানমন্ডি ৫০০০ টাকার মধ্যে রুম', 'বসুন্ধরা ফ্যামিলি ফ্ল্যাট', '৳299 বুস্ট প্যাক কী?']
          : ['room need in dhanmondi', 'bachelor room under 5000tk', 'How does booking work?'],
      confidence: 0.45,
      isRefused: false,
    };
  }

  return {
    intent: 'unrecognized',
    answer:
      lang === 'bn'
        ? 'দুঃখিত, প্রশ্নটি পুরোপুরি বুঝতে পারিনি। আপনি বাসা খোঁজা (যেমন "মিরপুর ১০ মেস ৫০০০ টাকা"), বুকিং, ভাড়া পেমেন্ট বা কমপ্লেইন লিখে চেষ্টা করতে পারেন।'
        : "I couldn't match that to a StaySpace topic yet. Try asking for rooms by area & budget (e.g. \"room need in dhanmondi\", \"bachelor room under 5000tk\"), bookings, payments, or boosts.",
    suggestedPrompts:
      lang === 'bn'
        ? ['রুম দরকার ধানমন্ডিতে', 'ব্যাচেলর মেস ৫০০০ টাকায়', 'মালিকের বুস্ট কীভাবে কাজ করে?']
        : ['room need in dhanmondi', 'bachelor room under 5000tk', 'How to pay rent online?'],
    confidence: 0,
    isRefused: true,
  };
}

/** Lightweight bilingual keyword classifier for maintenance ticket categories */
export function predictComplaintCategory(text: string): string | null {
  if (!text || text.trim().length < 3) return null;
  const t = text.toLowerCase();

  if (
    t.includes('wifi') ||
    t.includes('internet') ||
    t.includes('router') ||
    t.includes('broadband') ||
    t.includes('ওয়াইফাই') ||
    t.includes('ইন্টারনেট') ||
    t.includes('slow net')
  ) {
    return 'Internet';
  }
  if (
    t.includes('water') ||
    t.includes('tap') ||
    t.includes('leak') ||
    t.includes('pipe') ||
    t.includes('toilet') ||
    t.includes('পানি') ||
    t.includes('ট্যাপ') ||
    t.includes('পাইপ') ||
    t.includes('বাথরুম')
  ) {
    return 'Plumbing';
  }
  if (
    t.includes('light') ||
    t.includes('fan') ||
    t.includes('current') ||
    t.includes('electric') ||
    t.includes('generator') ||
    t.includes('switch') ||
    t.includes('বিদ্যুৎ') ||
    t.includes('ফ্যান') ||
    t.includes('লাইট') ||
    t.includes('সুইচ')
  ) {
    return 'Electrical';
  }
  if (
    t.includes('clean') ||
    t.includes('dust') ||
    t.includes('garbage') ||
    t.includes('trash') ||
    t.includes('dirt') ||
    t.includes('ময়লা') ||
    t.includes('পরিষ্কার') ||
    t.includes('ঝাড়ু')
  ) {
    return 'Cleaning';
  }
  if (
    t.includes('bed') ||
    t.includes('chair') ||
    t.includes('table') ||
    t.includes('door') ||
    t.includes('lock') ||
    t.includes('window') ||
    t.includes('তালা') ||
    t.includes('চেয়ার') ||
    t.includes('টেবিল') ||
    t.includes('খাটিয়া')
  ) {
    return 'Furniture';
  }
  if (
    t.includes('theft') ||
    t.includes('cctv') ||
    t.includes('security') ||
    t.includes('guard') ||
    t.includes('চুরি') ||
    t.includes('নিরাপত্তা') ||
    t.includes('সিসিটিভি')
  ) {
    return 'Security';
  }
  return null;
}
