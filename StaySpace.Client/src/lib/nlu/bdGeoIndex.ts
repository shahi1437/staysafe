import {
  BD_DISTRICTS,
  BD_DIVISIONS,
  getUpazilasAndThanasForDistrict,
} from '../../data/bdLocationHierarchy';
import { TOP_POPULAR_HUBS } from '../../data/bangladeshLocations';

export interface GeoMatchResult {
  /** Clean English query token safe for backend Title/Area/City/Address search */
  queryTerm: string;
  /** Optional city constraint when explicitly matching a district/city */
  city?: string;
  /** Human-readable display label (e.g. "Dhanmondi, Dhaka") */
  displayLabel: string;
  displayLabelBn: string;
  lat?: number;
  lng?: number;
  isFuzzyCorrected: boolean;
  matchedFromToken: string;
}

interface GeoCandidate {
  canonical: string;
  displayEn: string;
  displayBn: string;
  city?: string;
  lat?: number;
  lng?: number;
  aliases: string[];
  priority: number;
}

const URBAN_NEIGHBORHOOD_CANDIDATES: GeoCandidate[] = [
  {
    canonical: 'Dhanmondi',
    displayEn: 'Dhanmondi, Dhaka',
    displayBn: 'ধানমন্ডি, ঢাকা',
    city: 'Dhaka',
    lat: 23.7461,
    lng: 90.3742,
    aliases: ['dhanmondi', 'danmondi', 'dhanmandi', 'dhanmondhi', 'jigatola', 'kalabagan', 'green road', 'lalmatia', 'ধানমন্ডি', 'জিগাতলা', 'কলাবাগান', 'লালমাটিয়া'],
    priority: 10,
  },
  {
    canonical: 'Mirpur',
    displayEn: 'Mirpur, Dhaka',
    displayBn: 'মিরপুর, ঢাকা',
    city: 'Dhaka',
    lat: 23.8041,
    lng: 90.3667,
    aliases: ['mirpur', 'mirpr', 'mirpur 10', 'mirpur 1', 'mirpur 2', 'mirpur 11', 'mirpur 12', 'pallabi', 'kazipara', 'shewrapara', 'মিরপুর', 'পল্লবী', 'কাজীপাড়া'],
    priority: 10,
  },
  {
    canonical: 'Uttara',
    displayEn: 'Uttara, Dhaka',
    displayBn: 'উত্তরা, ঢাকা',
    city: 'Dhaka',
    lat: 23.8759,
    lng: 90.3795,
    aliases: ['uttara', 'uttora', 'uttra', 'diabari', 'azampur', 'abdullahpur', 'উত্তরা', 'দিয়াবাড়ি'],
    priority: 10,
  },
  {
    canonical: 'Bashundhara',
    displayEn: 'Bashundhara R/A, Dhaka',
    displayBn: 'বসুন্ধরা আবাসিক, ঢাকা',
    city: 'Dhaka',
    lat: 23.8191,
    lng: 90.4526,
    aliases: ['bashundhara', 'basundhara', 'bashundhora', 'boshundhara', 'basundora', 'bhatara', 'vatara', 'nadda', 'kuril', 'baridhara', 'বসুন্ধরা', 'ভাটারা', 'বারিধারা', 'কুড়িল'],
    priority: 10,
  },
  {
    canonical: 'Mohammadpur',
    displayEn: 'Mohammadpur, Dhaka',
    displayBn: 'মোহাম্মদপুর, ঢাকা',
    city: 'Dhaka',
    lat: 23.7655,
    lng: 90.3586,
    aliases: ['mohammadpur', 'mohammadpr', 'mohammodpur', 'adabor', 'shekhertek', 'bosila', 'tajmahal road', 'মোহাম্মদপুর', 'আদাবর', 'বসিলা'],
    priority: 10,
  },
  {
    canonical: 'Farmgate',
    displayEn: 'Farmgate / Tejgaon, Dhaka',
    displayBn: 'ফার্মগেট / তেজগাঁও, ঢাকা',
    city: 'Dhaka',
    lat: 23.7568,
    lng: 90.3897,
    aliases: ['farmgate', 'farmget', 'tejgaon', 'indira road', 'rajabazar', 'karwan bazar', 'ফার্মগেট', 'তেজগাঁও'],
    priority: 9,
  },
  {
    canonical: 'Banani',
    displayEn: 'Banani / Gulshan, Dhaka',
    displayBn: 'বনানী / গুলশান, ঢাকা',
    city: 'Dhaka',
    lat: 23.7925,
    lng: 90.4078,
    aliases: ['banani', 'bonani', 'gulshan', 'gulshn', 'gulsan', 'mohakhali', 'niketan', 'বনানী', 'গুলশান', 'মহাখালী'],
    priority: 9,
  },
  {
    canonical: 'Badda',
    displayEn: 'Badda / Rampura / Aftabnagar',
    displayBn: 'বাড্ডা / রামপুরা / আফতাবনগর',
    city: 'Dhaka',
    lat: 23.7805,
    lng: 90.4267,
    aliases: ['badda', 'rampura', 'aftabnagar', 'banasree', 'merul badda', 'বাড্ডা', 'রামপুরা', 'আফতাবনগর', 'বনশ্রী'],
    priority: 9,
  },
  {
    canonical: 'Motijheel',
    displayEn: 'Motijheel / Khilgaon / Malibagh',
    displayBn: 'মতিঝিল / খিলগাঁও / মালিবাগ',
    city: 'Dhaka',
    lat: 23.733,
    lng: 90.4172,
    aliases: ['motijheel', 'khilgaon', 'malibagh', 'shantinagar', 'moghbazar', 'elephant road', 'shahbagh', 'hatirpool', 'মতিঝিল', 'খিলগাঁও', 'মালিবাগ', 'শান্তিনগর', 'মগবাজার'],
    priority: 9,
  },
  {
    canonical: 'Ashulia',
    displayEn: 'Ashulia / Savar',
    displayBn: 'আশুলিয়া / সাভার',
    lat: 23.8915,
    lng: 90.3208,
    aliases: ['ashulia', 'asulia', 'dattapara', 'savar', 'sabar', 'epz', 'hemayetpur', 'aminbazar', 'আশুলিয়া', 'দত্তপাড়া', 'সাভার'],
    priority: 10,
  },
  {
    canonical: 'Chattogram',
    displayEn: 'Chattogram (GEC / Agrabad / Chawkbazar)',
    displayBn: 'চট্টগ্রাম',
    city: 'Chattogram',
    lat: 22.3569,
    lng: 91.8339,
    aliases: ['chattogram', 'chittagong', 'ctg', 'chattagram', 'gec', 'nasirabad', 'agrabad', 'halishahar', 'chawkbazar', 'muradpur', 'চট্টগ্রাম', 'জিইসি', 'আগ্রাবাদ', 'চকবাজার'],
    priority: 9,
  },
  {
    canonical: 'Sylhet',
    displayEn: 'Sylhet (Zindabazar / Akhalia / Upashahar)',
    displayBn: 'সিলেট',
    city: 'Sylhet',
    lat: 24.8949,
    lng: 91.8687,
    aliases: ['sylhet', 'syllet', 'sylet', 'zindabazar', 'amberkhana', 'akhalia', 'upashahar', 'subidbazar', 'সিলেট', 'জিন্দাবাজার', 'আখালিয়া'],
    priority: 9,
  },
  {
    canonical: 'Rajshahi',
    displayEn: 'Rajshahi (Binodpur / Shaheb Bazar)',
    displayBn: 'রাজশাহী',
    city: 'Rajshahi',
    lat: 24.3745,
    lng: 88.6042,
    aliases: ['rajshahi', 'rajshai', 'binodpur', 'shaheb bazar', 'kazla', 'talaimari', 'lakshmipur', 'রাজশাহী', 'বিনোদপুর', 'কাজলা'],
    priority: 9,
  },
  {
    canonical: 'Khulna',
    displayEn: 'Khulna',
    displayBn: 'খুলনা',
    city: 'Khulna',
    lat: 22.8456,
    lng: 89.5403,
    aliases: ['khulna', 'sonadanga', 'khalishpur', 'daulatpur', 'gollamari', 'খুলনা', 'সোনাডাঙ্গা'],
    priority: 8,
  },
  {
    canonical: 'Mymensingh',
    displayEn: 'Mymensingh',
    displayBn: 'ময়মনসিংহ',
    city: 'Mymensingh',
    lat: 24.7471,
    lng: 90.4203,
    aliases: ['mymensingh', 'mymensing', 'charpara', 'ganginar par', 'ময়মনসিংহ', 'চরপাড়া'],
    priority: 8,
  },
];

