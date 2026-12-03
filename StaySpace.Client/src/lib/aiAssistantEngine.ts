import systemAssistantData from '../data/system_assistant.json';

export interface AIResponse {
  intent: string;
  answer: string;
  route?: string;
  actionLabel?: string;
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

// English translated answers for dual-language support
const enAnswers: Record<string, string> = {
  about: 'StaySpace is a zero-subscription housing discovery and rental platform built for Bangladesh—connecting families, working professionals, and students directly with landlords.',
  search: 'Use the Search page to find flats, single rooms, sublets, hostels, or mess seats by city or neighborhood. Filter by division, district, property type, budget, and amenities.',
  budget: 'Set minimum and maximum monthly rent filters in the search drawer to narrow down places matching your budget.',
  amenities: 'Filter by amenities such as WiFi, AC, Generator, Meal, CCTV, Lift, Attached Bath, or Parking.',
  property_types: 'Available property types include Hostel, Mess, Apartment, Sublet, and Single Room with per-seat or whole-flat targets.',
  register: 'Open the Register page to create your account and select your role (Seeker, Tenant, or Property Owner).',
  login: 'Sign in to access your portal, view bookings, pay invoices, or manage listings.',
  booking: 'Open the property details to view room layouts and submit an instant seat booking request.',
  booking_status: 'Check the status of your booking requests (Pending, Approved, CheckedIn) in your Tenant Bookings portal.',
  cancel_booking: 'You can cancel pending booking requests directly from your Tenant Bookings page.',
  invoice: 'View monthly rent invoices, previous dues, utility charges, and payment receipts in your Tenant Invoices portal.',
  pay_rent: 'Click "Pay Now" on any pending invoice to complete your digital rent payment.',
  agreement: 'Access your legally binding verified digital tenancy agreement (#AGR-2026-0001) in your Tenant Agreement page.',
  complaint: 'Submit maintenance complaints (WiFi, Plumbing, Electrical, Cleaning) with photo uploads from the Tenant Complaints portal.',
  complaint_status: 'Track real-time progress on your maintenance tickets (Pending, In Progress, Resolved).',
  owner_add_property: 'List your hostel, mess, or apartment through the 4-step wizard in the Owner Portal.',
  owner_bookings: 'Review, approve, or reject incoming seat booking applications and perform digital check-ins.',
  owner_allocations: 'Manage room capacities and seat statuses in the interactive allocation matrix.',
  owner_invoices: 'Issue automated monthly billing cycles or record cash payment receipts with 1-click receipts.',
  owner_complaints: 'View and resolve maintenance complaints submitted by your residential tenants.',
};

const routeLabelsBn: Record<string, string> = {
  '/': 'হোমপেজে যান',
  '/search': 'বাসা খুঁজুন',
  '/register': 'রেজিস্টার পেজ',
  '/login': 'লগইন পেজ',
  '/portal/tenant/bookings': 'বুকিংস দেখুন',
  '/portal/tenant/invoices': 'ভাড়া পেজ',
  '/portal/tenant/agreement': 'চুক্তিপত্র দেখুন',
  '/portal/tenant/complaints': 'কমপ্লেইন পেজ',
  '/portal/owner/properties/new': 'নতুন প্রোপার্টি যোগ',
  '/portal/owner/bookings': 'বুকিং আবেদন দেখুন',
  '/portal/owner/allocations': 'সিট ম্যাট্রিক্স',
  '/portal/owner/invoices': 'ভাড়া কালেকশন',
  '/portal/owner/complaints': 'টিকেট সমাধান',
};

// Strict out-of-domain keywords for refusal
const OUT_OF_DOMAIN_PATTERNS = [
  /who (is|was)/i,
  /capital of/i,
  /president/i,
  /prime minister/i,
  /weather/i,
  /recipe/i,
  /poem/i,
  /joke/i,
  /write code/i,
  /python code/i,
  /chatgpt/i,
  /llm/i,
  /cricket/i,
  /football/i,
  /movie/i,
  /cinema/i,
  /গান/i,
  /কবিতা/i,
  /রান্না/i,
  /আবহাওয়া/i,
  /প্রধানমন্ত্রী/i,
  /রাষ্ট্রপতি/i,
];

// Helper: Calculate trigram similarity
function trigramSimilarity(str1: string, str2: string): number {
  const s1 = '  ' + str1.toLowerCase().trim() + '  ';
  const s2 = '  ' + str2.toLowerCase().trim() + '  ';

  const t1 = new Set<string>();
  for (let i = 0; i < s1.length - 2; i++) {
    t1.add(s1.substring(i, i + 3));
  }

  const t2 = new Set<string>();
  for (let i = 0; i < s2.length - 2; i++) {
    t2.add(s2.substring(i, i + 3));
  }

  let intersection = 0;
  for (const t of t1) {
    if (t2.has(t)) intersection++;
  }

  return (2 * intersection) / (t1.size + t2.size);
}

export function queryStaySpaceAI(question: string, lang: 'bn' | 'en' = 'bn'): AIResponse {
  const qClean = question.trim();
  const qLower = qClean.toLowerCase();

  // 1. Guardrail Check: Check out-of-domain patterns
  for (const pat of OUT_OF_DOMAIN_PATTERNS) {
    if (pat.test(qLower)) {
      return {
        intent: 'refused',
        answer:
          lang === 'bn'
            ? 'আমি শুধুমাত্র StaySpace প্ল্যাটফর্ম সম্পর্কিত (বাসা/সিট বুকিং, ভাড়া পরিশোধ, মেস কমপ্লেইন, ওনার ফিচার) প্রশ্নের উত্তর দিতে পারি। সাধারণ জ্ঞান বা প্ল্যাটফর্মের বাইরের প্রশ্নের উত্তর দেওয়া আমার আওতাভুক্ত নয়।'
            : 'I can only assist with StaySpace platform operations (seat bookings, rent payments, complaints, digital agreements, and owner management). Out-of-domain general knowledge questions are restricted.',
        confidence: 0,
        isRefused: true,
      };
    }
  }

  // 2. Exact Alias Matching
  if (aliases[qLower]) {
    const matchedIntent = aliases[qLower];
    const item = kb[matchedIntent];
    if (item) {
      return {
        intent: matchedIntent,
        answer: lang === 'bn' ? item.answer_bn : (enAnswers[matchedIntent] || item.answer_bn),
        route: item.route,
        actionLabel: lang === 'bn' ? (routeLabelsBn[item.route] || 'পেজে যান →') : 'Go to Page →',
        confidence: 1.0,
        isRefused: false,
      };
    }
  }

  // 3. Approximate Trigram Matching across all Aliases
  let bestIntent: string | null = null;
  let bestScore = 0;

  for (const [aliasQuery, intent] of Object.entries(aliases)) {
    const score = trigramSimilarity(qLower, aliasQuery);
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
    }
  }

