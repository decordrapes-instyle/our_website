import { get, ref, database } from "../config/firebase";
import { fetchFreshWarranties } from "../pages/Warranty";
import type { WarrantyRecord } from "../types/warranty";

const DAY = 24 * 60 * 60 * 1000;
const EXPIRING_SOON_DAYS = 90;

const norm = (value?: string) => (value || "").toLowerCase().trim();

export const linkedStorageKey = (uid?: string) =>
  uid ? `portal_linked_warranties_${uid}` : "portal_linked_warranties_anon";

export const getWarrantyKey = (w: WarrantyRecord) =>
  w.id || w.warrantyNumber || w.orderNumber;

export function formatWarrantyDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const t = new Date(dateStr).getTime();
  if (Number.isNaN(t)) return dateStr;
  return new Date(t).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export type WarrantyTone = "active" | "soon" | "expired";

export interface WarrantyStatusSummary {
  tone: WarrantyTone;
  label: string;
  timeText: string;
  badgeClass: string;
  dotClass: string;
}

export function getWarrantyStatusSummary(w: WarrantyRecord): WarrantyStatusSummary {
  const status = w.warranty?.status;
  const endDate = w.warranty?.endDate;
  const explicitlyExpired = norm(status) === "expired";
  const end = endDate ? new Date(endDate).getTime() : NaN;

  if (Number.isNaN(end)) {
    return explicitlyExpired
      ? {
          tone: "expired",
          label: "Expired",
          timeText: "Ended",
          badgeClass:
            "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
          dotClass: "bg-rose-500",
        }
      : {
          tone: "active",
          label: "Active",
          timeText: "Valid",
          badgeClass:
            "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
          dotClass: "bg-emerald-500",
        };
  }

  const remainingMs = end - Date.now();
  if (explicitlyExpired || remainingMs <= 0) {
    return {
      tone: "expired",
      label: "Expired",
      timeText: `Ended ${formatWarrantyDate(endDate)}`,
      badgeClass:
        "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
      dotClass: "bg-rose-500",
    };
  }

  const days = Math.ceil(remainingMs / DAY);
  const months = Math.round(days / 30.4375);
  const years = Math.floor(months / 12);
  const extraMonths = months % 12;

  let timeText = `${days} day${days === 1 ? "" : "s"} left`;
  if (years > 0 && extraMonths > 0) timeText = `${years} yr ${extraMonths} mo left`;
  else if (years > 0) timeText = `${years} yr${years === 1 ? "" : "s"} left`;
  else if (months > 0) timeText = `${months} mo left`;

  const soon = remainingMs <= EXPIRING_SOON_DAYS * DAY;
  return soon
    ? {
        tone: "soon",
        label: "Expiring soon",
        timeText,
        badgeClass:
          "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
        dotClass: "bg-amber-500",
      }
    : {
        tone: "active",
        label: "Active",
        timeText,
        badgeClass:
          "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
        dotClass: "bg-emerald-500",
      };
}

export async function loadUserMatchedWarranties(user: {
  uid?: string;
  email?: string;
  phone?: string;
}): Promise<WarrantyRecord[]> {
  const freshList = await fetchFreshWarranties();
  let linkedKeys: string[] = [];

  try {
    const raw = window.localStorage.getItem(linkedStorageKey(user.uid));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) linkedKeys = parsed;
    }
  } catch {
    /* ignore */
  }

  if (user.uid) {
    try {
      const snap = await get(ref(database, `users/${user.uid}/linkedWarranties`));
      if (snap.exists()) {
        const data = snap.val();
        const dbKeys = Object.keys(data).map(
          (k) => data[k]?.warrantyNumber || data[k]?.orderNumber || k
        );
        linkedKeys = Array.from(new Set([...linkedKeys, ...dbKeys]));
      }
    } catch {
      /* ignore */
    }
  }

  const userEmail = norm(user.email);
  const userPhone = (user.phone || "").replace(/\D/g, "");
  const linkedSet = new Set(linkedKeys.map(norm).filter(Boolean));

  return freshList.filter((w) => {
    const custEmail = norm(w.customer?.email);
    if (userEmail && custEmail && userEmail === custEmail) return true;

    const custPhone = (w.customer?.mobile || "").replace(/\D/g, "");
    if (
      userPhone.length >= 10 &&
      custPhone.length >= 10 &&
      (userPhone.endsWith(custPhone.slice(-10)) ||
        custPhone.endsWith(userPhone.slice(-10)))
    ) {
      return true;
    }

    const ids = [
      w.warrantyNumber,
      w.orderNumber,
      w.id,
      w.quotationId,
      ...(w.products || []).map((p) => p.id),
    ];
    return ids.some((id) => {
      const k = norm(id);
      return Boolean(k && linkedSet.has(k));
    });
  });
}