const LEGACY_DISTRICT_SPELLINGS: Record<string, string[]> = {
  Cumilla: ['comilla', 'kumilla', 'কুমিল্লা'],
  Bogura: ['bogra', 'বগুড়া'],
  Barishal: ['barisal', 'বরিশাল'],
  Jashore: ['jessore', 'যশোর'],
  Chattogram: ['chittagong', 'ctg'],
  "Cox's Bazar": ['coxs bazar', 'coxsbazar', 'cox bazar', 'কক্সবাজার'],
  Narayanganj: ['narayangonj', 'নারায়ণগঞ্জ'],
};

let cachedCandidates: GeoCandidate[] | null = null;

function buildGeoIndex(): GeoCandidate[] {
  if (cachedCandidates) return cachedCandidates;

  const list: GeoCandidate[] = [...URBAN_NEIGHBORHOOD_CANDIDATES];
  const seenKeys = new Set(list.map((c) => c.canonical.toLowerCase()));

  // Add Popular Hubs
  for (const hub of TOP_POPULAR_HUBS) {
    if (!seenKeys.has(hub.tag.toLowerCase())) {
      seenKeys.add(hub.tag.toLowerCase());
      list.push({
        canonical: hub.tag,
        displayEn: hub.label,
        displayBn: hub.label,
        city: hub.city,
        aliases: [hub.tag.toLowerCase(), hub.label.toLowerCase()],
        priority: 8,
      });
    }
  }

  // Add all 64 Districts & their Upazilas/Thanas from official hierarchy
  for (const dist of BD_DISTRICTS) {
    const legacy = LEGACY_DISTRICT_SPELLINGS[dist.name] ?? [];
    if (!seenKeys.has(dist.name.toLowerCase())) {
      seenKeys.add(dist.name.toLowerCase());
      list.push({
        canonical: dist.name,
        displayEn: dist.name,
        displayBn: dist.bnName,
        city: dist.name,
        lat: dist.lat,
        lng: dist.lng,
        aliases: [dist.name.toLowerCase(), dist.bnName, ...legacy],
        priority: dist.name === 'Dhaka' ? 5 : 7,
      });
    }

    const upazilas = getUpazilasAndThanasForDistrict(dist.id);
    for (const upa of upazilas) {
      const cleanName = upa.name
        .replace(/ Thana$/i, '')
        .replace(/ Metro$/i, '')
        .split(' / ')[0]
        .trim();
      const key = cleanName.toLowerCase();
      if (!seenKeys.has(key) && cleanName.length >= 3) {
        seenKeys.add(key);
        list.push({
          canonical: cleanName,
          displayEn: `${cleanName}, ${dist.name}`,
          displayBn: `${upa.bnName.replace(/ থানা$/, '')}, ${dist.bnName}`,
          city: dist.name,
          lat: upa.lat ?? dist.lat,
          lng: upa.lng ?? dist.lng,
          aliases: [key, upa.bnName.replace(/ থানা$/, '')],
          priority: upa.isMetro ? 8 : 6,
        });
      }
    }
  }

  // Add Divisions at lower priority so specific neighborhoods/districts win first
  for (const div of BD_DIVISIONS) {
    if (!seenKeys.has(div.name.toLowerCase())) {
      seenKeys.add(div.name.toLowerCase());
      list.push({
        canonical: div.name,
        displayEn: `${div.name} Division`,
        displayBn: `${div.bnName} বিভাগ`,
        lat: div.lat,
        lng: div.lng,
        aliases: [div.name.toLowerCase(), div.bnName],
        priority: 4,
      });
    }
  }

  cachedCandidates = list;
  return list;
}

