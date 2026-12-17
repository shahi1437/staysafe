import rawGeo from './bdGeoData.json';

export type JurisdictionKind = 'CityCorporation' | 'Municipality' | 'Union' | 'OtherLocalArea';

export interface GeoDivision {
  id: string;
  name: string;
  bnName: string;
  lat: number;
  lng: number;
}

export interface GeoDistrict {
  id: string;
  divisionId: string;
  name: string;
  bnName: string;
  lat: number;
  lng: number;
}

export interface GeoUpazilaOrThana {
  id: string;
  districtId: string;
  name: string;
  bnName: string;
  isMetro?: boolean;
  lat?: number;
  lng?: number;
  cityCorpName?: string;
  cityCorpBn?: string;
  localities?: { name: string; bnName: string }[];
}

export interface GeoUnionOrArea {
  id: string;
  upazilaId: string;
  name: string;
  bnName: string;
  kind: JurisdictionKind;
}

export interface BDLocationSelection {
  divisionId?: string;
  districtId?: string;
  upazilaId?: string;
  jurisdictionKind?: JurisdictionKind;
  localAreaId?: string;
  wardOrLocality?: string;
}

interface RawGeoShape {
  divisions: [string, string, string, number, number][];
  districts: [string, string, string, string, number, number][];
  upazilas: [string, string, string, string][];
  unions: [string, string, string, string][];
}

const geo = rawGeo as RawGeoShape;

export const BD_DIVISIONS: GeoDivision[] = geo.divisions.map(([id, name, bnName, lat, lng]) => ({
  id,
  name,
  bnName,
  lat,
  lng,
}));

export const BD_DISTRICTS: GeoDistrict[] = geo.districts.map(([id, divisionId, name, bnName, lat, lng]) => ({
  id,
  divisionId,
  name,
  bnName,
  lat,
  lng,
}));

