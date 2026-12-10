export interface OfflineSavedListing {
  id: string;
  title: string;
  area: string;
  city: string;
  propertyType: string;
  genderTarget: string;
  baseRent: number;
  coverImageUrl?: string;
  savedAtUtc: string;
  expiresAtUtc: string;
}

const DB_NAME = 'stayspace-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'savedListings';
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open offline database.'));
  });
}

/**
 * Low-data image URL helper: requests smaller width & quality when saving or rendering on metered networks.
 */
export function getLowDataImageUrl(url?: string, lowData = true): string | undefined {
  if (!url) return undefined;
  if (!lowData) return url;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.hostname.includes('unsplash.com')) {
      parsed.searchParams.set('w', '480');
      parsed.searchParams.set('q', '55');
      return parsed.toString();
    }
    return url;
  } catch {
    return url;
  }
}

export async function saveListingOffline(
  listing: Omit<OfflineSavedListing, 'savedAtUtc' | 'expiresAtUtc'>,
): Promise<OfflineSavedListing> {
  const db = await openDb();
  const now = new Date();
  const record: OfflineSavedListing = {
    id: listing.id,
    title: listing.title,
    area: listing.area,
    city: listing.city,
    propertyType: listing.propertyType,
    genderTarget: listing.genderTarget,
    baseRent: listing.baseRent,
    coverImageUrl: getLowDataImageUrl(listing.coverImageUrl, true),
    savedAtUtc: now.toISOString(),
    expiresAtUtc: new Date(now.getTime() + TTL_MS).toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve(record);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to save listing offline.'));
    };
  });
}

export async function removeOfflineListing(id: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to remove offline listing.'));
    };
  });
}

export async function listOfflineListings(): Promise<OfflineSavedListing[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const now = Date.now();
      const rows = (req.result as OfflineSavedListing[]) ?? [];
      const active: OfflineSavedListing[] = [];
      for (const row of rows) {
        if (Date.parse(row.expiresAtUtc) <= now) {
          store.delete(row.id);
        } else {
          active.push(row);
        }
      }
      active.sort((a, b) => b.savedAtUtc.localeCompare(a.savedAtUtc));
      db.close();
      resolve(active);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Failed to read offline listings.'));
    };
  });
}

export async function clearOfflineListings(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Failed to clear offline listings.'));
    };
  });
}
