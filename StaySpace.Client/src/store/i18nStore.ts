import { create } from 'zustand';

export type Language = 'bn' | 'en';

interface I18nState {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const STORAGE_KEY = 'stayspace_lang';

const getInitialLang = (): Language => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Language;
    if (saved === 'bn' || saved === 'en') {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'bn'; // Bangla is primary by default
};

export const TRANSLATIONS: Record<Language, Record<string, string>> = {
  bn: {
    // Navbar & Common
    'nav.home': 'হোম',
    'nav.search': 'বাসা খুঁজুন',
    'nav.pricing': 'ফি ও প্যাকেজ',
    'nav.budget': 'খরচ হিসাব',
    'nav.myPortal': 'আমার পোর্টাল',
    'nav.signIn': 'লগইন',
    'nav.register': 'নিবন্ধন',
    'nav.signOut': 'লগআউট',
    'nav.role.owner': 'প্রোপার্টি মালিক',
    'nav.role.tenant': 'বর্তমান ভাড়াটিয়া',
    'nav.role.seeker': 'বাসা সন্ধানী',
    'theme.light': 'লাইট (সাদা)',
    'theme.dark': 'ডার্ক (কালো)',
    'theme.custom': 'কাস্টম টিল',

    // Hero & Home
    'hero.badge': 'সারা দেশে যাচাইকৃত ফ্যামিলি ফ্ল্যাট, বাসা, মেস ও হোস্টেল',
    'hero.title': 'বিশ্বস্ত ও দালালমুক্ত আবাসন ব্যবস্থা',
    'hero.subtitle': 'পরিবার, চাকরিজীবী, ব্যাচেলর ও শিক্ষার্থী সবার জন্য মানসম্মত ফ্ল্যাট, সাবলেট, রুম, মেস ও হোস্টেল। অনলাইন আবেদন, ডিজিটাল চুক্তি ও মাসিক ভাড়া সবই এক প্ল্যাটফর্মে।',
    'hero.searchPlaceholder': 'শহর, এলাকা বা প্রোপার্টির নাম লিখুন (যেমন: ধানমন্ডি, উত্তরা, মিরপুর, চট্টগ্রাম, সিলেট)...',
    'hero.searchBtn': 'বাসা খুঁজুন',
    'hero.quickAreas': 'জনপ্রিয় এলাকা:',
    'hero.stats.properties': 'নিবন্ধিত প্রোপার্টি',
    'hero.stats.tenants': 'সন্তুষ্ট ভাড়াটিয়া ও পরিবার',
    'hero.stats.coverage': 'সারা বাংলাদেশের বিভাগ',
    'hero.stats.rentCollected': 'ডিজিটাল ভাড়া লেনদেন',

    // Popular Hubs
    'hubs.title': 'বাংলাদেশের প্রধান আবাসিক ও বাণিজ্যিক এলাকা',
    'hubs.subtitle': 'সরাসরি মালিকের কাছ থেকে যাচাইকৃত ফ্যামিলি ফ্ল্যাট, সিঙ্গেল রুম, সাবলেট ও মেস তালিকা দেখুন',
    'hubs.viewPlaces': 'আবাসনগুলো দেখুন →',

    // Search Page
    'search.title': 'সারা বাংলাদেশে বাসা ও আবাসন খুঁজুন',
    'search.subtitle': 'সরাসরি মালিকের সাথে যোগাযোগ, লাইভ রুম-সিট প্রাপ্যতা ও জিরো ব্রোকারেজ',
    'search.filter': 'ফিল্টারসমূহ',
    'search.division': 'বিভাগ (Division)',
    'search.district': 'জেলা (District)',
    'search.propertyType': 'বাসার ধরণ',
    'search.rentalTarget': 'ভাড়ার পদ্ধতি',
    'search.gender': 'কাদের জন্য',
    'search.maxRent': 'সর্বোচ্চ মাসিক ভাড়া',
    'search.availableSeats': 'টি ইউনিট/সিট খালি',
    'search.perMonth': '/মাস',
    'search.seatsLeft': 'ইউনিট/সিট বাকি',
    'search.viewDetails': 'বিস্তারিত দেখুন',
    'search.noResults': 'কোনো প্রোপার্টি পাওয়া যায়নি। অন্য এলাকা বা ফিল্টার চেষ্টা করুন।',

    // Auth & Login
    'auth.welcomeBack': 'স্বাগতম StaySpace-এ',
    'auth.signInTitle': 'আপনার অ্যাকাউন্টে সাইন ইন করুন',
    'auth.registerTitle': 'নতুন অ্যাকাউন্ট তৈরি করুন',
    'auth.email': 'ইমেইল অ্যাড্রেস',
    'auth.password': 'পাসওয়ার্ড',
    'auth.signInBtn': 'সাইন ইন করুন',
    'auth.registerBtn': 'রেজিস্টার করুন',
    'auth.selectRole': 'আপনার ভূমিকা নির্বাচন করুন:',
    'auth.role.seekerDesc': 'ফ্ল্যাট, রুম, সাবলেট বা সিট খোঁজার জন্য',
    'auth.role.tenantDesc': 'বর্তমান বাসা, চুক্তি ও ভাড়া বিলের জন্য',
    'auth.role.ownerDesc': 'ফ্ল্যাট, বাসা বা হোস্টেল লিস্টিং ও পরিচালনার জন্য',

    // AI Assistant
    'ai.title': 'StaySpace সহায়ক অ্যাসিস্ট্যান্ট',
    'ai.badge': 'সিস্টেম সহায়তা',
    'ai.placeholder': 'StaySpace নিয়ে যেকোনো প্রশ্ন লিখুন...',
    'ai.send': 'পাঠান',
    'ai.quickPrompt1': 'বাসা বা রুম খুঁজব কীভাবে?',
    'ai.quickPrompt2': 'অনলাইনে ভাড়া পরিশোধ করব কীভাবে?',
    'ai.quickPrompt3': 'রক্ষণাবেক্ষণ সমস্যা বা কমপ্লেইন জানাব কীভাবে?',
    'ai.quickPrompt4': 'ডিজিটাল চুক্তিপত্র কোথায় পাব?',
    'ai.disclaimer': 'StaySpace এআই শুধুমাত্র এই প্ল্যাটফর্মের বুকিং, ভাড়া, চুক্তি ও আবাসন সংক্রান্ত তথ্যের উত্তর দেয়।',

    // Business Model / Pricing
    'pricing.title': 'StaySpace প্ল্যান ও রেভিনিউ মডেল',
    'pricing.subtitle': 'কোনো গোপন ব্রোকারেজ বা ৩%–৫% ভাড়া কর্তন নেই। ১টি প্রোপার্টি চিরকাল ফ্রি ব্যবহার করুন, আর একাধিক ইউনিটের জন্য ফিক্সড মাসিক প্ল্যান বেছে নিন।',
    'pricing.free': 'বেসিক লিস্টিং (চিরকাল ফ্রি)',
    'pricing.pro': 'গ্রোথ ল্যান্ডলর্ড (৳৭৯৯/মাস)',
    'pricing.enterprise': 'পোর্টফোলিও ও কমপ্লেক্স (৳২,৪৯৯/মাস)',
  },
  en: {
    // Navbar & Common
    'nav.home': 'Home',
    'nav.search': 'Find Space',
    'nav.pricing': 'Pricing',
    'nav.budget': 'Cost Calculator',
    'nav.myPortal': 'My Portal',
    'nav.signIn': 'Sign In',
    'nav.register': 'Register',
    'nav.signOut': 'Sign Out',
    'nav.role.owner': 'Property Owner',
    'nav.role.tenant': 'Active Tenant',
    'nav.role.seeker': 'Home Seeker',
    'theme.light': 'Light (White)',
    'theme.dark': 'Dark (OLED)',
    'theme.custom': 'Custom Teal',

    // Hero & Home
    'hero.badge': 'Verified family flats, single rooms, hostels & sublets in BD',
    'hero.title': 'Trusted, Broker-Free Living Across Bangladesh',
    'hero.subtitle': 'Find verified family apartments, bachelor rooms, shared seats, hostels, and sublets for families, professionals, and students alike. Apply directly and manage rent in one place.',
    'hero.searchPlaceholder': 'Search by city, area, or neighborhood (e.g. Dhanmondi, Uttara, Mirpur, Chattogram, Sylhet)...',
    'hero.searchBtn': 'Find Space',
    'hero.quickAreas': 'Popular Areas:',
    'hero.stats.properties': 'Listed Properties',
    'hero.stats.tenants': 'Residents & Families',
    'hero.stats.coverage': 'Divisions Covered',
    'hero.stats.rentCollected': 'Digital Rent Processed',

    // Popular Hubs
    'hubs.title': 'Featured Residential & City Hubs in Bangladesh',
    'hubs.subtitle': 'Browse verified family flats, single rooms, sublets, and hostels directly from property owners',
    'hubs.viewPlaces': 'View Accommodations →',

    // Search Page
    'search.title': 'Discover Homes & Spaces Across Bangladesh',
    'search.subtitle': 'Direct owner contact, live unit availability, and zero brokerage fees',
    'search.filter': 'Filters',
    'search.division': 'Division',
    'search.district': 'District',
    'search.propertyType': 'Property Type',
    'search.rentalTarget': 'Rental Target',
    'search.gender': 'Suitable For',
    'search.maxRent': 'Max Monthly Rent',
    'search.availableSeats': 'Units / Seats Open',
    'search.perMonth': '/month',
    'search.seatsLeft': 'left',
    'search.viewDetails': 'View Details',
    'search.noResults': 'No properties found matching your criteria. Try adjusting your filters.',

    // Auth & Login
    'auth.welcomeBack': 'Welcome to StaySpace',
    'auth.signInTitle': 'Sign In to Your Account',
    'auth.registerTitle': 'Create a New Account',
    'auth.email': 'Email Address',
    'auth.password': 'Password',
    'auth.signInBtn': 'Sign In',
    'auth.registerBtn': 'Register',
    'auth.selectRole': 'Select your primary role:',
    'auth.role.seekerDesc': 'Looking for flats, single rooms, sublets, or hostels',
    'auth.role.tenantDesc': 'Managing active residency, agreements & invoices',
    'auth.role.ownerDesc': 'Listing properties & managing residential tenants',

    // AI Assistant
    'ai.title': 'StaySpace Support Assistant',
    'ai.badge': 'Platform Guide',
    'ai.placeholder': 'Ask any question about StaySpace...',
    'ai.send': 'Send',
    'ai.quickPrompt1': 'How do I search for a flat or room?',
    'ai.quickPrompt2': 'How do I pay rent online?',
    'ai.quickPrompt3': 'How to submit a maintenance complaint?',
    'ai.quickPrompt4': 'Where can I find my rental agreement?',
    'ai.disclaimer': 'StaySpace AI strictly answers platform-related questions (bookings, rent, agreements, complaints).',

    // Business Model / Pricing
    'pricing.title': 'StaySpace Plans & Fair Revenue Model',
    'pricing.subtitle': 'Zero hidden brokerage and 0% commission on direct cash/bank rent. Keep 1 property free forever, or automate multi-unit portfolios.',
    'pricing.free': 'Basic Listing (Free Forever)',
    'pricing.pro': 'Growth Landlord (৳799/mo)',
    'pricing.enterprise': 'Portfolio & Complex (৳2,499/mo)',
  },
};

export const useI18nStore = create<I18nState>((set, get) => {
  const initial = getInitialLang();

  return {
    lang: initial,
    setLang: (lang: Language) => {
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        // Ignore storage errors
      }
      set({ lang });
    },
    toggleLang: () => {
      const next = get().lang === 'bn' ? 'en' : 'bn';
      get().setLang(next);
    },
    t: (key: string, fallback?: string) => {
      const { lang } = get();
      return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en?.[key] ?? fallback ?? key;
    },
  };
});
