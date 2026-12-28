import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ImagePlus,
  Loader2,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import type {
  Proposal,
  ProposalBranding,
  ProposalItem,
  ProposalTemplateId,
} from "../../types/proposal";
import {
  computeProposalTotals,
  getBrandingCompleteness,
} from "../../utils/proposalMath";
import { renderProposalPreviewPages } from "../../utils/proposalPdf";
import { uploadToCloudinary } from "../../config/cloudinary";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Switch } from "../ui/switch";
import { Separator } from "../ui/separator";

const ACCENT_SWATCHES = [
  { label: "Ink", hex: "#0f172a" },
  { label: "Slate", hex: "#334155" },
  { label: "Navy", hex: "#1e3a5f" },
  { label: "Forest", hex: "#14532d" },
  { label: "Burgundy", hex: "#6b2138" },
  { label: "Graphite", hex: "#3f3f46" },
];

const HEX_REGEX = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

const TEMPLATE_OPTIONS: Array<{
  id: ProposalTemplateId;
  name: string;
  desc: string;
}> = [
  {
    id: "editorial",
    name: "Editorial Minimal",
    desc: "Open hairline grid, airy whitespace.",
  },
  {
    id: "studio",
    name: "Structured Studio",
    desc: "Top accent bar, framed cards & table.",
  },
];

interface SettingsPanelProps {
  branding: ProposalBranding;
  onSaveBranding: (next: ProposalBranding) => Promise<void>;
  theme: "light" | "dark";
  setTheme: (value: "light" | "dark") => void;
  notificationsSlot?: React.ReactNode;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

const LOGO_MAX_W = 720;
const LOGO_MAX_H = 480;
const LOGO_TARGET_BYTES = 140 * 1024;

function canvasToBlobAsync(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, quality));
}