/** Bounded Damerau/Levenshtein edit distance for fast typo tolerance */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

// Common non-location query words that must never be fuzzy-matched to a BD town
const STOPWORDS = new Set([
  'room', 'rooms', 'need', 'want', 'find', 'search', 'looking', 'bachelor', 'family',
  'female', 'male', 'girls', 'boys', 'hostel', 'mess', 'flat', 'sublet', 'rent',
  'vara', 'bhara', 'under', 'below', 'above', 'near', 'with', 'wifi', 'ac', 'seat',
  'seats', 'bed', 'beds', 'please', 'help', 'show', 'open', 'cheapest', 'cheap',
  'good', 'best', 'price', 'cost', 'taka', 'tk', 'bdt', 'home', 'house', 'stay',
  'stayspace', 'staysafe', 'police', 'owner', 'tenant', 'seeker', 'booking', 'book',
  'invoice', 'payment', 'boost', 'complaint', 'hello', 'hi', 'salam', 'kmn', 'aso',
  'lagbe', 'chai', 'ache', 'ase', 'koto', 'moddhe', 'er', 'in', 'at', 'on', 'for',
  'the', 'and', 'or', 'is', 'are', 'how', 'what', 'where', 'when', 'who', 'why',
]);

/**
 * Matches an arbitrary English/Bengali/Banglish query against Bangladesh locations
 * with exact phrase matching first and bounded edit-distance typo fallback second.
 */
