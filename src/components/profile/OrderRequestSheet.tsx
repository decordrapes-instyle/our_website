import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Copy,
  Layers,
  Minus,
  Plus,
  Ruler,
  Send,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  database as db,
  get as fbGet,
  ref as fbRef,
} from "../../config/firebase";
import {
  LENGTH_UNITS,
  type Direction,
  type InventoryMap,
  type InventoryProduct,
  type LengthUnit,
  type OrderRequestItem,
  type PelmetOption,
} from "../../types/proposal";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";

const INVENTORY_CACHE_KEY = "portal-inventory-cache-v2";

export const PELMET_OPTIONS: { key: PelmetOption; label: string }[] = [
  { key: "not-required", label: "Not required" },
  { key: "with-pelmet", label: "With pelmet" },
  { key: "without-pelmet", label: "Without pelmet" },
  { key: "motorized", label: "Motorized" },
];

export const DIRECTION_OPTIONS: { key: Direction; label: string }[] = [
  { key: "left", label: "Left" },
  { key: "right", label: "Right" },
];

function toFeet(value: number, unit: LengthUnit): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  switch (unit) {
    case "inch":
      return value / 12;
    case "cm":
      return value / 30.48;
    case "meter":
      return value * 3.28084;
    case "feet":
    default:
      return value;
  }
}

function calcSqft(
  widthStr: string,
  widthUnit: LengthUnit,
  heightStr: string,
  heightUnit: LengthUnit
): number {
  const w = Number(widthStr);
  const h = Number(heightStr);
  if (!w || !h || w <= 0 || h <= 0) return 0;
  return toFeet(w, widthUnit) * toFeet(h, heightUnit);
}

const parseInventory = (raw: unknown): InventoryMap => {
  if (!raw || typeof raw !== "object") return {};
  const map: InventoryMap = {};

  Object.entries(raw as Record<string, Record<string, unknown>>).forEach(
    ([code, value]) => {
      if (!value || typeof value !== "object") return;

      if (
        typeof value.productId === "string" ||
        typeof value.productName === "string"
      ) {
        const name =
          (typeof value.productName === "string" && value.productName.trim()) ||
          (typeof value.name === "string" && value.name.trim()) ||
          code;
        map[code] = [
          {
            productId:
              typeof value.productId === "string" ? value.productId : code,
            productName: name,
          },
        ];
        return;
      }

      const list: InventoryProduct[] = [];
      Object.entries(value).forEach(([pid, childRaw]) => {
        if (!childRaw || typeof childRaw !== "object") return;
        const child = childRaw as Record<string, unknown>;
        const childId =
          typeof child.productId === "string" ? child.productId : pid;
        const childName =
          (typeof child.productName === "string" && child.productName.trim()) ||
          (typeof child.name === "string" && child.name.trim()) ||
          "";
        if (!childName && !childId) return;
        list.push({ productId: childId, productName: childName || childId });
      });
      if (list.length) map[code] = list;
    }
  );

  return map;
};

const readInventoryCache = (): InventoryMap => {
  try {
    const raw = window.localStorage.getItem(INVENTORY_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as InventoryMap) : {};
  } catch {
    return {};
  }
};

