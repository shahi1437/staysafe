import { getData } from './apiHelpers';
import type { CommutePlace } from '../types/community.types';

export interface GpsFix {
  lat: number;
  lng: number;
  /** How far off the device says it may be, in metres. */
  accuracy: number;
}

/** Above this the position comes from the network, not from GPS: typical for a computer. */
export const ROUGH_FIX_METRES = 1000;

const read = (options: PositionOptions) =>
  new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));

/** The real position or an error. It never stands in a default city for the visitor's own place. */
export async function locateMe(): Promise<GpsFix> {
  if (!navigator.geolocation) throw new Error('unsupported');
  let pos: GeolocationPosition;
  try {
    pos = await read({ enableHighAccuracy: true, timeout: 12_000, maximumAge: 0 });
  } catch (error) {
    if ((error as GeolocationPositionError).code === 1) throw new Error('denied', { cause: error });
    // Indoors the satellites may not answer; the network position is still better than nothing.
    pos = await read({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 }).catch(() => {
      throw new Error('unavailable');
    });
  }
  return {
    lat: Number(pos.coords.latitude.toFixed(5)),
    lng: Number(pos.coords.longitude.toFixed(5)),
    accuracy: Math.round(pos.coords.accuracy),
  };
}

export function locateErrorText(error: unknown, isBn: boolean): string {
  if (error instanceof Error && error.message === 'denied')
    return isBn
      ? 'লোকেশনের অনুমতি বন্ধ আছে। ঠিকানার পাশের তালা চিহ্নে চেপে Location চালু করুন, তারপর আবার চাপুন।'
      : 'Location is blocked. Tap the lock beside the address, allow Location, then try again.';
  return isBn
    ? 'আপনার জায়গা পাওয়া যায়নি। ফোনের লোকেশন চালু করুন, অথবা ওপরে এলাকার নাম লিখুন।'
    : 'Your position was not found. Turn on location, or type the name of your area above.';
}

/** Tries the most precise wording first and returns the first place that is on the map. */
export async function findFirstPlace(queries: string[]): Promise<CommutePlace | null> {
  for (const q of new Set(queries.map((x) => x.trim()).filter((x) => x.length > 1))) {
    const found = await getData<CommutePlace[]>('/client/commute/places', { q }).catch(() => null);
    if (found?.[0]) return found[0];
  }
  return null;
}

export const placeAt = (lat: number, lng: number) =>
  getData<CommutePlace | null>('/client/commute/places/at', { lat, lng }).catch(() => null);

export const placeCredit = (places: CommutePlace[]) => (places[0]?.source === 'barikoi' ? '© Barikoi' : '© OpenStreetMap contributors');

export function kmBetween(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const x = (bLng - aLng) * 111.32 * Math.cos((((aLat + bLat) / 2) * Math.PI) / 180);
  return Math.hypot(x, (bLat - aLat) * 110.574);
}
