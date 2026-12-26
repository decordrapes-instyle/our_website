import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  ChevronLeft,
  Copy,
  Home,
  Lock,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import toast from "react-hot-toast";
import { database, onValue, ref } from "../../config/firebase";
import type { OrderRequest, OrderRequestStatus } from "../../types/proposal";
import TabHeader from "./TabHeader";

export type Product = Record<string, string | number | undefined>;
export type Category = {
  products?: Record<string, Product>;
  imageUrl?: string;
  lastUpdated?: number;
};

export const BRAND_LOGO_URL =
  "https://res.cloudinary.com/dmiwq3l2s/image/upload/v1764768203/vfw82jmca7zl5p86czhy.png";

export const ADMIN_CONTACT = {
  name: "Portal admin | Pankaj",
  phone: "+91 98459 18992",
  email: "contact@decordrapesinstyle.com",
  whatsapp: "919842918992",
};

export const ORDER_STATUS_META: Record<
  OrderRequestStatus,
  { label: string; className: string; dot: string; note: string }
> = {
  "not-reviewed": {
    label: "Not reviewed",
    className:
      "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300",
    dot: "bg-slate-400",
    note: "We have received your request.",
  },
  viewed: {
    label: "Viewed",
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    dot: "bg-amber-500",
    note: "Our team is checking your measurements.",
  },
  "quote-prepared": {
    label: "Quote prepared",
    className:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
    dot: "bg-indigo-500",
    note: "Your quotation is ready to view.",
  },
  prepared: {
    label: "Prepared",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    dot: "bg-emerald-500",
    note: "Your order has been prepared.",
  },
};

export const formatDate = (value?: number) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

export const formatShortDate = (value?: number) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
    : "—";

export const getQuotationNumber = (request: OrderRequest) =>
  request.quotationNumber || request.quoteNumber || null;

export const useSwipeToClose = (onClose: () => void) => {
  const startY = React.useRef<number | null>(null);
  return {
    onTouchStart: (event: React.TouchEvent) => {
      startY.current = event.touches[0]?.clientY ?? null;
    },
    onTouchEnd: (event: React.TouchEvent) => {
      const endY = event.changedTouches[0]?.clientY;
      if (
        startY.current !== null &&
        endY !== undefined &&
        endY - startY.current > 90
      ) {
        onClose();
      }
      startY.current = null;
    },
  };
};

export const BrandLogo = () => {
  const [broken, setBroken] = useState(false);
  if (broken) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-[11px] font-bold text-white">
        DD
      </span>
    );
  }
  return (
    <img
      src={BRAND_LOGO_URL}
      onError={() => setBroken(true)}
      alt="Decor Drapes Instyle"
      className="h-8 w-8 shrink-0 object-contain"
    />
  );
};

export const Chip = ({
  icon: Icon,
  text,
}: {
  icon?: React.ElementType;
  text: string;
}) => (
  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
    {Icon && <Icon className="h-3 w-3" />}
    {text}
  </span>
);

export const EmptyState = ({ text }: { text: string }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-400">
    {text}
  </div>
);

export const AdminContactCard = ({
  userName,
  company,
}: {
  userName?: string;
  company?: string;
}) => {
  const [contact, setContact] = useState(ADMIN_CONTACT);
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(
    () =>
      onValue(
        ref(database, "settings/adminContact"),
        (snap) => {
          const v = snap.val();
          if (v) setContact({ ...ADMIN_CONTACT, ...v });
        },
        () => {}
      ),
    []
  );

  const copy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      toast.error("Couldn't copy. Select the text instead.");
    }
  };

  const who = `${userName?.trim() || "a customer"}${
    company?.trim() ? ` from ${company.trim()}` : ""
  }`;
  const message = `Hi, this is ${who}. Please review my portal account and enable viewer access.`;
  const rows = [
    {
      key: "phone",
      icon: Phone,
      label: "Call",
      value: contact.phone,
      href: `tel:${contact.phone.replace(/\s/g, "")}`,
    },
    {
      key: "whatsapp",
      icon: MessageCircle,
      label: "WhatsApp",
      value: `+${contact.whatsapp}`,
      href: `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(message)}`,
    },
    {
      key: "email",
      icon: Mail,
      label: "Email",
      value: contact.email,
      href: `mailto:${contact.email}?subject=${encodeURIComponent(
        "Portal access request"
      )}&body=${encodeURIComponent(message)}`,
    },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <p className="border-b border-slate-100 px-4 py-2.5 text-xs font-bold dark:border-neutral-800">
        {contact.name}
      </p>
      {rows.map((row) => (
        <div
          key={row.key}
          className="group flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0 dark:border-neutral-800"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition group-hover:bg-slate-900 group-hover:text-white dark:bg-neutral-800 dark:group-hover:bg-white dark:group-hover:text-slate-900">
            <row.icon className="h-4 w-4" />
          </span>
          <a
            href={row.href}
            target={row.key === "whatsapp" ? "_blank" : undefined}
            rel="noreferrer"
            className="min-w-0 flex-1"
          >
            <span className="block text-[11px] text-slate-400">{row.label}</span>
            <span className="block truncate text-sm font-semibold">
              {row.value}
            </span>
          </a>
          <button
            type="button"
            onClick={() =>
              copy(row.key, row.key === "whatsapp" ? contact.whatsapp : row.value)
            }
            aria-label={`Copy ${row.label}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800"
          >
            {copied === row.key ? (
              <Check className="pop h-4 w-4 text-emerald-500" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>
      ))}
    </div>
  );
};

export const AccessRestricted = ({
  feature,
  hasCompany,
  company,
  userName,
  onAddCompany,
  onGoProfile,
}: {
  feature: string;
  hasCompany: boolean;
  company?: string;
  userName?: string;
  onAddCompany: () => void;
  onGoProfile: () => void;
}) => (
  <div className="space-y-6">
    <TabHeader eyebrow="" title={feature} onBack={onGoProfile} />
    <div className="grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
      <section className="flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-neutral-800 dark:bg-neutral-900">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">
          <Lock className="h-5 w-5" />
        </span>
        <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          Partner workspace required
        </h2>
        <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-500 dark:text-neutral-400">
          {hasCompany ? (
            <>
              We&apos;ve received{" "}
              <span className="font-semibold text-slate-700 dark:text-neutral-200">
                {company}
              </span>
              . {feature} unlocks automatically once our team verifies your trade
              account.
            </>
          ) : (
            `${feature} is reserved for verified interior designers, architects, and dealers.`
          )}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onGoProfile}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-neutral-900"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Back to profile
          </button>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold transition hover:bg-slate-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            <Home className="h-3.5 w-3.5 text-slate-500" />
            Website
          </Link>
          <button
            type="button"
            onClick={onAddCompany}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
          >
            {hasCompany
              ? "Update business details →"
              : "Request partner access →"}
          </button>
        </div>
      </section>
      <div className="space-y-2">
        <p className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Partner support
        </p>
        <AdminContactCard userName={userName} company={company} />
      </div>
    </div>
  </div>
);

export const AccessSkeleton = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Checking your access">
    <div className="skeleton h-14 rounded-xl" />
    <div className="grid gap-4 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="skeleton h-36 rounded-2xl" />
      ))}
    </div>
  </div>
);
