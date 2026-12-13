import type { Property, PropertySearchResult } from '../types/property.types';
import { smallPhotoUrl } from '../components/ui/ListingPhoto';
import apiClient from './apiClient';
import { OFFLINE_LISTINGS_KEY as KEY, OFFLINE_PHOTO_CACHE as PHOTO_CACHE } from './signOutCleanup';

const MAX_DETAILS = 20;

interface OfflineCopy {
  userId: string;
  savedAt: string;
  listings: PropertySearchResult[];
  details: Record<string, Property>;
}

export function readOfflineCopy(userId?: string): OfflineCopy | null {
  try {
    const copy = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OfflineCopy | null;
    return copy && (!userId || copy.userId === userId) ? copy : null;
  } catch {
    return null;
  }
}

export const readOfflineListing = (id: string): Property | undefined => readOfflineCopy()?.details[id];

/** Keeps saved listings, with their details and small photos, readable without internet. */
export async function saveOfflineCopy(userId: string, listings: PropertySearchResult[]) {
  const wanted = listings.slice(0, MAX_DETAILS);
  const results = await Promise.allSettled(wanted.map((l) => apiClient.get(`/client/properties/${l.id}`)));
  const details: Record<string, Property> = {};
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') details[wanted[i].id] = result.value.data?.data ?? result.value.data;
  });
  // The person may have signed out while the details were loading.
  if (!localStorage.getItem('access_token')) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ userId, savedAt: new Date().toISOString(), listings, details }));
  } catch {
    return; // Storage is full or blocked; saved listings simply stay online-only.
  }

  if (!('caches' in window)) return;
  const cache = await caches.open(PHOTO_CACHE);
  const photos = wanted
    .map((l) => smallPhotoUrl(l.coverImageUrl, 320))
    .filter((url): url is string => Boolean(url) && new URL(url!, location.href).origin === location.origin);
  await Promise.allSettled(photos.map(async (url) => (await cache.match(url)) ?? cache.add(url)));
}
