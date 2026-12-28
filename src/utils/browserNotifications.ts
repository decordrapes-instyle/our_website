const BROWSER_NOTIF_ENABLED_KEY = "portal-browser-notifications-enabled";
const ALERT_DEDUP_KEY = "portal-alert-dedup-v1";
export const PORTAL_NOTIF_STATE_EVENT = "portal-notif-state-change";
const DEFAULT_ICON = "/assets/image/android-chrome-192x192.png";
const DEFAULT_BADGE = "/assets/image/logo-minified.png";

const memoryAlertClaims = new Map<string, number>();

/**
 * Claims a short-lived deduplication slot (in-memory + cross-tab localStorage)
 * so duplicate StrictMode mounts, RTDB echoes, or multiple open tabs never
 * emit the same alert twice.
 */
export function claimAlertSlot(key: string, ttlMs = 15000): boolean {
  const now = Date.now();
  const prevMem = memoryAlertClaims.get(key);
  if (prevMem && prevMem > now) return false;

  try {
    const raw = window.localStorage.getItem(ALERT_DEDUP_KEY);
    const map: Record<string, number> = raw ? JSON.parse(raw) : {};
    // Prune expired keys
    for (const k of Object.keys(map)) {
      if (typeof map[k] !== "number" || map[k] <= now) {
        delete map[k];
      }
    }
    if (map[key] && map[key] > now) {
      memoryAlertClaims.set(key, map[key]);
      return false;
    }
    const expiresAt = now + ttlMs;
    map[key] = expiresAt;
    memoryAlertClaims.set(key, expiresAt);
    window.localStorage.setItem(ALERT_DEDUP_KEY, JSON.stringify(map));
  } catch {
    memoryAlertClaims.set(key, now + ttlMs);
  }
  return true;
}

function emitNotificationStateChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PORTAL_NOTIF_STATE_EVENT));
  }
}

export type BrowserNotificationPermission =
  | NotificationPermission
  | "unsupported";

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission(): BrowserNotificationPermission {
  if (!isBrowserNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function isDesktopAlertsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(BROWSER_NOTIF_ENABLED_KEY);
    // Default ON once user grants browser permission
    return raw !== "false";
  } catch {
    return true;
  }
}

export function setDesktopAlertsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(
      BROWSER_NOTIF_ENABLED_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    /* ignore storage errors */
  }
  emitNotificationStateChange();
}

let cachedSwReg: ServiceWorkerRegistration | null = null;
let swRegisterPromise: Promise<ServiceWorkerRegistration | null> | null = null;

async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  if (cachedSwReg?.active) return cachedSwReg;
  if (swRegisterPromise) return swRegisterPromise;
  swRegisterPromise = (async () => {
    try {
      const existing = await navigator.serviceWorker.getRegistration("/sw.js");
      if (existing) {
        cachedSwReg = existing;
        return existing;
      }
      const registered = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
      });
      cachedSwReg = registered;
      return registered;
    } catch {
      return null;
    } finally {
      swRegisterPromise = null;
    }
  })();
  return swRegisterPromise;
}

/**
 * Registers the notification service worker quietly if permission is already granted.
 */
export async function initBrowserNotifications(): Promise<void> {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission === "granted") {
    void getOrRegisterServiceWorker();
  }
}

/**
 * Prompts the browser for notification permission and enables portal alerts when granted.
 */
export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (!isBrowserNotificationSupported()) return "unsupported";
  try {
    const result = await Notification.requestPermission();
    if (result === "granted") {
      setDesktopAlertsEnabled(true);
      void getOrRegisterServiceWorker();
    } else {
      emitNotificationStateChange();
    }
    return result;
  } catch {
    return getNotificationPermission();
  }
}

export interface BrowserNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  routePath?: string;
  routeHash?: string;
  icon?: string;
  onClick?: () => void;
}

/**
 * Sends a real OS/browser notification immediately if supported, granted, and enabled.
 * Never blocks foreground alerts on slow Service Worker registration.
 */
export async function showBrowserNotification(
  payload: BrowserNotificationPayload
): Promise<boolean> {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== "granted") return false;
  if (!isDesktopAlertsEnabled()) return false;

  // Cross-tab + SW-vs-Window dedup so identical alerts never show twice
  const dedupKey = `browser:${payload.tag || `${payload.title}|${payload.body}`}`;
  if (!claimAlertSlot(dedupKey, 15000)) return false;

  const targetUrl = payload.routePath
    ? payload.routePath.startsWith("/profile")
      ? payload.routePath
      : `/profile/${payload.routePath.replace(/^\/+/, "")}`
    : payload.routeHash
    ? `/profile${payload.routeHash.startsWith("#") ? payload.routeHash : `#${payload.routeHash}`}`
    : "/profile";

  const options: NotificationOptions = {
    body: payload.body,
    icon: payload.icon || DEFAULT_ICON,
    badge: DEFAULT_BADGE,
    tag: payload.tag,
    data: { url: targetUrl },
  };

  // Prefer an already-active Service Worker (instant OS delivery + background click handling)
  if (cachedSwReg?.active && typeof cachedSwReg.showNotification === "function") {
    try {
      await cachedSwReg.showNotification(payload.title, options);
      return true;
    } catch {
      /* fall through to direct Notification API */
    }
  }

  // Warm the SW in the background without blocking this notification
  void getOrRegisterServiceWorker();

  try {
    const notification = new Notification(payload.title, options);
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        /* ignore */
      }
      notification.close();
      if (payload.onClick) {
        payload.onClick();
      } else if (payload.routePath) {
        window.history.pushState({}, "", targetUrl);
        window.dispatchEvent(new PopStateEvent("popstate"));
      } else if (payload.routeHash) {
        window.location.hash = payload.routeHash;
      }
    };
    return true;
  } catch {
    // Fallback for mobile browsers that require ServiceWorkerRegistration.showNotification
    try {
      const reg = await getOrRegisterServiceWorker();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(payload.title, options);
        return true;
      }
    } catch {
      /* ignore */
    }
    return false;
  }
}
