// Meta Pixel helpers (client side).
//
// The pixel only loads on the live domain, so test and preview copies (localhost, Netlify) never send
// events into the ad account. Every event goes through track(), which does nothing when the pixel
// isn't loaded and can drop repeats of the same event (e.g. a second sign-up with the same email).

export const PIXEL_LIVE_HOSTS = ["ikhlasedu.com", "www.ikhlasedu.com"];

type Fbq = (...args: unknown[]) => void;

export function isPixelHost(hostname = typeof window === "undefined" ? "" : window.location.hostname) {
  return PIXEL_LIVE_HOSTS.includes(hostname);
}

/** Short, stable, non-reversible id (so no email or name goes to Meta). */
function hashId(value: string) {
  let h = 5381;
  for (let i = 0; i < value.length; i++) h = ((h << 5) + h + value.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Sends a pixel event if the pixel is loaded. With `onceKey`, the event fires at most once per browser for that
 * key and carries an eventID (`eventId`, or one derived from the key), so Meta also de-duplicates it if it arrives twice.
 */
export function track(event: string, params?: Record<string, unknown>, onceKey?: string, eventId?: string) {
  if (typeof window === "undefined") return;
  const fbq = (window as unknown as { fbq?: Fbq }).fbq;
  if (!fbq) return;
  if (!onceKey) {
    fbq("track", event, params ?? {});
    return;
  }
  const id = eventId ?? `${event}-${hashId(onceKey.trim().toLowerCase())}`;
  const storageKey = `ikhlas_px_${id}`;
  try {
    if (localStorage.getItem(storageKey)) return;
    localStorage.setItem(storageKey, String(Date.now()));
  } catch {
    /* storage blocked: still fire, Meta de-duplicates on eventID */
  }
  fbq("track", event, params ?? {}, { eventID: id });
}
