import type { CommutePlace } from '../types/community.types';

export interface Campus extends CommutePlace {
  slug: string;
  short: string;
  bnName: string;
}

export const CAMPUSES: Campus[] = [
  { slug: 'diu', short: 'DIU', name: 'Daffodil International University', bnName: 'ড্যাফোডিল ইন্টারন্যাশনাল ইউনিভার্সিটি', latitude: 23.8791, longitude: 90.3215 },
  { slug: 'du', short: 'DU', name: 'University of Dhaka', bnName: 'ঢাকা বিশ্ববিদ্যালয়', latitude: 23.7312, longitude: 90.3915 },
  { slug: 'buet', short: 'BUET', name: 'BUET', bnName: 'বুয়েট', latitude: 23.7253, longitude: 90.3912 },
  { slug: 'nsu', short: 'NSU', name: 'North South University', bnName: 'নর্থ সাউথ ইউনিভার্সিটি', latitude: 23.8154, longitude: 90.4261 },
  { slug: 'ju', short: 'JU', name: 'Jahangirnagar University', bnName: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়', latitude: 23.8825, longitude: 90.267 },
];