// Metro Thanas, City Corporations & Ward/Locality coordinates supplementing rural Upazilas
const METRO_THANAS_BY_DISTRICT_NAME: Record<string, Omit<GeoUpazilaOrThana, 'districtId'>[]> = {
  Dhaka: [
    {
      id: 'm-dhk-dhanmondi',
      name: 'Dhanmondi Thana',
      bnName: 'ধানমন্ডি থানা',
      isMetro: true,
      lat: 23.7461,
      lng: 90.3742,
      cityCorpName: 'Dhaka South City Corporation',
      cityCorpBn: 'ঢাকা দক্ষিণ সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 15 · Dhanmondi Road 1-15', bnName: 'ওয়ার্ড ১৫ · ধানমন্ডি ১-১৫' },
        { name: 'Jigatola / Shankar', bnName: 'জিগাতলা / শংকর' },
        { name: 'Kalabagan / Green Road', bnName: 'কলাবাগান / গ্রীন রোড' },
        { name: 'Lalmatia (Blocks A-G)', bnName: 'লালমাটিয়া (ব্লক এ-জি)' },
      ],
    },
    {
      id: 'm-dhk-mirpur',
      name: 'Mirpur / Pallabi Thana',
      bnName: 'মিরপুর / পল্লবী থানা',
      isMetro: true,
      lat: 23.8041,
      lng: 90.3667,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 3 · Mirpur-10 & 11', bnName: 'ওয়ার্ড ৩ · মিরপুর-১০ ও ১১' },
        { name: 'Ward 7 · Mirpur-2 & Rupnagar', bnName: 'ওয়ার্ড ৭ · মিরপুর-২ ও রূপনগর' },
        { name: 'Mirpur-12 / Pallabi Metro', bnName: 'মিরপুর-১২ / পল্লবী মেট্রো' },
        { name: 'Kazipara / Shewrapara', bnName: 'কাজীপাড়া / শেওড়াপাড়া' },
      ],
    },
    {
      id: 'm-dhk-uttara',
      name: 'Uttara (East & West) Thana',
      bnName: 'উত্তরা (পূর্ব ও পশ্চিম) থানা',
      isMetro: true,
      lat: 23.8759,
      lng: 90.3795,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 1 · Uttara Sectors 1-7', bnName: 'ওয়ার্ড ১ · উত্তরা সেক্টর ১-৭' },
        { name: 'Uttara Sectors 9-14', bnName: 'উত্তরা সেক্টর ৯-১৪' },
        { name: 'Diabari / Uttara North Metro', bnName: 'দিয়াবাড়ি / উত্তরা উত্তর মেট্রো' },
      ],
    },
    {
      id: 'm-dhk-bhatara',
      name: 'Bhatara / Bashundhara R/A',
      bnName: 'ভাটারা / বসুন্ধরা আবাসিক',
      isMetro: true,
      lat: 23.8191,
      lng: 90.4526,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Bashundhara R/A (Blocks A-M)', bnName: 'বসুন্ধরা আবাসিক (ব্লক এ-এম)' },
        { name: 'Ward 40 · Vatara / Baridhara J', bnName: 'ওয়ার্ড ৪০ · ভাটারা / বারিধারা জে' },
        { name: 'Nadda / Kuril Bishwa Road', bnName: 'নদ্দা / কুড়িল বিশ্বরোড' },
      ],
    },
    {
      id: 'm-dhk-gulshan',
      name: 'Gulshan / Banani Thana',
      bnName: 'গুলশান / বনানী থানা',
      isMetro: true,
      lat: 23.7925,
      lng: 90.4078,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 19 · Banani & Gulshan-2', bnName: 'ওয়ার্ড ১৯ · বনানী ও গুলশান-২' },
        { name: 'Gulshan-1 / Niketan', bnName: 'গুলশান-১ / নিকেতন' },
        { name: 'Mohakhali DOHS & Wireless', bnName: 'মহাখালী ডিওএইচএস' },
      ],
    },
    {
      id: 'm-dhk-mohammadpur',
      name: 'Mohammadpur / Adabor Thana',
      bnName: 'মোহাম্মদপুর / আদাবর থানা',
      isMetro: true,
      lat: 23.7655,
      lng: 90.3586,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 31 · Tajmahal & Noorjahan Rd', bnName: 'ওয়ার্ড ৩১ · তাজমহল রোড' },
        { name: 'Adabor / Shekhertek', bnName: 'আদাবর / শেখেরটেক' },
        { name: 'Bosila / Mohammadia Housing', bnName: 'বসিলা / মোহাম্মদিয়া হাউজিং' },
      ],
    },
    {
      id: 'm-dhk-tejgaon',
      name: 'Tejgaon / Sher-e-Bangla Nagar',
      bnName: 'তেজগাঁও / শেরেবাংলা নগর',
      isMetro: true,
      lat: 23.7568,
      lng: 90.3897,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Farmgate / Indira Road', bnName: 'ফার্মগেট / ইন্দিরা রোড' },
        { name: 'Monipuripara / Bijoy Sarani', bnName: 'মণিপুরিপাড়া / বিজয় সরণি' },
        { name: 'East Rajabazar / Nakhalpara', bnName: 'পূর্ব রাজাবাজার / নাখালপাড়া' },
      ],
    },
    {
      id: 'm-dhk-badda',
      name: 'Badda / Rampura Thana',
      bnName: 'বাড্ডা / রামপুরা থানা',
      isMetro: true,
      lat: 23.7805,
      lng: 90.4267,
      cityCorpName: 'Dhaka North City Corporation',
      cityCorpBn: 'ঢাকা উত্তর সিটি কর্পোরেশন',
      localities: [
        { name: 'Aftabnagar / Banasree', bnName: 'আফতাবনগর / বনশ্রী' },
        { name: 'Middle & North Badda', bnName: 'মধ্য ও উত্তর বাড্ডা' },
      ],
    },
    {
      id: 'm-dhk-motijheel',
      name: 'Motijheel / Khilgaon / Shahbagh',
      bnName: 'মতিঝিল / খিলগাঁও / শাহবাগ',
      isMetro: true,
      lat: 23.733,
      lng: 90.4172,
      cityCorpName: 'Dhaka South City Corporation',
      cityCorpBn: 'ঢাকা দক্ষিণ সিটি কর্পোরেশন',
      localities: [
        { name: 'Shantinagar / Siddheswari / Malibagh', bnName: 'শান্তিনগর / সিদ্ধেশ্বরী / মালিবাগ' },
        { name: 'Khilgaon Taltola / Goran', bnName: 'খিলগাঁও তালতলা / গোড়ান' },
        { name: 'Elephant Road / Hatirpool', bnName: 'এলিফ্যান্ট রোড / হাতিরপুল' },
      ],
    },
  ],
  Chattogram: [
    {
      id: 'm-ctg-panchlaish',
      name: 'Panchlaish / GEC / Nasirabad',
      bnName: 'পাঁচলাইশ / জিইসি / নাসিরাবাদ',
      isMetro: true,
      lat: 22.3591,
      lng: 91.8215,
      cityCorpName: 'Chattogram City Corporation',
      cityCorpBn: 'চট্টগ্রাম সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 8 · Nasirabad & GEC Circle', bnName: 'ওয়ার্ড ৮ · নাসিরাবাদ ও জিইসি' },
        { name: '2 No Gate / Muradpur', bnName: '২ নং গেট / মুরাদপুর' },
        { name: 'O.R. Nizam Road', bnName: 'ও.আর. নিজাম রোড' },
      ],
    },
    {
      id: 'm-ctg-doublemooring',
      name: 'Double Mooring / Agrabad',
      bnName: 'ডবলমুরিং / আগ্রাবাদ',
      isMetro: true,
      lat: 22.3237,
      lng: 91.8123,
      cityCorpName: 'Chattogram City Corporation',
      cityCorpBn: 'চট্টগ্রাম সিটি কর্পোরেশন',
      localities: [
        { name: 'Agrabad C/A & CDA Residential', bnName: 'আগ্রাবাদ ও সিডিএ আবাসিক' },
        { name: 'Halishahar (Block A-L)', bnName: 'হালিশহর (ব্লক এ-এল)' },
      ],
    },
    {
      id: 'm-ctg-kotwali',
      name: 'Kotwali / Chawkbazar Thana',
      bnName: 'কোতোয়ালী / চকবাজার থানা',
      isMetro: true,
      lat: 22.3569,
      lng: 91.8339,
      cityCorpName: 'Chattogram City Corporation',
      cityCorpBn: 'চট্টগ্রাম সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 16 · Chawkbazar', bnName: 'ওয়ার্ড ১৬ · চকবাজার' },
        { name: 'Jamal Khan / Mehedibag', bnName: 'জামাল খান / মেহেদীবাগ' },
      ],
    },
  ],
  Rajshahi: [
    {
      id: 'm-raj-motihar',
      name: 'Motihar / Binodpur Thana',
      bnName: 'মতিহার / বিনোদপুর থানা',
      isMetro: true,
      lat: 24.3685,
      lng: 88.6416,
      cityCorpName: 'Rajshahi City Corporation',
      cityCorpBn: 'রাজশাহী সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 30 · Binodpur', bnName: 'ওয়ার্ড ৩০ · বিনোদপুর' },
        { name: 'Kazla / Talaimari', bnName: 'কাজলা / তালাইমারী' },
      ],
    },
    {
      id: 'm-raj-boalia',
      name: 'Boalia / Shaheb Bazar Thana',
      bnName: 'বোয়ালিয়া / সাহেব বাজার থানা',
      isMetro: true,
      lat: 24.3745,
      lng: 88.6042,
      cityCorpName: 'Rajshahi City Corporation',
      cityCorpBn: 'রাজশাহী সিটি কর্পোরেশন',
      localities: [
        { name: 'Shaheb Bazar / Padma Residential', bnName: 'সাহেব বাজার / পদ্মা আবাসিক' },
        { name: 'Lakshmipur / Upashahar', bnName: 'লক্ষ্মীপুর / উপশহর' },
      ],
    },
  ],
  Sylhet: [
    {
      id: 'm-syl-jalalabad',
      name: 'Jalalabad / Akhalia Thana',
      bnName: 'জালালাবাদ / আখালিয়া থানা',
      isMetro: true,
      lat: 24.9182,
      lng: 91.832,
      cityCorpName: 'Sylhet City Corporation',
      cityCorpBn: 'সিলেট সিটি কর্পোরেশন',
      localities: [
        { name: 'Ward 9 · Akhalia / Modina Market', bnName: 'ওয়ার্ড ৯ · আখালিয়া / মদিনা মার্কেট' },
        { name: 'Subidbazar / Amberkhana', bnName: 'সুবিদবাজার / আম্বরখানা' },
      ],
    },
    {
      id: 'm-syl-shahporan',
      name: 'Shahporan / Upashahar Thana',
      bnName: 'শাহপরান / উপশহর থানা',
      isMetro: true,
      lat: 24.8902,
      lng: 91.8819,
      cityCorpName: 'Sylhet City Corporation',
      cityCorpBn: 'সিলেট সিটি কর্পোরেশন',
      localities: [
        { name: 'Shahjalal Upashahar (Blocks A-J)', bnName: 'শাহজালাল উপশহর' },
        { name: 'Zindabazar / Tilagarh', bnName: 'জিন্দাবাজার / টিলাগড়' },
      ],
    },
  ],
  Khulna: [
    {
      id: 'm-khl-sonadanga',
      name: 'Sonadanga / Khalishpur Thana',
      bnName: 'সোনাডাঙ্গা / খালিশপুর থানা',
      isMetro: true,
      lat: 22.8158,
      lng: 89.5467,
      cityCorpName: 'Khulna City Corporation',
      cityCorpBn: 'খুলনা সিটি কর্পোরেশন',
      localities: [
        { name: 'Sonadanga Residential Area', bnName: 'সোনাডাঙ্গা আবাসিক এলাকা' },
        { name: 'Gollamari / Nirala / Zero Point', bnName: 'গল্লামারী / নিরালা / জিরো পয়েন্ট' },
        { name: 'Fulbarigate / Daulatpur', bnName: 'ফুলবাড়িগেট / দৌলতপুর' },
      ],
    },
  ],
  Gazipur: [
    {
      id: 'm-gaz-tongi',
      name: 'Gazipur Metro / Tongi',
      bnName: 'গাজীপুর সদর / টঙ্গী',
      isMetro: true,
      lat: 23.9999,
      lng: 90.4203,
      cityCorpName: 'Gazipur City Corporation',
      cityCorpBn: 'গাজীপুর সিটি কর্পোরেশন',
      localities: [
        { name: 'Joydebpur / Chowrasta', bnName: 'জয়দেবপুর / চৌরাস্তা' },
        { name: 'Board Bazar / Tongi College Gate', bnName: 'বোর্ড বাজার / টঙ্গী' },
      ],
    },
  ],
  Mymensingh: [
    {
      id: 'm-mym-kotwali',
      name: 'Mymensingh Sadar Metro',
      bnName: 'ময়মনসিংহ সদর মহানগর',
      isMetro: true,
      lat: 24.7471,
      lng: 90.4203,
      cityCorpName: 'Mymensingh City Corporation',
      cityCorpBn: 'ময়মনসিংহ সিটি কর্পোরেশন',
      localities: [
        { name: 'Town Hall / Ganginar Par', bnName: 'টাউন হল / গাঙ্গিনার পাড়' },
        { name: 'Charpara / Kanchijhuli', bnName: 'চরপাড়া / কাঁচিঝুলি' },
        { name: 'Kewatkhali / Sutiakhali', bnName: 'কেওয়াটখালী / সুতিয়াখালী' },
      ],
    },
  ],
  Barishal: [
    {
      id: 'm-bar-kotwali',
      name: 'Barishal Kotwali Metro',
      bnName: 'বরিশাল কোতোয়ালী মহানগর',
      isMetro: true,
      lat: 22.701,
      lng: 90.3535,
      cityCorpName: 'Barishal City Corporation',
      cityCorpBn: 'বরিশাল সিটি কর্পোরেশন',
      localities: [
        { name: 'Band Road / Sadar Road', bnName: 'বান্দ রোড / সদর রোড' },
        { name: 'Rupatali / Nathullabad', bnName: 'রূপাতলী / নথুল্লাবাদ' },
      ],
    },
  ],
  Rangpur: [
    {
      id: 'm-rng-kotwali',
      name: 'Rangpur Metro Thana',
      bnName: 'রংপুর মেট্রো থানা',
      isMetro: true,
      lat: 25.7439,
      lng: 89.2752,
      cityCorpName: 'Rangpur City Corporation',
      cityCorpBn: 'রংপুর সিটি কর্পোরেশন',
      localities: [
        { name: 'Jahaj Company / Dhap', bnName: 'জাহাজ কোম্পানি / ধাপ' },
        { name: 'Park Mor / Modern Mor', bnName: 'পার্ক মোড় / মডার্ন মোড়' },
      ],
    },
  ],
};

