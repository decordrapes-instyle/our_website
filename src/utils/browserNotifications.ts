const BROWSER_NOTIF_ENABLED_KEY = "portal-browser-notifications-enabled";
const DEFAULT_ICON = "/assets/image/android-chrome-192x192.png";
const DEFAULT_BADGE = "/assets/image/logo-minified.png";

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
}

async function getOrRegisterServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration("/sw.js");
    if (existing) return existing;
    const registered = await navigator.serviceWorker.register("/sw.js", {
      scope: "/",
    });
    return registered;
  } catch {
    return null;
  }
}

/**
 * Registers the notification service worker quietly if permission is already granted.
 */
export async function initBrowserNotifications(): Promise<void> {
  if (!isBrowserNotificationSupported()) return;
  if (Notification.permission === "granted") {
    await getOrRegisterServiceWorker();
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
      await getOrRegisterServiceWorker();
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
 * Sends a real OS/browser notification if supported, granted, and enabled in Profile.
 */
export async function showBrowserNotification(
  payload: BrowserNotificationPayload
): Promise<boolean> {
  if (!isBrowserNotificationSupported()) return false;
  if (Notification.permission !== "granted") return false;
  if (!isDesktopAlertsEnabled()) return false;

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

  try {
    const reg = await getOrRegisterServiceWorker();
    if (reg && typeof reg.showNotification === "function") {
      await reg.showNotification(payload.title, options);
      return true;
    }
  } catch {
    /* fallback to direct Notification API */
  }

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
    return false;
  }
}
