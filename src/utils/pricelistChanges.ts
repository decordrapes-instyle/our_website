import type { Category } from "../components/profile/portalShared";

export const PRICELIST_SNAPSHOT_KEY = "portal-pricelist-snapshot-v1";
export const PRICELIST_EVENTS_KEY = "portal-pricelist-change-events-v1";
const MAX_STORED_EVENTS = 15;

const NON_PRICE_KEYS = new Set([
  "product name",
  "media",
  "serial",
  "gst",
  "id",
  "imageurl",
  "image",
]);

const CURRENCY_FIELD_KEYS = new Set([
  "greenweb",
  "with pelmet",
  "without pelmet",
  "regular print",
  "uv print",
  "roller",
  "catalogue",
  "demo",
]);

export type PriceSnapshot = Record<string, Record<string, Record<string, string>>>;

export interface PricelistChangeEvent {
  id: string;
  category?: string;
  title: string;
  detail: string;
  time: number;
}

const isNumericPriceLike = (raw: unknown): boolean => {
  if (raw === undefined || raw === null) return false;
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0;
  const cleaned = String(raw).trim().replace(/[₹,\s]/g, "");
  return /^\d+(\.\d+)?$/.test(cleaned) && Number(cleaned) > 0;
};

const isPriceFieldKey = (key: string, value: unknown): boolean => {
  const lower = key.toLowerCase().trim();
  if (!lower || NON_PRICE_KEYS.has(lower)) return false;
  return (
    lower.includes("price") ||
    lower.includes("rate") ||
    lower === "cost" ||
    CURRENCY_FIELD_KEYS.has(lower) ||
    isNumericPriceLike(value)
  );
};

const formatFieldLabel = (key: string): string => {
  const lower = key.toLowerCase().trim();
  if (lower === "simple price") return "Price";
  if (lower === "preimum price" || lower === "premium price") return "Premium";
  if (lower === "with pelmet") return "With Pelmet";
  if (lower === "regular print") return "Regular Print";
  if (lower === "uv print") return "UV Print";
  return key.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const normalizePriceValue = (raw: unknown): string | null => {
  if (raw === undefined || raw === null) return null;
  const text = String(raw).trim();
  if (!text) return null;
  const cleaned = text.replace(/[₹,\s]/g, "");
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num === 0) return null;
    // Strip trailing floating noise so "180.00" and 180 normalize identically
    return String(Math.round(num * 100) / 100);
  }
  return text;
};

const formatPriceForDisplay = (normalized: string | null): string => {
  if (!normalized) return "—";
  if (/^-?\d+(\.\d+)?$/.test(normalized)) {
    const num = Number(normalized);
    return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  }
  return normalized;
};

export function buildPriceSnapshot(
  priceList: Record<string, Category>
): PriceSnapshot {
  const snapshot: PriceSnapshot = {};
  for (const [categoryName, category] of Object.entries(priceList || {})) {
    if (!category || typeof category !== "object") continue;
    const products = category.products || {};
    const catMap: Record<string, Record<string, string>> = {};
    for (const [productKey, product] of Object.entries(products)) {
      if (!product || typeof product !== "object") continue;
      const productLabel = String(
        product["product name"] || product.media || productKey
      ).trim();
      if (!productLabel) continue;
      const fieldMap: Record<string, string> = {};
      for (const [fieldKey, fieldValue] of Object.entries(product)) {
        if (!isPriceFieldKey(fieldKey, fieldValue)) continue;
        const norm = normalizePriceValue(fieldValue);
        if (norm !== null) {
          fieldMap[fieldKey] = norm;
        }
      }
      if (Object.keys(fieldMap).length > 0) {
        catMap[productLabel] = fieldMap;
      }
    }
    if (Object.keys(catMap).length > 0) {
      snapshot[categoryName] = catMap;
    }
  }
  return snapshot;
}

export function loadStoredPriceSnapshot(): PriceSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PRICELIST_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as PriceSnapshot)
      : null;
  } catch {
    return null;
  }
}

export function savePriceSnapshot(snapshot: PriceSnapshot): void {
  try {
    window.localStorage.setItem(
      PRICELIST_SNAPSHOT_KEY,
      JSON.stringify(snapshot)
    );
  } catch {
    /* ignore quota errors */
  }
}

export function loadStoredPricelistEvents(): PricelistChangeEvent[] {
  try {
    const raw = window.localStorage.getItem(PRICELIST_EVENTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PricelistChangeEvent =>
          Boolean(item) &&
          typeof item.id === "string" &&
          typeof item.title === "string" &&
          typeof item.detail === "string" &&
          typeof item.time === "number"
      )
      .slice(0, MAX_STORED_EVENTS);
  } catch {
    return [];
  }
}

