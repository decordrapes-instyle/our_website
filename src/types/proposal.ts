import type { User as UserType } from "./index";

export type PortalTab =
  | "home"
  | "pricelist"
  | "quotations"
  | "proposals"
  | "warranty"
  | "profile";

export type ProfileSection = "list" | "personal" | "company" | "settings";

export type ProfileUser = UserType & {
  gst?: string;
  role?: string;
  uid?: string;
  id?: string;
};

export type ProfileForm = {
  displayName: string;
  phone: string;
  address: string;
  company: string;
  gst: string;
  bio: string;
};

export type PricelistProduct = Record<string, string | number | undefined>;
export type PricelistCategory = {
  products?: Record<string, PricelistProduct>;
  imageUrl?: string;
  lastUpdated?: number;
};

export const LENGTH_UNITS = ["inch", "cm", "feet", "meter"] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];

export type OrderRequestStatus =
  | "not-reviewed"
  | "viewed"
  | "quote-prepared"
  | "prepared";

export type PelmetOption =
  | "not-required"
  | "with-pelmet"
  | "without-pelmet"
  | "motorized";

export type Direction = "left" | "right";

export type InventoryProduct = { productId: string; productName: string };
export type InventoryMap = Record<string, InventoryProduct[]>;

export interface OrderRequestItem {
  label?: string;
  qty?: number;
  height?: number;
  heightUnit?: LengthUnit;
  width?: number;
  widthUnit?: LengthUnit;
  fabricCode?: string;
  fabricProductId?: string;
  fabricProductName?: string;
  pelmet?: PelmetOption;
  direction?: Direction;
}

export interface OrderRequest {
  id?: string;
  items: OrderRequestItem[];
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    address?: string;
    company?: string;
  };
  status: OrderRequestStatus;
  quotationNumber?: string;
  quoteNumber?: string;
  createdAt: number;
}

export interface QuotationItemProduct {
  id?: string;
  productCode?: string;
  productName?: string;
  productCategory?: string;
  unit?: string;
  gst?: number;
  addons?: Array<{ id: string; name: string; price?: number }>;
}

export interface QuotationItem {
  id?: string;
  product?: QuotationItemProduct;
  qty?: number;
  width?: number;
  widthUnit?: string;
  height?: number;
  heightUnit?: string;
  add6Inch?: boolean;
  sqft?: number;
  runningFeet?: number;
  rft?: number;
  pcs?: number;
  kgs?: number;
  meter?: number;
  foot?: number;
  amount?: number;
  price?: number;
  selectedAddons?: string[];
}

export interface Quotation {
  quotationNumber: string;
  customer?: {
    name?: string;
    email?: string;
    phone?: string;
    mobile?: string;
    address?: string;
    gstin?: string;
    logo?: string;
  };
  company?: {
    companyName?: string;
    companyAddress?: string;
    companyEmail?: string;
    companyPhone?: string;
    companyGSTIN?: string;
    companyLogo?: string;
    companyLogoSquare?: string;
  };
  grandTotal: number;
  taxAmount?: number;
  createdAt: number;
  updatedAt?: number;
  status: string;
  items?: QuotationItem[];
}

export type QuotationStatusGroup =
  | "pending"
  | "confirmed"
  | "cancelled"
  | "rejected";

/* ------------------------------------------------------------------ */
/* Proposal / Quotation Forwarding                                     */
/* ------------------------------------------------------------------ */

export type ProposalTemplateId = "editorial" | "studio";

export type ProposalStatus =
  | "draft"
  | "sent"
  | "accepted"
  | "rejected"
  | "cancelled";

export interface ProposalBranding {
  businessName: string;
  tagline: string;
  logoUrl: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  gstin: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifsc: string;
  upiId: string;
  defaultPrefix: string;
  defaultValidityDays: number;
  defaultTemplate: ProposalTemplateId;
  accentColor: string;
  defaultNotes: string;
  defaultTerms: string[];
  showPaymentQr: boolean;
  showSignatureBlock: boolean;
  showDimensions?: boolean;
  showGstColumn?: boolean;
  showAmountInWords?: boolean;
  hideBusinessNameInHeader?: boolean;
  updatedAt?: number;
}

export interface ProposalClient {
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  gstin: string;
}

export interface ProposalItem {
  id: string;
  productName: string;
  productCategory: string;
  productCode: string;
  unit: string;
  width?: number;
  widthUnit?: string;
  height?: number;
  heightUnit?: string;
  add6Inch?: boolean;
  sqft?: number;
  runningFeet?: number;
  qty: number;
  /** Exact multiplier linking unit price -> line subtotal (preserves source min-sqft/unit rules). */
  billingFactor: number;
  costPrice: number;
  sellingPrice: number;
  gstRate: number;
  notes?: string;
}

export interface ProposalOptions {
  showDimensions: boolean;
  showGstColumn: boolean;
  showPaymentDetails: boolean;
  showPaymentQr: boolean;
  showAmountInWords: boolean;
  showSignatureBlock: boolean;
  accentColor: string;
}

export interface Proposal {
  id: string;
  proposalNumber: string;
  sourceQuotationNumber?: string;
  status: ProposalStatus;
  templateId: ProposalTemplateId;
  sender: ProposalBranding;
  client: ProposalClient;
  items: ProposalItem[];
  discountAmount: number;
  subTotal: number;
  taxAmount: number;
  grandTotal: number;
  validDays: number;
  notes: string;
  terms: string[];
  options: ProposalOptions;
  createdAt: number;
  updatedAt: number;
  forwardedAt?: number;
}

export interface ProposalTotals {
  costTotal: number;
  subTotal: number;
  discountAmount: number;
  taxableTotal: number;
  taxAmount: number;
  grandTotal: number;
  profitAmount: number;
  marginPercent: number;
}