// Known upazila lat/lng overrides for popular urban corridors outside city cores
const UPAZILA_COORDS: Record<string, [number, number]> = {
  Savar: [23.8583, 90.2667],
  Keraniganj: [23.6946, 90.3413],
  Dhamrai: [23.9167, 90.2167],
};

export function getDistrictsForDivision(divisionId?: string): GeoDistrict[] {
  if (!divisionId) return BD_DISTRICTS;
  return BD_DISTRICTS.filter((d) => d.divisionId === divisionId);
}

export function getUpazilasAndThanasForDistrict(districtId?: string): GeoUpazilaOrThana[] {
  if (!districtId) return [];
  const dist = BD_DISTRICTS.find((d) => d.id === districtId);
  const metro = dist ? (METRO_THANAS_BY_DISTRICT_NAME[dist.name] ?? []).map((m) => ({ ...m, districtId })) : [];
  const rural: GeoUpazilaOrThana[] = geo.upazilas
    .filter((u) => u[1] === districtId)
    .map(([id, dId, name, bnName]) => {
      const coords = UPAZILA_COORDS[name];
      return {
        id,
        districtId: dId,
        name,
        bnName,
        isMetro: false,
        lat: coords?.[0] ?? dist?.lat,
        lng: coords?.[1] ?? dist?.lng,
      };
    });
  return [...metro, ...rural];
}

