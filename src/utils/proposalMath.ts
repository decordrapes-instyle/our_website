import type {
  ProfileUser,
  Proposal,
  ProposalBranding,
  ProposalItem,
  ProposalStatus,
  ProposalTotals,
  Quotation,
  QuotationItem,
  QuotationStatusGroup,
} from "../types/proposal";

export const DEFAULT_PROPOSAL_TERMS = [
  "Prices are valid for the duration stated above unless revised in writing.",
  "50% advance to confirm the order; balance due prior to dispatch / completion.",
  "Final billing is based on actual site measurements upon confirmation.",
  "Standard delivery and installation timeline will be confirmed post order approval.",
];

export const DEFAULT_ACCENT_COLOR = "#0f172a";

export function sanitizeFirebaseKey(raw: string): string {
  return encodeURIComponent(raw.replace(/[.#$[\]/]/g, "_"));
}

export function createDefaultBranding(user?: ProfileUser | null): ProposalBranding {
  return {
    businessName: user?.company?.trim() || user?.displayName?.trim() || "",
    tagline: "",
    logoUrl: "",
    phone: user?.phone?.trim() || "",
    email: user?.email?.trim() || "",
    website: user?.website?.trim() || "",
    address: user?.address?.trim() || "",
    gstin: user?.gst?.trim() || "",
    bankName: "",
    accountName: user?.company?.trim() || user?.displayName?.trim() || "",
    accountNumber: "",
    ifsc: "",
    upiId: "",
    defaultPrefix: "PR",
    defaultValidityDays: 7,
    defaultTemplate: "editorial",
    accentColor: DEFAULT_ACCENT_COLOR,
    defaultNotes: "",
    defaultTerms: [...DEFAULT_PROPOSAL_TERMS],
    showPaymentQr: true,
    showSignatureBlock: true,
    showDimensions: true,
    showGstColumn: true,
    showAmountInWords: true,
  };
}

export function getBrandingCompleteness(branding: ProposalBranding): {
  percent: number;
  isComplete: boolean;
  missing: string[];
} {
  const checks: Array<[string, boolean]> = [
    ["Logo", Boolean(branding.logoUrl?.trim())],
    ["Business name", Boolean(branding.businessName?.trim())],
    ["Phone", Boolean(branding.phone?.trim())],
    ["Address", Boolean(branding.address?.trim())],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  const missing = checks.filter(([, ok]) => !ok).map(([label]) => label);
  return {
    percent: Math.round((done / checks.length) * 100),
    isComplete: done === checks.length,
    missing,
  };
}

export function mergeBrandingWithUser(
  saved: Partial<ProposalBranding> | null | undefined,
  user?: ProfileUser | null
): ProposalBranding {
  const base = createDefaultBranding(user);
  if (!saved) return base;
  return {
    ...base,
    ...saved,
    businessName: saved.businessName ?? base.businessName,
    phone: saved.phone ?? base.phone,
    email: saved.email ?? base.email,
    address: saved.address ?? base.address,
    gstin: saved.gstin ?? base.gstin,
    website: saved.website ?? base.website,
    defaultTerms:
      Array.isArray(saved.defaultTerms) && saved.defaultTerms.length > 0
        ? saved.defaultTerms
        : base.defaultTerms,
    defaultValidityDays:
      Number(saved.defaultValidityDays) > 0
        ? Number(saved.defaultValidityDays)
        : base.defaultValidityDays,
    accentColor: saved.accentColor || base.accentColor,
    defaultTemplate:
      saved.defaultTemplate === "studio" ? "studio" : "editorial",
  };
}

export function getQuotationStatusGroup(status?: string): QuotationStatusGroup {
  const value = (status || "").toLowerCase().trim();
  if (
    value.includes("confirm") ||
    value.includes("approve") ||
    value.includes("paid") ||
    value.includes("complete")
  ) {
    return "confirmed";
  }
  if (value.includes("cancel") || value.includes("expire") || value.includes("void")) {
    return "cancelled";
  }
  if (value.includes("reject") || value.includes("declin")) {
    return "rejected";
  }
  return "pending";
}

export const QUOTATION_STATUS_META: Record<
  QuotationStatusGroup,
  { label: string; badgeClass: string; dotClass: string }
> = {
  pending: {
    label: "Pending",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50",
    dotClass: "bg-amber-500",
  },
  confirmed: {
    label: "Confirmed",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
    dotClass: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass:
      "bg-slate-100 text-slate-600 border-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
    dotClass: "bg-slate-400",
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
    dotClass: "bg-rose-500",
  },
};

export const PROPOSAL_STATUS_META: Record<
  ProposalStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  draft: {
    label: "Draft",
    badgeClass:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700",
    dotClass: "bg-slate-400",
  },
  sent: {
    label: "Forwarded",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-900/50",
    dotClass: "bg-sky-500",
  },
  accepted: {
    label: "Accepted",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/50",
    dotClass: "bg-emerald-500",
  },
  rejected: {
    label: "Rejected",
    badgeClass:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900/50",
    dotClass: "bg-rose-500",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass:
      "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700",
    dotClass: "bg-zinc-400",
  },
};

export function inferItemGstRate(
  item: QuotationItem,
  quotation: Quotation
): number {
  const direct = Number(item.product?.gst);
  if (Number.isFinite(direct) && direct >= 0 && item.product?.gst !== undefined) {
    return direct > 0 && direct <= 1 ? Math.round(direct * 100) : direct;
  }
  const itemsSub = (quotation.items || []).reduce(
    (sum, it) => sum + Number(it.amount || 0),
    0
  );
  const tax = Number(quotation.taxAmount || 0);
  if (itemsSub > 0 && tax > 0) {
    return Math.round((tax / itemsSub) * 100);
  }
  return 0;
}

export function inferBillingFactor(item: QuotationItem): number {
  const price = Number(item.price || 0);
  const amount = Number(item.amount || 0);
  if (price > 0 && amount > 0) {
    return Math.round((amount / price) * 1000) / 1000;
  }
  const qty = Math.max(1, Number(item.qty || 1));
  const sqft = Number(item.sqft || 0);
  const rft = Number(item.runningFeet || item.rft || 0);
  if (sqft > 0) return sqft * qty;
  if (rft > 0) return rft * qty;
  return qty;
}

export function getUnitDisplay(item: ProposalItem): string {
  const raw = (item.unit || "").toLowerCase().trim();
  if (raw === "sqft" || raw === "sq.ft" || raw === "sq ft") return "sq.ft";
  if (raw === "runningfeet" || raw === "rft" || raw === "running feet") return "rft";
  if (raw === "meter" || raw === "m") return "m";
  if (raw === "foot" || raw === "ft" || raw === "feet") return "ft";
  if (raw === "kgs" || raw === "kg") return "kg";
  if (raw === "pcs" || raw === "pc" || raw === "piece") return "pcs";
  if (raw) return raw;
  if (item.sqft && item.sqft > 0) return "sq.ft";
  if (item.runningFeet && item.runningFeet > 0) return "rft";
  return "unit";
}

export function getLineSubtotal(item: ProposalItem): number {
  return round2(Math.max(0, Number(item.sellingPrice) || 0) * Math.max(0, Number(item.billingFactor) || 0));
}

export function getLineCost(item: ProposalItem): number {
  return round2(Math.max(0, Number(item.costPrice) || 0) * Math.max(0, Number(item.billingFactor) || 0));
}

export function getLineTax(item: ProposalItem): number {
  const sub = getLineSubtotal(item);
  const rate = Math.max(0, Number(item.gstRate) || 0);
  return round2((sub * rate) / 100);
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function computeProposalTotals(
  items: ProposalItem[],
  discountAmount = 0
): ProposalTotals {
  const costTotal = round2(items.reduce((sum, item) => sum + getLineCost(item), 0));
  const subTotal = round2(items.reduce((sum, item) => sum + getLineSubtotal(item), 0));
  const safeDiscount = round2(Math.min(subTotal, Math.max(0, Number(discountAmount) || 0)));
  const discountRatio = subTotal > 0 ? safeDiscount / subTotal : 0;

  const taxAmount = round2(
    items.reduce((sum, item) => {
      const sub = getLineSubtotal(item);
      const taxable = sub * (1 - discountRatio);
      return sum + (taxable * Math.max(0, Number(item.gstRate) || 0)) / 100;
    }, 0)
  );

  const taxableTotal = round2(subTotal - safeDiscount);
  const grandTotal = round2(taxableTotal + taxAmount);
  const profitAmount = round2(taxableTotal - costTotal);
  const marginPercent = taxableTotal > 0 ? round2((profitAmount / taxableTotal) * 100) : 0;

  return {
    costTotal,
    subTotal,
    discountAmount: safeDiscount,
    taxableTotal,
    taxAmount,
    grandTotal,
    profitAmount,
    marginPercent,
  };
}

export function applyMarkupPercent(
  items: ProposalItem[],
  percent: number
): ProposalItem[] {
  const factor = 1 + percent / 100;
  return items.map((item) => ({
    ...item,
    sellingPrice: Math.max(0, Math.round(item.costPrice * factor)),
  }));
}

export function generateProposalNumber(prefix = "PR", existingCount = 0): string {
  const cleanPrefix = (prefix || "PR")
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, "")
    .slice(0, 6) || "PR";
  const year = new Date().getFullYear().toString().slice(-2);
  const seq = String(existingCount + 1).padStart(3, "0");
  const rand = String(Math.floor(10 + Math.random() * 89));
  return `${cleanPrefix}-${year}-${seq}${rand}`;
}

export function newProposalId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `prop-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyProposalItem(): ProposalItem {
  return {
    id: newProposalId(),
    productName: "",
    productCategory: "",
    productCode: "",
    unit: "sqft",
    qty: 1,
    billingFactor: 1,
    costPrice: 0,
    sellingPrice: 0,
    gstRate: 18,
  };
}

export function createProposalFromQuotation(
  quotation: Quotation,
  branding: ProposalBranding,
  existingCount = 0,
  markupPercent = 0
): Proposal {
  const factor = 1 + markupPercent / 100;
  const items: ProposalItem[] = (quotation.items || []).map((item, idx) => {
    const costPrice = round2(Number(item.price || 0));
    const billingFactor = inferBillingFactor(item);
    return {
      id: item.id || `line-${idx}-${Date.now()}`,
      productName: item.product?.productName || `Item ${idx + 1}`,
      productCategory: item.product?.productCategory || "",
      productCode: item.product?.productCode || "",
      unit: item.product?.unit || (item.sqft ? "sqft" : item.runningFeet ? "rft" : "pcs"),
      width: item.width,
      widthUnit: item.widthUnit,
      height: item.height,
      heightUnit: item.heightUnit,
      add6Inch: item.add6Inch,
      sqft: item.sqft,
      runningFeet: item.runningFeet || item.rft,
      qty: Number(item.qty || 1),
      billingFactor,
      costPrice,
      sellingPrice: markupPercent === 0 ? costPrice : Math.round(costPrice * factor),
      gstRate: inferItemGstRate(item, quotation),
    };
  });

  const totals = computeProposalTotals(items, 0);
  const now = Date.now();

  return {
    id: newProposalId(),
    proposalNumber: generateProposalNumber(branding.defaultPrefix, existingCount),
    sourceQuotationNumber: quotation.quotationNumber,
    status: "draft",
    templateId: branding.defaultTemplate || "editorial",
    sender: { ...branding },
    client: {
      name: "",
      company: "",
      phone: "",
      email: "",
      address: "",
      gstin: "",
    },
    items: items.length ? items : [createEmptyProposalItem()],
    discountAmount: 0,
    subTotal: totals.subTotal,
    taxAmount: totals.taxAmount,
    grandTotal: totals.grandTotal,
    validDays: branding.defaultValidityDays || 7,
    notes: branding.defaultNotes || "",
    terms: [...(branding.defaultTerms?.length ? branding.defaultTerms : DEFAULT_PROPOSAL_TERMS)],
    options: {
      showDimensions:
        branding.showDimensions !== undefined
          ? branding.showDimensions
          : items.some((i) => (i.width || 0) > 0 || (i.height || 0) > 0),
      showGstColumn:
        branding.showGstColumn !== undefined
          ? branding.showGstColumn
          : items.some((i) => i.gstRate > 0),
      showPaymentDetails: Boolean(
        branding.accountNumber || branding.ifsc || branding.upiId
      ),
      showPaymentQr: Boolean(branding.showPaymentQr && branding.upiId),
      showAmountInWords: branding.showAmountInWords !== false,
      showSignatureBlock: Boolean(branding.showSignatureBlock),
      accentColor: branding.accentColor || DEFAULT_ACCENT_COLOR,
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function createBlankProposal(
  branding: ProposalBranding,
  existingCount = 0
): Proposal {
  const now = Date.now();
  return {
    id: newProposalId(),
    proposalNumber: generateProposalNumber(branding.defaultPrefix, existingCount),
    status: "draft",
    templateId: branding.defaultTemplate || "editorial",
    sender: { ...branding },
    client: {
      name: "",
      company: "",
      phone: "",
      email: "",
      address: "",
      gstin: "",
    },
    items: [createEmptyProposalItem()],
    discountAmount: 0,
    subTotal: 0,
    taxAmount: 0,
    grandTotal: 0,
    validDays: branding.defaultValidityDays || 7,
    notes: branding.defaultNotes || "",
    terms: [...(branding.defaultTerms?.length ? branding.defaultTerms : DEFAULT_PROPOSAL_TERMS)],
    options: {
      showDimensions: branding.showDimensions !== false,
      showGstColumn: branding.showGstColumn !== false,
      showPaymentDetails: Boolean(
        branding.accountNumber || branding.ifsc || branding.upiId
      ),
      showPaymentQr: Boolean(branding.showPaymentQr && branding.upiId),
      showAmountInWords: branding.showAmountInWords !== false,
      showSignatureBlock: Boolean(branding.showSignatureBlock),
      accentColor: branding.accentColor || DEFAULT_ACCENT_COLOR,
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function formatINR(value?: number, maxDecimals = 2): string {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: maxDecimals === 0 ? 0 : 0,
    maximumFractionDigits: maxDecimals,
  })}`;
}

export function formatINRFixed(value?: number): string {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function numberToWordsINR(num: number): string {
  const rounded = Math.max(0, Math.round(Number(num) || 0));
  if (rounded === 0) return "Zero Rupees Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  const convert = (n: number): string => {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");
    if (n < 1000) {
      return ones[Math.floor(n / 100)] + " Hundred" + (n % 100 ? " " + convert(n % 100) : "");
    }
    if (n < 100000) {
      return convert(Math.floor(n / 1000)) + " Thousand" + (n % 1000 ? " " + convert(n % 1000) : "");
    }
    if (n < 10000000) {
      return convert(Math.floor(n / 100000)) + " Lakh" + (n % 100000 ? " " + convert(n % 100000) : "");
    }
    return convert(Math.floor(n / 10000000)) + " Crore" + (n % 10000000 ? " " + convert(n % 10000000) : "");
  };

  return `${convert(rounded)} ${rounded === 1 ? "Rupee" : "Rupees"} Only`;
}

export function buildUpiPaymentString(
  upiId: string,
  payeeName: string,
  amount: number
): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    cu: "INR",
  });
  if (payeeName.trim()) params.set("pn", payeeName.trim());
  if (amount > 0) params.set("am", amount.toFixed(2));
  return `upi://pay?${params.toString()}`;
}

export function formatShortUnit(unit?: string): string {
  if (!unit) return "";
  const u = unit.toLowerCase().trim();
  const map: Record<string, string> = {
    inch: "in",
    inches: "in",
    in: "in",
    cm: "cm",
    centimeter: "cm",
    centimeters: "cm",
    m: "m",
    meter: "m",
    meters: "m",
    ft: "ft",
    feet: "ft",
    foot: "ft",
  };
  return map[u] || unit;
}

export function formatDimensions(item: ProposalItem): string {
  const parts: string[] = [];
  if (item.width && item.width > 0) {
    parts.push(`${item.width} ${formatShortUnit(item.widthUnit)}`);
  }
  if (item.height && item.height > 0) {
    const extra = item.add6Inch ? ' +6"' : "";
    parts.push(`${item.height} ${formatShortUnit(item.heightUnit)}${extra}`);
  }
  return parts.join(" × ");
}
