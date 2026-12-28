import React, { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Info,
  Megaphone,
  Package,
  Send,
  Tag,
  Trash2,
  X,
} from "lucide-react";

export type NotificationTone =
  | "pricelist"
  | "order"
  | "quote"
  | "proposal"
  | "system"
  | "announcement";

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: number;
  tone: NotificationTone;
  href?: string;
  onClick: () => void;
}

type FilterMode = "all" | "unread" | "read";

const formatRelative = (value?: number) => {
  if (!value) return "";
  const diff = Date.now() - value;
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
};

const TONE_STYLES: Record<
  NotificationTone,
  { icon: React.ElementType; wrapClass: string; badgeLabel: string }
> = {
  pricelist: {
    icon: Tag,
    wrapClass:
      "bg-teal-50 text-teal-700 ring-1 ring-inset ring-teal-200/70 dark:bg-teal-950/40 dark:text-teal-300 dark:ring-teal-900/50",
    badgeLabel: "Price list",
  },
  order: {
    icon: Package,
    wrapClass:
      "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70 dark:bg-amber-950/40 dark:text-amber-300 dark:ring-amber-900/50",
    badgeLabel: "Request",
  },
  quote: {
    icon: FileText,
    wrapClass:
      "bg-indigo-50 text-indigo-600 ring-1 ring-inset ring-indigo-200/70 dark:bg-indigo-950/40 dark:text-indigo-300 dark:ring-indigo-900/50",
    badgeLabel: "Quotation",
  },
  proposal: {
    icon: Send,
    wrapClass:
      "bg-sky-50 text-sky-600 ring-1 ring-inset ring-sky-200/70 dark:bg-sky-950/40 dark:text-sky-300 dark:ring-sky-900/50",
    badgeLabel: "Proposal",
  },
  system: {
    icon: Info,
    wrapClass:
      "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200/80 dark:bg-neutral-800 dark:text-neutral-200 dark:ring-neutral-700",
    badgeLabel: "Tip",
  },
  announcement: {
    icon: Megaphone,
    wrapClass:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:ring-emerald-900/50",
    badgeLabel: "News",
  },
};

export const NotificationsPanel: React.FC<{
  unread: NotificationItem[];
  read: NotificationItem[];
  onOpenItem: (item: NotificationItem) => void;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearRead: () => void;
  onClose: () => void;
}> = ({
  unread,
  read,
  onOpenItem,
  onMarkRead,
  onMarkAllRead,
  onClearRead,
  onClose,
}) => {
  const startY = useRef<number | null>(null);
  const [filter, setFilter] = useState<FilterMode>("all");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const unreadSet = new Set(unread.map((i) => i.id));
  const all = [...unread, ...read].sort((a, b) => b.time - a.time);
  const items =
    filter === "unread" ? unread : filter === "read" ? read : all;

  const tabs: Array<{ key: FilterMode; label: string; count: number }> = [
    { key: "all", label: "All", count: all.length },
    { key: "unread", label: "New", count: unread.length },
    { key: "read", label: "Earlier", count: read.length },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/20 backdrop-blur-[2px] transition-opacity"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Activity and updates"
    >
      <div
        className="app-overlay-top absolute right-3 w-[min(94vw,410px)] touch-pan-y overflow-hidden rounded-[26px] bg-white/95 shadow-[0_24px_64px_-18px_rgba(15,23,42,0.3)] ring-1 ring-slate-900/[0.06] backdrop-blur-2xl dark:bg-neutral-900/95 dark:shadow-[0_28px_68px_-20px_rgba(0,0,0,0.85)] dark:ring-white/[0.08] md:left-[264px] md:right-auto md:top-5"
        style={{ animation: "sheet-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both" }}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={(event) => {
          startY.current = event.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(event) => {
          const endY = event.changedTouches[0]?.clientY;
          if (
            startY.current !== null &&
            endY !== undefined &&
            endY - startY.current > 80
          ) {
            onClose();
          }
          startY.current = null;
        }}
      >
        {/* Warm soft header */}
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
                Updates
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {unread.length
                  ? `${unread.length} unread update${unread.length === 1 ? "" : "s"}`
                  : "You're all caught up"}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {unread.length > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-200/80 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark all</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close updates"
              className="flex h-8 w-8 touch-manipulation items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Soft pill segmented tabs */}
        <div className="flex items-center justify-between gap-2 px-4 pb-3">
          <div className="inline-flex items-center gap-0.5 rounded-full bg-slate-100/90 p-1 dark:bg-neutral-800/80">
            {tabs.map((t) => {
              const active = filter === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
                    active
                      ? "bg-white text-slate-900 shadow-xs dark:bg-neutral-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-neutral-400 dark:hover:text-neutral-200"
                  }`}
                >
                  <span>{t.label}</span>
                  <span
                    className={`text-[10px] tabular-nums ${
                      active
                        ? "text-slate-500 dark:text-neutral-300"
                        : "text-slate-400 dark:text-neutral-500"
                    }`}
                  >
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {read.length > 0 && filter !== "unread" && (
            <button
              type="button"
              onClick={onClearRead}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30 dark:hover:text-rose-400"
              title="Clear earlier updates"
            >
              <Trash2 className="h-3 w-3" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Soft rounded list items */}
        {items.length ? (
          <div className="max-h-[60vh] space-y-1.5 overflow-y-auto px-3 pb-3">
            {items.map((item) => {
              const isUnread = unreadSet.has(item.id);
              const style = TONE_STYLES[item.tone];
              const Icon = style.icon;
              return (
                <div
                  key={item.id}
                  className={`group flex items-stretch overflow-hidden rounded-2xl transition-colors ${
                    isUnread
                      ? "bg-slate-50/90 ring-1 ring-inset ring-slate-200/70 dark:bg-neutral-800/55 dark:ring-neutral-700/60"
                      : "bg-transparent hover:bg-slate-50/80 dark:hover:bg-neutral-800/35"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    className="flex min-w-0 flex-1 touch-manipulation items-start gap-3 px-3.5 py-3 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${style.wrapClass}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-xs ${
                            isUnread
                              ? "font-bold text-slate-900 dark:text-white"
                              : "font-medium text-slate-600 dark:text-neutral-300"
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                          {item.href && <ExternalLink className="h-3 w-3" />}
                          {item.time > 0 && formatRelative(item.time)}
                        </span>
                      </span>
                      <span className="mt-0.5 block line-clamp-2 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-400">
                        {item.detail}
                      </span>
                    </span>
                  </button>
                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(item.id)}
                      aria-label="Mark as read"
                      title="Mark as read"
                      className="my-2 mr-2 flex h-7 w-7 shrink-0 items-center justify-center self-center rounded-full text-slate-400 transition hover:bg-white hover:text-emerald-600 hover:shadow-xs dark:hover:bg-neutral-700 dark:hover:text-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2.5 px-8 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-neutral-800 dark:text-neutral-500">
              <BellOff className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-700 dark:text-neutral-200">
                {filter === "unread"
                  ? "No new updates"
                  : filter === "read"
                  ? "Nothing here yet"
                  : "All quiet for now"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400 dark:text-neutral-500">
                We&apos;ll show price list changes, quotation updates, status changes, and messages here.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NotificationsPanel;