export function getLocalAreasForSelection(
  upazila?: GeoUpazilaOrThana,
  kind?: JurisdictionKind,
): GeoUnionOrArea[] {
  if (!upazila) return [];

  if (upazila.isMetro) {
    if (kind === 'CityCorporation' || !kind) {
      return (upazila.localities ?? []).map((loc, idx) => ({
        id: `${upazila.id}-cc-${idx}`,
        upazilaId: upazila.id,
        name: loc.name,
        bnName: loc.bnName,
        kind: 'CityCorporation' as JurisdictionKind,
      }));
    }
    if (kind === 'OtherLocalArea') {
      return [
        {
          id: `${upazila.id}-other-cantonment`,
          upazilaId: upazila.id,
          name: `${upazila.name} Cantonment / Housing Estate`,
          bnName: `${upazila.bnName} ক্যান্টনমেন্ট / হাউজিং`,
          kind: 'OtherLocalArea',
        },
      ];
    }
    return [];
  }

  // Rural Upazila -> Unions from bdGeoData + Municipality Pourashava + Other Local Areas
  if (kind === 'Municipality') {
    return [
      {
        id: `${upazila.id}-muni`,
        upazilaId: upazila.id,
        name: `${upazila.name} Pourashava (Municipality)`,
        bnName: `${upazila.bnName} পৌরসভা`,
        kind: 'Municipality',
      },
    ];
  }

  if (kind === 'OtherLocalArea') {
    const extras: GeoUnionOrArea[] = [
      {
        id: `${upazila.id}-other-bazar`,
        upazilaId: upazila.id,
        name: `${upazila.name} Town / Main Bazar`,
        bnName: `${upazila.bnName} সদর / প্রধান বাজার`,
        kind: 'OtherLocalArea',
      },
    ];
    if (upazila.name === 'Savar') {
      extras.unshift(
        {
          id: `${upazila.id}-other-ashulia`,
          upazilaId: upazila.id,
          name: 'Ashulia / Dattapara / EPZ',
          bnName: 'আশুলিয়া / দত্তপাড়া / ইপিজেড',
          kind: 'OtherLocalArea',
        },
        {
          id: `${upazila.id}-other-hemayetpur`,
          upazilaId: upazila.id,
          name: 'Hemayetpur / Aminbazar',
          bnName: 'হেমায়েতপুর / আমিনবাজার',
          kind: 'OtherLocalArea',
        },
      );
    }
    return extras;
  }

  // Default: Union Parishads from official dataset
  const unions = geo.unions
    .filter((u) => u[1] === upazila.id)
    .map(([id, upazilaId, name, bnName]) => ({
      id,
      upazilaId,
      name: `${name} Union`,
      bnName: `${bnName} ইউনিয়ন`,
      kind: 'Union' as JurisdictionKind,
    }));

  return unions;
}