const writeInventoryCache = (data: InventoryMap) => {
  try {
    window.localStorage.setItem(INVENTORY_CACHE_KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
};

const FabricCodePicker = ({
  code,
  productId,
  productName,
  inventory,
  loading,
  onChange,
  onClear,
}: {
  code: string;
  productId: string;
  productName: string;
  inventory: InventoryMap;
  loading: boolean;
  onChange: (code: string, product: InventoryProduct) => void;
  onClear: () => void;
}) => {
  const [query, setQuery] = useState(code);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(code);
  }, [code]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
    };
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: { code: string; product: InventoryProduct }[] = [];
    for (const [c, products] of Object.entries(inventory)) {
      for (const p of products) {
        if (
          !q ||
          c.toLowerCase().includes(q) ||
          p.productName.toLowerCase().includes(q)
        ) {
          out.push({ code: c, product: p });
          if (out.length >= 12) return out;
        }
      }
    }
    return out;
  }, [query, inventory]);

  if (code && productId) {
    return (
      <div className="flex items-center gap-2.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-neutral-700 dark:bg-neutral-800/70">
        <Layers className="h-4 w-4 shrink-0 text-slate-600 dark:text-neutral-300" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
            {code}
          </p>
          <p className="truncate text-[11px] text-slate-500 dark:text-neutral-400">
            {productName}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          aria-label="Change fabric"
          className="shrink-0 rounded px-2 py-1 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Layers className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder={
            loading ? "Loading fabrics…" : "Search fabric code or name…"
          }
          className="h-9 pl-9 text-xs"
        />
      </div>

      {open && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl dark:border-neutral-700 dark:bg-neutral-900">
          {results.map((r) => (
            <button
              key={`${r.code}-${r.product.productId}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(r.code, r.product);
                setQuery(r.code);
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 border-b border-slate-100 px-3 py-2 text-left last:border-0 hover:bg-slate-50 dark:border-neutral-800 dark:hover:bg-neutral-800"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
                {r.code.slice(0, 2).toUpperCase()}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">
                  {r.code}
                </span>
                <span className="block truncate text-[11px] text-slate-500 dark:text-neutral-400">
                  {r.product.productName}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const PillSelector = <T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { key: T; label: string }[];
  onChange: (value: T) => void;
}) => (
  <div className="space-y-1.5">
    <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
      {label}
    </p>
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const on = value === opt.key;
        return (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(opt.key)}
            aria-pressed={on}
            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              on
                ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:border-neutral-700"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

const DimensionInput = ({
  label,
  value,
  unit,
  onValueChange,
  onUnitChange,
}: {
  label: string;
  value: string;
  unit: LengthUnit;
  onValueChange: (value: string) => void;
  onUnitChange: (unit: LengthUnit) => void;
}) => (
  <label className="block space-y-1">
    <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
      {label}
    </span>
    <div className="flex h-9 overflow-hidden rounded-lg border border-slate-200 bg-white focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/5 dark:border-neutral-700 dark:bg-neutral-950 dark:focus-within:border-neutral-500 dark:focus-within:ring-white/10">
      <input
        type="number"
        min="0"
        step="any"
        value={value}
        placeholder="0"
        onChange={(event) => onValueChange(event.target.value)}
        className="w-full min-w-0 bg-transparent px-3 text-sm tabular-nums text-slate-900 outline-none placeholder:text-slate-300 dark:text-white dark:placeholder:text-neutral-600"
      />
      <select
        value={unit}
        onChange={(event) => onUnitChange(event.target.value as LengthUnit)}
        className="shrink-0 border-l border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-600 outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
      >
        {LENGTH_UNITS.map((option) => (
          <option key={option} value={option}>
            {option === "feet" ? "ft" : option === "meter" ? "m" : option}
          </option>
        ))}
      </select>
    </div>
  </label>
);

type OrderItemForm = {
  key: string;
  label: string;
  qty: number;
  height: string;
  heightUnit: LengthUnit;
  width: string;
  widthUnit: LengthUnit;
  fabricCode: string;
  fabricProductId: string;
  fabricProductName: string;
  pelmet: PelmetOption;
  direction: Direction;
};

const makeKey = () => Math.random().toString(36).slice(2);

const newOrderItem = (): OrderItemForm => ({
  key: makeKey(),
  label: "",
  qty: 1,
  height: "",
  heightUnit: "inch",
  width: "",
  widthUnit: "inch",
  fabricCode: "",
  fabricProductId: "",
  fabricProductName: "",
  pelmet: "not-required",
  direction: "left",
});

export const OrderRequestSheet: React.FC<{
  onClose: () => void;
  onSubmit: (items: OrderRequestItem[]) => Promise<void>;
}> = ({ onClose, onSubmit }) => {
  const startY = useRef<number | null>(null);
  const [items, setItems] = useState<OrderItemForm[]>([newOrderItem()]);
  const [sameFabricCode, setSameFabricCode] = useState(true);
  const [sharedFabric, setSharedFabric] = useState<{
    code: string;
    productId: string;
    productName: string;
  }>({ code: "", productId: "", productName: "" });
  const [submitting, setSubmitting] = useState(false);
  const [inventory, setInventory] = useState<InventoryMap>({});
  const [inventoryLoading, setInventoryLoading] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const cached = readInventoryCache();
    if (Object.keys(cached).length) setInventory(cached);

    let cancelled = false;
    setInventoryLoading(true);
    (async () => {
      try {
        const snapshot = await fbGet(fbRef(db, "quotations/inventory"));
        if (cancelled) return;
        if (snapshot.exists()) {
          const map = parseInventory(snapshot.val());
          setInventory(map);
          writeInventoryCache(map);
        }
      } catch (err) {
        console.warn("[Inventory] using cached list:", err);
      } finally {
        if (!cancelled) setInventoryLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const updateItem = <K extends keyof OrderItemForm>(
    key: string,
    field: K,
    value: OrderItemForm[K]
  ) =>
    setItems((current) =>
      current.map((item) =>
        item.key === key ? { ...item, [field]: value } : item
      )
    );

  const duplicateItem = (source: OrderItemForm) => {
    setItems((current) => {
      const idx = current.findIndex((i) => i.key === source.key);
      const copy: OrderItemForm = {
        ...source,
        key: makeKey(),
        label: source.label ? `${source.label} (copy)` : "",
      };
      if (idx < 0) return [...current, copy];
      return [...current.slice(0, idx + 1), copy, ...current.slice(idx + 1)];
    });
  };

  const removeItem = (key: string) =>
    setItems((current) =>
      current.length > 1 ? current.filter((item) => item.key !== key) : current
    );

  const totalUnits = items.reduce((sum, i) => sum + Math.max(1, i.qty), 0);
  const totalApproxSqft = items.reduce(
    (sum, i) =>
      sum +
      calcSqft(i.width, i.widthUnit, i.height, i.heightUnit) *
        Math.max(1, i.qty),
    0
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!items.every((item) => Number(item.height) > 0 && Number(item.width) > 0)) {
      toast.error("Please enter width and height for every window");
      return;
    }
    if (sameFabricCode && !sharedFabric.code.trim()) {
      toast.error("Select a fabric code before sending");
      return;
    }
    if (!sameFabricCode && items.some((item) => !item.fabricCode.trim())) {
      toast.error("Select a fabric code for every item");
      return;
    }

    setSubmitting(true);
    try {
      const payload: OrderRequestItem[] = items.map((item) => ({
        ...(item.label.trim() ? { label: item.label.trim() } : {}),
        qty: Math.max(1, item.qty),
        height: Number(item.height) || 0,
        heightUnit: item.heightUnit,
        width: Number(item.width) || 0,
        widthUnit: item.widthUnit,
        fabricCode: sameFabricCode ? sharedFabric.code : item.fabricCode,
        fabricProductId: sameFabricCode
          ? sharedFabric.productId
          : item.fabricProductId,
        fabricProductName: sameFabricCode
          ? sharedFabric.productName
          : item.fabricProductName,
        pelmet: item.pelmet,
        direction: item.direction,
      }));
      await onSubmit(payload);
      toast.success("Request sent — we'll share your quote soon");
      onClose();
    } catch {
      toast.error("Could not send your request");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onTouchStart={(event) => {
        startY.current = event.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        const endY = event.changedTouches[0]?.clientY;
        if (
          startY.current !== null &&
          endY !== undefined &&
          endY - startY.current > 90
        ) {
          onClose();
        }
        startY.current = null;
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(event) => event.stopPropagation()}
        className="app-sheet flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl dark:bg-neutral-900 sm:rounded-2xl sm:border sm:border-slate-200/80 dark:sm:border-neutral-800"
      >
        {/* Mobile grab handle */}
        <div className="flex justify-center pt-2.5 sm:hidden">
          <span className="h-1 w-10 rounded-full bg-slate-200 dark:bg-neutral-700" />
        </div>

        {/* Clean sticky header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-neutral-800">
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
              New measurement request
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
              Add your window sizes and pick a fabric — we&apos;ll prepare your quotation.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Shared fabric bar */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-neutral-800 dark:bg-neutral-950/50">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Same fabric for all windows
                </p>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Turn off if each item uses a different fabric code.
                </p>
              </div>
              <Switch
                checked={sameFabricCode}
                onCheckedChange={setSameFabricCode}
              />
            </label>

            {sameFabricCode && (
              <FabricCodePicker
                code={sharedFabric.code}
                productId={sharedFabric.productId}
                productName={sharedFabric.productName}
                inventory={inventory}
                loading={inventoryLoading}
                onChange={(code, product) =>
                  setSharedFabric({
                    code,
                    productId: product.productId,
                    productName: product.productName,
                  })
                }
                onClear={() =>
                  setSharedFabric({ code: "", productId: "", productName: "" })
                }
              />
            )}
          </div>

          {/* Item cards */}
          <div className="space-y-3">
            {items.map((item, index) => {
              const unitSqft = calcSqft(
                item.width,
                item.widthUnit,
                item.height,
                item.heightUnit
              );
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-slate-200/90 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold tabular-nums text-white dark:bg-white dark:text-neutral-900">
                        {index + 1}
                      </span>
                      <Input
                        value={item.label}
                        onChange={(e) =>
                          updateItem(item.key, "label", e.target.value)
                        }
                        placeholder="Room or label (optional, e.g. Living room)"
                        className="h-8 max-w-xs border-transparent bg-transparent px-2 text-xs font-medium hover:border-slate-200 focus:border-slate-300 focus:bg-white dark:hover:border-neutral-700 dark:focus:bg-neutral-950"
                      />
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {unitSqft > 0 && (
                        <span
                          className="mr-1 inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium tabular-nums text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
                          title={
                            unitSqft < 11
                              ? "A minimum chargeable area of 11 sq.ft applies per blind"
                              : "Approximate area per unit"
                          }
                        >
                          <Ruler className="h-3 w-3 text-slate-400" />
                          {unitSqft.toFixed(1)} sq.ft
                          {unitSqft < 11 ? " (min 11)" : ""}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => duplicateItem(item)}
                        title="Duplicate window"
                        aria-label="Duplicate item"
                        className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          title="Remove window"
                          aria-label="Remove item"
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Dimensions + Qty */}
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_112px]">
                    <DimensionInput
                      label="Width"
                      value={item.width}
                      unit={item.widthUnit}
                      onValueChange={(v) => updateItem(item.key, "width", v)}
                      onUnitChange={(u) => updateItem(item.key, "widthUnit", u)}
                    />
                    <DimensionInput
                      label="Height"
                      value={item.height}
                      unit={item.heightUnit}
                      onValueChange={(v) => updateItem(item.key, "height", v)}
                      onUnitChange={(u) =>
                        updateItem(item.key, "heightUnit", u)
                      }
                    />
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        Qty
                      </span>
                      <div className="flex h-9 items-center justify-between rounded-lg border border-slate-200 bg-white px-1 dark:border-neutral-700 dark:bg-neutral-950">
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(
                              item.key,
                              "qty",
                              Math.max(1, item.qty - 1)
                            )
                          }
                          aria-label="Decrease quantity"
                          className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateItem(item.key, "qty", item.qty + 1)}
                          aria-label="Increase quantity"
                          className="flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {!sameFabricCode && (
                    <div className="mt-3">
                      <FabricCodePicker
                        code={item.fabricCode}
                        productId={item.fabricProductId}
                        productName={item.fabricProductName}
                        inventory={inventory}
                        loading={inventoryLoading}
                        onChange={(code, product) => {
                          updateItem(item.key, "fabricCode", code);
                          updateItem(
                            item.key,
                            "fabricProductId",
                            product.productId
                          );
                          updateItem(
                            item.key,
                            "fabricProductName",
                            product.productName
                          );
                        }}
                        onClear={() => {
                          updateItem(item.key, "fabricCode", "");
                          updateItem(item.key, "fabricProductId", "");
                          updateItem(item.key, "fabricProductName", "");
                        }}
                      />
                    </div>
                  )}

                  <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                    <PillSelector<PelmetOption>
                      label="Pelmet"
                      value={item.pelmet}
                      options={PELMET_OPTIONS}
                      onChange={(v) => updateItem(item.key, "pelmet", v)}
                    />
                    <PillSelector<Direction>
                      label="Operating side"
                      value={item.direction}
                      options={DIRECTION_OPTIONS}
                      onChange={(v) => updateItem(item.key, "direction", v)}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              const last = items[items.length - 1];
              setItems((current) => [
                ...current,
                {
                  ...newOrderItem(),
                  widthUnit: last?.widthUnit || "inch",
                  heightUnit: last?.heightUnit || "inch",
                  pelmet: last?.pelmet || "not-required",
                  direction: last?.direction || "left",
                },
              ]);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 dark:border-neutral-700 dark:text-neutral-300 dark:hover:bg-neutral-800/50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add another window
          </button>
        </div>

        {/* Sticky footer with summary + submit */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-white px-5 py-3.5 sm:px-6 dark:border-neutral-800 dark:bg-neutral-900"
          style={{ paddingBottom: "calc(var(--safe-bottom) + 14px)" }}
        >
          <div className="text-xs text-slate-500 dark:text-neutral-400">
            <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
              {totalUnits}
            </span>{" "}
            unit{totalUnits === 1 ? "" : "s"}
            {totalApproxSqft > 0 && (
              <>
                {" "}
                · ~
                <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                  {totalApproxSqft.toFixed(1)}
                </span>{" "}
                sq.ft
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={submitting}>
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Sending…" : "Send request"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default OrderRequestSheet;
