const SYNC_EVENT = 'citimaids:bookings-updated';
const STORAGE_KEY = 'citimaids_bookings_updated_at';

/**
 * Notify any mounted report views (same tab or cross-tab) that booking data changed.
 */
export function notifyBookingsUpdated() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(SYNC_EVENT));
  try {
    localStorage.setItem(STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota/privacy-mode errors
  }
}

/**
 * Subscribe to booking create/update/delete notifications across components and tabs.
 */
export function subscribeBookingsUpdated(handler) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e) => {
    if (e.key === STORAGE_KEY) handler();
  };
  window.addEventListener(SYNC_EVENT, handler);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SYNC_EVENT, handler);
    window.removeEventListener('storage', onStorage);
  };
}