export function resolveHierarchyCenter(selection: BDLocationSelection): {
  lat: number;
  lng: number;
  zoom: number;
  cityQuery?: string;
  areaQuery?: string;
  /** Names to look up on the map, most precise first. Absent when the position above is already the place. */
  placeQueries?: string[];
  labelEn: string;
  labelBn: string;
} {
  const div = BD_DIVISIONS.find((d) => d.id === selection.divisionId);
  const dist = BD_DISTRICTS.find((d) => d.id === selection.districtId);
  const upas = getUpazilasAndThanasForDistrict(selection.districtId);
  const upa = upas.find((u) => u.id === selection.upazilaId);
  const areas = getLocalAreasForSelection(upa, selection.jurisdictionKind);
  const areaObj = areas.find((a) => a.id === selection.localAreaId);

  if (upa) {
    const cleanThana = upa.name
      .replace(/ Thana$/i, '')
      .replace(/ Metro$/i, '')
      .split(' / ')[0]
      .trim();
    const cleanWard = selection.wardOrLocality?.trim();
    const areaName = areaObj?.name
      ?.replace(/ Union$/i, '')
      .replace(/ Pourashava \(Municipality\)$/i, '')
      .split('·')
      .pop()
      ?.split('/')[0]
      .trim();

    return {
      lat: upa.lat ?? dist?.lat ?? 23.8103,
      lng: upa.lng ?? dist?.lng ?? 90.4125,
      zoom: areaObj || cleanWard ? 13.8 : 12.6,
      cityQuery: dist?.name,
      areaQuery: areaName || (upa.isMetro ? cleanThana : upa.name),
      placeQueries:
        cleanWard || areaName || upa.lat == null
          ? [
              ...(cleanWard ? [[cleanWard, cleanThana, dist?.name], [cleanWard, dist?.name]] : []),
              ...(areaName ? [[areaName, cleanThana, dist?.name], [areaName, dist?.name]] : []),
              [cleanThana, dist?.name],
            ].map((q) => q.filter(Boolean).join(', '))
          : undefined,
      labelEn: [dist?.name, upa.name, areaObj?.name, cleanWard].filter(Boolean).join(' › '),
      labelBn: [dist?.bnName, upa.bnName, areaObj?.bnName, cleanWard].filter(Boolean).join(' › '),
    };
  }

  if (dist) {
    return {
      lat: dist.lat,
      lng: dist.lng,
      zoom: 11.4,
      cityQuery: dist.name,
      labelEn: `${dist.name} District`,
      labelBn: `${dist.bnName} জেলা`,
    };
  }

  if (div) {
    return {
      lat: div.lat,
      lng: div.lng,
      zoom: 9.2,
      labelEn: `${div.name} Division`,
      labelBn: `${div.bnName} বিভাগ`,
    };
  }

  return {
    lat: 23.8103,
    lng: 90.4125,
    zoom: 10.6,
    labelEn: 'Bangladesh (All 8 Divisions)',
    labelBn: 'বাংলাদেশ (সব ৮ বিভাগ)',
  };
}
