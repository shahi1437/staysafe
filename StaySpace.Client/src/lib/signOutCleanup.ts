export const OFFLINE_LISTINGS_KEY = 'stayspace-offline-listings';
export const OFFLINE_PHOTO_CACHE = 'stayspace-saved-photos';

/** Removes what this device keeps for a person, so the next person using it sees and receives nothing of theirs. */
export function cleanUpAfterSignOut() {
  localStorage.removeItem(OFFLINE_LISTINGS_KEY);
  if ('caches' in window) void caches.delete(OFFLINE_PHOTO_CACHE).catch(() => {});
  if ('serviceWorker' in navigator) {
    // The server drops the address by itself once the browser reports it as gone.
    void navigator.serviceWorker
      .getRegistration()
      .then((registration) => registration?.pushManager?.getSubscription())
      .then((subscription) => subscription?.unsubscribe())
      .catch(() => {});
  }
}