function hasTransparentPixels(canvas: HTMLCanvasElement): boolean {
  try {
    const probe = document.createElement("canvas");
    probe.width = 48;
    probe.height = 48;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return false;
    pctx.drawImage(canvas, 0, 0, 48, 48);
    const data = pctx.getImageData(0, 0, 48, 48).data;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 245) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Compresses raster logo uploads before sending to Cloudinary so storage stays
 * lightweight while keeping edges and text crisp for PDF printing.
 * SVGs pass through untouched.
 */
async function compressLogoImage(file: File): Promise<File> {
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name)) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode image"));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const ratio = Math.min(1, LOGO_MAX_W / natW, LOGO_MAX_H / natH);
    const outW = Math.max(1, Math.round(natW * ratio));
    const outH = Math.max(1, Math.round(natH * ratio));

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, outW, outH);

    const transparent = hasTransparentPixels(canvas);
    const preferredMime = "image/webp";
    const qualities = [0.86, 0.78, 0.7];
    let bestBlob: Blob | null = null;

    for (const q of qualities) {
      const blob = await canvasToBlobAsync(canvas, preferredMime, q);
      if (!blob) break;
      bestBlob = blob;
      if (blob.size <= LOGO_TARGET_BYTES) break;
    }

    // Fallback for browsers without WebP canvas encoding
    if (!bestBlob || bestBlob.type !== preferredMime) {
      bestBlob = transparent
        ? await canvasToBlobAsync(canvas, "image/png", 0.9)
        : await canvasToBlobAsync(canvas, "image/jpeg", 0.84);
    }

    canvas.width = 0;
    canvas.height = 0;

    if (!bestBlob || (file.size <= bestBlob.size && file.size <= LOGO_TARGET_BYTES)) {
      return file;
    }

    const ext =
      bestBlob.type === "image/webp"
        ? "webp"
        : bestBlob.type === "image/png"
        ? "png"
        : "jpg";
    const baseName = file.name.replace(/\.[^.]+$/, "") || "logo";
    return new File([bestBlob], `${baseName}.${ext}`, {
      type: bestBlob.type,
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function buildSampleProposal(
  branding: ProposalBranding,
  templateId: ProposalTemplateId,
  termsText: string
): Proposal {
  const now = Date.now();
  const items: ProposalItem[] = [
    {
      id: "s1",
      productName: "Sheer Ripplefold Curtains",
      productCategory: "Curtains",
      productCode: "SR-104",
      unit: "sqft",
      width: 120,
      widthUnit: "inch",
      height: 108,
      heightUnit: "inch",
      qty: 2,
      billingFactor: 90,
      costPrice: 320,
      sellingPrice: 410,
      gstRate: 12,
    },
    {
      id: "s2",
      productName: "Motorized Zebra Blinds",
      productCategory: "Blinds",
      productCode: "ZB-22",
      unit: "sqft",
      width: 64,
      widthUnit: "inch",
      height: 72,
      heightUnit: "inch",
      qty: 1,
      billingFactor: 32,
      costPrice: 540,
      sellingPrice: 680,
      gstRate: 18,
    },
  ];
  const totals = computeProposalTotals(items, 0);
  const parsedTerms = termsText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return {
    id: "sample-preview",
    proposalNumber: `${(branding.defaultPrefix || "PR").toUpperCase()}-26-001`,
    status: "draft",
    templateId,
    sender: {
      ...branding,
      businessName: branding.businessName?.trim() || "Your Studio Name",
      tagline: branding.tagline?.trim() || "Curtains & Blinds",
      phone: branding.phone?.trim() || "+91 98000 00000",
      email: branding.email?.trim() || "hello@yourstudio.com",
      address: branding.address?.trim() || "Indiranagar, Bengaluru 560038",
    },
    client: {
      name: "Rohan Mehta",
      company: "Mehta Residence",
      phone: "+91 99000 11223",
      email: "rohan@example.com",
      address: "Whitefield, Bengaluru",
      gstin: "",
    },
    items,
    discountAmount: 0,
    subTotal: totals.subTotal,
    taxAmount: totals.taxAmount,
    grandTotal: totals.grandTotal,
    validDays: Math.max(1, Number(branding.defaultValidityDays) || 7),
    notes: branding.defaultNotes || "",
    terms: parsedTerms.length
      ? parsedTerms
      : [
          "Prices valid for the period stated above.",
          "50% advance to confirm the order.",
        ],
    options: {
      showDimensions: branding.showDimensions !== false,
      showGstColumn: branding.showGstColumn !== false,
      showPaymentDetails: Boolean(
        branding.accountNumber || branding.ifsc || branding.upiId
      ),
      showPaymentQr: Boolean(branding.showPaymentQr && branding.upiId),
      showAmountInWords: branding.showAmountInWords !== false,
      showSignatureBlock: Boolean(branding.showSignatureBlock),
      accentColor: HEX_REGEX.test(branding.accentColor || "")
        ? branding.accentColor
        : "#0f172a",
    },
    createdAt: now,
    updatedAt: now,
  };
}

export const SettingsTab: React.FC<SettingsPanelProps> = ({
  branding,
  onSaveBranding,
  theme,
  setTheme,
  notificationsSlot,
}) => {
  const [draft, setDraft] = useState<ProposalBranding>(branding);
  const [hexInput, setHexInput] = useState(branding.accentColor || "#0f172a");
  const [termsText, setTermsText] = useState(
    (branding.defaultTerms || []).join("\n")
  );
  const [saving, setSaving] = useState(false);
  const [processingLogo, setProcessingLogo] = useState(false);
  const [pendingLogoFile, setPendingLogoFile] = useState<File | null>(null);
  const localPreviewRef = useRef<string | null>(null);
  const [previewPages, setPreviewPages] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const revokeLocalPreview = () => {
    if (localPreviewRef.current) {
      URL.revokeObjectURL(localPreviewRef.current);
      localPreviewRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeLocalPreview();
    };
  }, []);

  useEffect(() => {
    revokeLocalPreview();
    setPendingLogoFile(null);
    setDraft(branding);
    setHexInput(branding.accentColor || "#0f172a");
    setTermsText((branding.defaultTerms || []).join("\n"));
  }, [branding]);

  const status = getBrandingCompleteness(draft);

  const update = <K extends keyof ProposalBranding>(
    key: K,
    value: ProposalBranding[K]
  ) => setDraft((prev) => ({ ...prev, [key]: value }));

  const applyColor = (hex: string) => {
    setHexInput(hex);
    if (HEX_REGEX.test(hex.trim())) {
      update("accentColor", hex.trim());
    }
  };

  const sampleProposal = useMemo(
    () => buildSampleProposal(draft, draft.defaultTemplate, termsText),
    [draft, termsText]
  );

  // Live debounced full A4 PDF preview reflecting every edit in real time
  useEffect(() => {
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(false);
    const timer = window.setTimeout(async () => {
      try {
        const { pages } = await renderProposalPreviewPages(sampleProposal);
        if (!cancelled) {
          setPreviewPages(pages);
        }
      } catch (err) {
        console.warn("Live PDF preview render failed:", err);
        if (!cancelled) setPreviewError(true);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [sampleProposal]);

  const forceRefreshPreview = async () => {
    setPreviewLoading(true);
    setPreviewError(false);
    try {
      const { pages } = await renderProposalPreviewPages(sampleProposal);
      setPreviewPages(pages);
    } catch {
      setPreviewError(true);
    } finally {
      setPreviewLoading(false);
    }
  };

  // Compress & preview locally — NEVER upload to Cloudinary until the user clicks Save changes
  const handleLogoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a PNG, JPG, WebP, or SVG image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Logo file must be under 10MB.");
      return;
    }

    setProcessingLogo(true);
    try {
      const optimized = await compressLogoImage(file).catch(() => file);
      const sizeKb = Math.max(1, Math.round(optimized.size / 1024));
      revokeLocalPreview();
      const previewUrl = URL.createObjectURL(optimized);
      localPreviewRef.current = previewUrl;
      setPendingLogoFile(optimized);
      update("logoUrl", previewUrl);
      toast(`Logo ready (${sizeKb} KB) — click Save changes to apply`, {
        icon: "🖼️",
      });
    } catch {
      toast.error("Could not load logo file.");
    } finally {
      setProcessingLogo(false);
    }
  };

  const handleRemoveLogo = () => {
    revokeLocalPreview();
    setPendingLogoFile(null);
    update("logoUrl", "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      let finalLogoUrl = draft.logoUrl;
      if (pendingLogoFile) {
        try {
          const uploadedUrl = await uploadToCloudinary(pendingLogoFile);
          finalLogoUrl = uploadedUrl || (await fileToDataUrl(pendingLogoFile));
        } catch {
          finalLogoUrl = await fileToDataUrl(pendingLogoFile);
        }
      }

      const cleanedTerms = termsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const validHex = HEX_REGEX.test(hexInput.trim())
        ? hexInput.trim()
        : draft.accentColor || "#0f172a";

      await onSaveBranding({
        ...draft,
        logoUrl: finalLogoUrl,
        accentColor: validHex,
        defaultValidityDays: Math.max(1, Number(draft.defaultValidityDays) || 7),
        defaultTerms: cleanedTerms,
      });

      if (pendingLogoFile) {
        revokeLocalPreview();
        setPendingLogoFile(null);
      }
      toast.success("Settings & forwarding saved");
    } catch {
      toast.error("Could not save changes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:items-start">
        {/* Left: Branding, template, color, payment & appearance controls */}
        <div className="space-y-6 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
          {/* Unified header + completeness bar */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-neutral-800">
              <div className="min-w-0">
                <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                  Settings &amp; Forwarding
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                  Your branding, PDF styling, notifications, and app preferences in one place.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium tabular-nums text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
                  {status.percent}% ready
                </span>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            </div>

            {!status.isComplete && (
              <div className="space-y-1.5">
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-slate-900 transition-all duration-300 dark:bg-white"
                    style={{ width: `${status.percent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Missing for forwarding: {status.missing.join(", ")}
                </p>
              </div>
            )}

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-neutral-500">
                Business &amp; Logo
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2 dark:border-neutral-700 dark:bg-neutral-950">
                {draft.logoUrl ? (
                  <img
                    src={draft.logoUrl}
                    alt="Business logo"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">No logo</span>
                )}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleLogoSelect}
                className="hidden"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={processingLogo}
                    onClick={() => fileRef.current?.click()}
                  >
                    {processingLogo ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5" />
                    )}
                    {draft.logoUrl ? "Replace logo" : "Choose logo"}
                  </Button>
                  {draft.logoUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveLogo}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </Button>
                  )}
                </div>
                {pendingLogoFile && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">
                    Preview only ({Math.max(1, Math.round(pendingLogoFile.size / 1024))} KB) — uploaded when you save.
                  </p>
                )}
              </div>
            </div>

            {draft.logoUrl && (
              <ToggleRow
                label="Hide company name in PDF header (logo already shows it)"
                checked={Boolean(draft.hideBusinessNameInHeader)}
                onChange={(v) => update("hideBusinessNameInHeader", v)}
              />
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business / studio name">
                <Input
                  value={draft.businessName}
                  onChange={(e) => update("businessName", e.target.value)}
                  placeholder="e.g. Studio Linea Interiors"
                />
              </Field>
              <Field label="Tagline (optional)">
                <Input
                  value={draft.tagline}
                  onChange={(e) => update("tagline", e.target.value)}
                  placeholder="e.g. Bespoke Curtains & Blinds"
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={draft.phone}
                  onChange={(e) => update("phone", e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                />
              </Field>
              <Field label="Email">
                <Input
                  type="email"
                  value={draft.email}
                  onChange={(e) => update("email", e.target.value)}
                  placeholder="hello@yourstudio.com"
                />
              </Field>
              <Field label="Website (optional)">
                <Input
                  value={draft.website}
                  onChange={(e) => update("website", e.target.value)}
                  placeholder="www.yourstudio.com"
                />
              </Field>
              <Field label="GSTIN (optional)">
                <Input
                  value={draft.gstin}
                  onChange={(e) => update("gstin", e.target.value)}
                  placeholder="29XXXXX0000X1Z5"
                />
              </Field>
            </div>

            <Field label="Business address">
              <Textarea
                rows={2}
                value={draft.address}
                onChange={(e) => update("address", e.target.value)}
                placeholder="Street, area, city, state, PIN"
              />
            </Field>
          </section>

          <Separator />

          {/* Clean minimal template selector + Custom Color Picker */}
          <section className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                PDF layout &amp; color
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Choose your default style and accent color — preview updates live alongside.
              </p>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {TEMPLATE_OPTIONS.map((tpl) => {
                const active = draft.defaultTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => update("defaultTemplate", tpl.id)}
                    aria-pressed={active}
                    className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-50 ring-1 ring-slate-900/10 dark:border-white dark:bg-neutral-800/70 dark:ring-white/15"
                        : "border-slate-200 hover:border-slate-300 dark:border-neutral-800 dark:hover:border-neutral-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white">
                        {tpl.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
                        {tpl.desc}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                          : "border-slate-300 dark:border-neutral-700"
                      }`}
                    >
                      {active && <Check className="h-2.5 w-2.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Custom Color Picker */}
            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 dark:border-neutral-800 dark:bg-neutral-950/50">
              <Label>Brand accent color</Label>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  {ACCENT_SWATCHES.map((s) => (
                    <button
                      key={s.hex}
                      type="button"
                      title={s.label}
                      onClick={() => applyColor(s.hex)}
                      className={`h-7 w-7 rounded-full border-2 transition-transform ${
                        draft.accentColor?.toLowerCase() === s.hex.toLowerCase()
                          ? "scale-110 border-slate-900 dark:border-white"
                          : "border-white shadow-xs hover:scale-105 dark:border-neutral-800"
                      }`}
                      style={{ backgroundColor: s.hex }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 sm:ml-auto">
                  <label className="relative flex h-8 w-8 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-slate-200 shadow-xs dark:border-neutral-700">
                    <input
                      type="color"
                      aria-label="Pick custom accent color"
                      value={
                        HEX_REGEX.test(draft.accentColor || "")
                          ? draft.accentColor
                          : "#0f172a"
                      }
                      onChange={(e) => applyColor(e.target.value)}
                      className="absolute -inset-2 h-12 w-12 cursor-pointer border-0 bg-transparent p-0"
                    />
                  </label>
                  <Input
                    value={hexInput}
                    onChange={(e) => applyColor(e.target.value)}
                    placeholder="#0f172a"
                    maxLength={7}
                    className="h-8 w-24 font-mono text-xs uppercase"
                    aria-label="Hex color code"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Proposal prefix">
                <Input
                  value={draft.defaultPrefix}
                  onChange={(e) => update("defaultPrefix", e.target.value)}
                  placeholder="PR"
                  maxLength={6}
                />
              </Field>
              <Field label="Default validity (days)">
                <Input
                  type="number"
                  min={1}
                  max={365}
                  value={draft.defaultValidityDays}
                  onChange={(e) =>
                    update("defaultValidityDays", Number(e.target.value) || 7)
                  }
                />
              </Field>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <ToggleRow
                label="Show item dimensions"
                checked={draft.showDimensions !== false}
                onChange={(v) => update("showDimensions", v)}
              />
              <ToggleRow
                label="Show GST column"
                checked={draft.showGstColumn !== false}
                onChange={(v) => update("showGstColumn", v)}
              />
              <ToggleRow
                label="Show amount in words"
                checked={draft.showAmountInWords !== false}
                onChange={(v) => update("showAmountInWords", v)}
              />
              <ToggleRow
                label="Show UPI QR code"
                checked={draft.showPaymentQr}
                onChange={(v) => update("showPaymentQr", v)}
              />
              <ToggleRow
                label="Show signature block"
                checked={draft.showSignatureBlock}
                onChange={(v) => update("showSignatureBlock", v)}
              />
            </div>

            <Field label="Default notes">
              <Textarea
                rows={2}
                value={draft.defaultNotes}
                onChange={(e) => update("defaultNotes", e.target.value)}
                placeholder="Optional note displayed above terms"
              />
            </Field>

            <Field label="Default terms & conditions (one per line)">
              <Textarea
                rows={4}
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
                placeholder="Enter one term per line..."
              />
            </Field>
          </section>

          <Separator />

          {/* Payment & UPI */}
          <section className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Payment &amp; UPI
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Optional bank details and UPI QR included on exported PDFs.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Account holder name">
                <Input
                  value={draft.accountName}
                  onChange={(e) => update("accountName", e.target.value)}
                  placeholder="Name on account"
                />
              </Field>
              <Field label="Bank name">
                <Input
                  value={draft.bankName}
                  onChange={(e) => update("bankName", e.target.value)}
                  placeholder="e.g. HDFC Bank"
                />
              </Field>
              <Field label="Account number">
                <Input
                  value={draft.accountNumber}
                  onChange={(e) => update("accountNumber", e.target.value)}
                  placeholder="000000000000"
                />
              </Field>
              <Field label="IFSC code">
                <Input
                  value={draft.ifsc}
                  onChange={(e) => update("ifsc", e.target.value)}
                  placeholder="HDFC0001234"
                />
              </Field>
              <Field label="UPI ID (generates QR code)">
                <Input
                  value={draft.upiId}
                  onChange={(e) => update("upiId", e.target.value)}
                  placeholder="studio@upi"
                />
              </Field>
            </div>
          </section>

          <Separator />

          {/* Notifications & Appearance (merged Settings) */}
          <section className="space-y-4">
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-neutral-500">
                App Preferences
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Manage alerts and appearance across the portal.
              </p>
            </div>
            {notificationsSlot}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/50 px-4 py-3 dark:border-neutral-800 dark:bg-neutral-950/50">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  Appearance
                </p>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  {theme === "dark" ? "Dark mode active" : "Light mode active"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? (
                  <>
                    <Sun className="h-3.5 w-3.5" />
                    Light
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" />
                    Dark
                  </>
                )}
              </Button>
            </div>
          </section>

          <Separator />

          {/* Bottom Save bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-400 dark:text-neutral-500">
              Changes apply to all future forwarded proposals.
            </p>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>

        {/* Right: Sticky Live A4 PDF Preview */}
        <aside className="rounded-2xl border border-slate-200/80 bg-slate-100/80 xl:sticky xl:top-6 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-2.5 dark:border-neutral-800">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-xs font-semibold text-slate-700 dark:text-neutral-200">
                Live PDF preview
              </span>
              <Badge variant="outline" className="text-[10px] capitalize">
                {draft.defaultTemplate}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {previewPages.length || 1} page
                {(previewPages.length || 1) === 1 ? "" : "s"}
              </Badge>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={forceRefreshPreview}
                aria-label="Refresh preview"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${previewLoading ? "animate-spin" : ""}`}
                />
              </Button>
              <Button type="submit" size="sm" className="h-7 px-2.5 text-[11px]" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Save className="h-3 w-3" />
                )}
                Save
              </Button>
            </div>
          </div>

          <div className="max-h-[calc(100vh-8rem)] space-y-4 overflow-y-auto p-4 sm:p-5">
            {previewError ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white py-16 text-center dark:border-neutral-700 dark:bg-neutral-900">
                <p className="text-xs text-slate-500">
                  Preview failed to render.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={forceRefreshPreview}
                >
                  Retry
                </Button>
              </div>
            ) : previewPages.length === 0 ? (
              <div className="flex aspect-[210/297] w-full items-center justify-center rounded-lg bg-white shadow-sm">
                <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
              </div>
            ) : (
              previewPages.map((src, idx) => (
                <div
                  key={idx}
                  className={`relative overflow-hidden rounded-md bg-white shadow-md ring-1 ring-slate-900/5 transition-opacity duration-150 ${
                    previewLoading ? "opacity-70" : "opacity-100"
                  }`}
                >
                  <img
                    src={src}
                    alt={`Sample proposal page ${idx + 1}`}
                    className="block h-auto w-full"
                  />
                  <span className="absolute right-2 top-2 rounded bg-slate-900/70 px-1.5 py-0.5 text-[9px] font-medium text-white">
                    {idx + 1}/{previewPages.length}
                  </span>
                </div>
              ))
            )}
            <p className="text-center text-[10px] text-slate-400 dark:text-neutral-500">
              Sample preview updates live as you edit your details and style.
            </p>
          </div>
        </aside>
      </div>
    </form>
  );
};

const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <div className="space-y-1.5">
    <Label>{label}</Label>
    {children}
  </div>
);

const ToggleRow = ({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 px-3 py-2 text-xs text-slate-700 dark:border-neutral-800 dark:text-neutral-300">
    <span>{label}</span>
    <Switch checked={checked} onCheckedChange={onChange} />
  </label>
);

export default SettingsTab;