  // Also check keywords against KB text
  for (const [intentKey, item] of Object.entries(kb)) {
    const score = trigramSimilarity(qLower, item.answer_bn);
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intentKey;
    }
  }

  const threshold = 0.22; // strict threshold

  if (bestScore >= threshold && bestIntent && kb[bestIntent]) {
    const item = kb[bestIntent];
    return {
      intent: bestIntent,
      answer: lang === 'bn' ? item.answer_bn : (enAnswers[bestIntent] || item.answer_bn),
      route: item.route,
      actionLabel: lang === 'bn' ? (routeLabelsBn[item.route] || 'পেজে যান →') : 'Go to Page →',
      confidence: Number(bestScore.toFixed(2)),
      isRefused: false,
    };
  }

  // 4. Fallback Refusal
  return {
    intent: 'unrecognized',
    answer:
      lang === 'bn'
        ? 'দুঃখিত, আপনার প্রশ্নটি বুঝতে পারিনি। আপনি StaySpace-এ বাসা খোঁজা, সিট বুকিং, ভাড়া পরিশোধ (ডিজিটাল পেমেন্ট) বা কমপ্লেইন সংক্রান্ত প্রশ্ন করতে পারেন।'
        : "I'm sorry, I couldn't recognize your query. Please ask questions specifically regarding StaySpace accommodation search, booking, rent payments, or complaints.",
    confidence: 0,
    isRefused: true,
  };
}

// Lightweight bilingual keyword classifier for maintenance ticket categories
export function predictComplaintCategory(text: string): string | null {
  if (!text || text.trim().length < 3) return null;
  const t = text.toLowerCase();
  
  if (t.includes('wifi') || t.includes('internet') || t.includes('router') || t.includes('net') || t.includes('ওয়াইফাই') || t.includes('ইন্টারনেট') || t.includes('slow net')) {
    return 'Internet';
  }
  if (t.includes('water') || t.includes('tap') || t.includes('leak') || t.includes('pipe') || t.includes('toilet') || t.includes('bath') || t.includes('পানি') || t.includes('ট্যাপ') || t.includes('পাইপ') || t.includes('বাথরুম')) {
    return 'Plumbing';
  }
  if (t.includes('light') || t.includes('fan') || t.includes('current') || t.includes('electric') || t.includes('generator') || t.includes('switch') || t.includes('বিদ্যুৎ') || t.includes('ফ্যান') || t.includes('লাইট') || t.includes('সুইচ')) {
    return 'Electrical';
  }
  if (t.includes('clean') || t.includes('dust') || t.includes('garbage') || t.includes('trash') || t.includes('dirt') || t.includes('ময়লা') || t.includes('পরিষ্কার') || t.includes('ঝাড়ু')) {
    return 'Cleaning';
  }
  if (t.includes('bed') || t.includes('chair') || t.includes('table') || t.includes('door') || t.includes('lock') || t.includes('window') || t.includes('তালা') || t.includes('চেয়ার') || t.includes('টেবিল') || t.includes('খাটিয়া')) {
    return 'Furniture';
  }
  if (t.includes('theft') || t.includes('cctv') || t.includes('security') || t.includes('guard') || t.includes('চুরি') || t.includes('নিরাপত্তা') || t.includes('সিসিটিভি')) {
    return 'Security';
  }
  return null;
}