export function savePricelistEvents(events: PricelistChangeEvent[]): void {
  try {
    window.localStorage.setItem(
      PRICELIST_EVENTS_KEY,
      JSON.stringify(events.slice(0, MAX_STORED_EVENTS))
    );
  } catch {
    /* ignore quota errors */
  }
}

interface SinglePriceChange {
  product: string;
  field: string;
  prev: string | null;
  next: string | null;
}

/**
 * Compares previous & next price snapshots and produces batched, readable
 * change events (grouped by category so bulk updates never spam alerts).
 */
export function diffPriceSnapshots(
  prev: PriceSnapshot,
  next: PriceSnapshot,
  now = Date.now()
): PricelistChangeEvent[] {
  const categoryDiffs: Array<{
    category: string;
    changes: SinglePriceChange[];
  }> = [];

  for (const [category, nextProducts] of Object.entries(next)) {
    const prevProducts = prev[category];
    if (!prevProducts) {
      // Whole new category added with prices
      const count = Object.keys(nextProducts).length;
      if (count > 0) {
        categoryDiffs.push({
          category,
          changes: [
            {
              product: `${count} new item${count === 1 ? "" : "s"}`,
              field: "",
              prev: null,
              next: "added",
            },
          ],
        });
      }
      continue;
    }

    const changes: SinglePriceChange[] = [];
    for (const [product, nextFields] of Object.entries(nextProducts)) {
      const prevFields = prevProducts[product] || {};
      const fieldKeys = new Set([
        ...Object.keys(prevFields),
        ...Object.keys(nextFields),
      ]);
      for (const field of fieldKeys) {
        const prevVal = prevFields[field] ?? null;
        const nextVal = nextFields[field] ?? null;
        if (prevVal === nextVal) continue;
        changes.push({
          product,
          field,
          prev: prevVal,
          next: nextVal,
        });
      }
    }

    if (changes.length > 0) {
      categoryDiffs.push({ category, changes });
    }
  }

  if (categoryDiffs.length === 0) return [];

  // Guard against giant multi-category bulk imports spamming separate alerts
  if (categoryDiffs.length > 3) {
    const totalUpdates = categoryDiffs.reduce(
      (sum, entry) => sum + entry.changes.length,
      0
    );
    const names = categoryDiffs.map((entry) => entry.category);
    const preview = names.slice(0, 2).join(", ");
    const remaining = names.length - 2;
    const signature = [...names]
      .sort()
      .map((n) => `${n}:${categoryDiffs.find((d) => d.category === n)?.changes.length || 0}`)
      .join("|")
      .replace(/[^a-zA-Z0-9_:|,-]/g, "_")
      .slice(0, 64);
    return [
      {
        id: `pricelist-bulk-${signature}-${totalUpdates}`,
        title: `Price list updated · ${categoryDiffs.length} categories`,
        detail: `${totalUpdates} price update${
          totalUpdates === 1 ? "" : "s"
        } across ${preview}${remaining > 0 ? ` and ${remaining} more` : ""}.`,
        time: now,
      },
    ];
  }

  return categoryDiffs.map(({ category, changes }) => {
    const first = changes[0];
    const safeCat = category.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 32);
    const changeSig = changes
      .map((c) => `${c.product}:${c.field}:${c.prev || "x"}>${c.next || "x"}`)
      .sort()
      .join("|")
      .replace(/[^a-zA-Z0-9_:>.,-]/g, "_")
      .slice(0, 72);

    if (changes.length === 1 && !first.field && first.next === "added") {
      return {
        id: `pricelist-${safeCat}-new-${changeSig}`,
        category,
        title: `Price list updated · ${category}`,
        detail: `${first.product} added to ${category}.`,
        time: now,
      };
    }

    const fieldLabel = formatFieldLabel(first.field);
    const changeSnippet =
      first.prev && first.next
        ? `${first.product} (${fieldLabel}): ${formatPriceForDisplay(
            first.prev
          )} → ${formatPriceForDisplay(first.next)}`
        : first.next
        ? `${first.product} (${fieldLabel}): ${formatPriceForDisplay(
            first.next
          )}`
        : `${first.product} (${fieldLabel}) updated`;

    if (changes.length === 1) {
      return {
        id: `pricelist-${safeCat}-${changeSig}`,
        category,
        title: `Price updated · ${category}`,
        detail: changeSnippet,
        time: now,
      };
    }

    return {
      id: `pricelist-${safeCat}-${changes.length}-${changeSig}`,
      category,
      title: `Prices updated · ${category}`,
      detail: `${changes.length} updates including ${changeSnippet}`,
      time: now,
    };
  });
}