export function matchBangladeshiLocation(rawQuery: string): GeoMatchResult | null {
  const q = rawQuery.toLowerCase().trim();
  if (!q) return null;

  const candidates = buildGeoIndex();

  // 1. Exact / word-boundary / phrase substring match (highest precision)
  let bestExact: { candidate: GeoCandidate; alias: string; score: number } | null = null;
  for (const cand of candidates) {
    for (const alias of cand.aliases) {
      if (alias.length < 3) continue;
      // Match whole token boundaries for ASCII aliases or direct inclusion for Bengali/multiword
      const isAscii = /^[a-z0-9\s\-']+$/i.test(alias);
      let hit = false;
      if (isAscii) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        hit = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(q);
      } else {
        hit = q.includes(alias);
      }
      if (hit) {
        const score = cand.priority * 10 + alias.length;
        if (!bestExact || score > bestExact.score) {
          bestExact = { candidate: cand, alias, score };
        }
      }
    }
  }

  if (bestExact) {
    const c = bestExact.candidate;
    return {
      queryTerm: c.canonical,
      city: c.city && c.canonical === c.city ? c.city : undefined,
      displayLabel: c.displayEn,
      displayLabelBn: c.displayBn,
      lat: c.lat,
      lng: c.lng,
      isFuzzyCorrected: false,
      matchedFromToken: bestExact.alias,
    };
  }

  // 2. Token-level fuzzy matching (handles typos like "danmondi", "basundora", "rajshai")
  const tokens = q
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 4 && !STOPWORDS.has(tok));

  let bestFuzzy: { candidate: GeoCandidate; token: string; dist: number } | null = null;
  for (const token of tokens) {
    const maxAllowedDist = token.length >= 7 ? 2 : 1;
    for (const cand of candidates) {
      for (const alias of cand.aliases) {
        if (alias.includes(' ') || alias.length < 4) continue;
        const dist = editDistance(token, alias);
        if (dist <= maxAllowedDist) {
          if (
            !bestFuzzy ||
            dist < bestFuzzy.dist ||
            (dist === bestFuzzy.dist && cand.priority > bestFuzzy.candidate.priority)
          ) {
            bestFuzzy = { candidate: cand, token, dist };
          }
        }
      }
    }
  }

  if (bestFuzzy) {
    const c = bestFuzzy.candidate;
    return {
      queryTerm: c.canonical,
      city: c.city && c.canonical === c.city ? c.city : undefined,
      displayLabel: c.displayEn,
      displayLabelBn: c.displayBn,
      lat: c.lat,
      lng: c.lng,
      isFuzzyCorrected: true,
      matchedFromToken: bestFuzzy.token,
    };
  }

  return null;
}
