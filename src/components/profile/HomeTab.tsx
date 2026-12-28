import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BellOff,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  FileText,
  History,
  Loader2,
  Moon,
  MoreHorizontal,
  Plus,
  Send,
  ShieldCheck,
  Sun,
  Tag,
  User,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import type { OrderRequest, ProfileUser, Quotation } from "../../types/proposal";
import type { WarrantyRecord } from "../../types/warranty";
import {
  type BrowserNotificationPermission,
  getNotificationPermission,
  isDesktopAlertsEnabled,
  PORTAL_NOTIF_STATE_EVENT,
  requestBrowserNotificationPermission,
  setDesktopAlertsEnabled,
  showBrowserNotification,
} from "../../utils/browserNotifications";
import {
  formatINR,
  getQuotationStatusGroup,
  QUOTATION_STATUS_META,
} from "../../utils/proposalMath";
import {
  getWarrantyKey,
  getWarrantyStatusSummary,
} from "../../utils/warrantyLookup";
import WarrantyCertificateCard from "./WarrantyCertificateCard";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  formatShortDate,
  getQuotationNumber,
  ORDER_STATUS_META,
} from "./portalShared";

function summarizeRequestItems(req: OrderRequest): string {
  const items = req.items || [];
  if (!items.length) return "Empty request";
  const labels = Array.from(
    new Set(
      items
        .map((item) =>
          (item.label || item.fabricProductName || item.fabricCode || "").trim()
        )
        .filter(Boolean)
    )
  );
  if (!labels.length) {
    return `${items.length} item${items.length === 1 ? "" : "s"}`;
  }
  const preview = labels.slice(0, 2).join(", ");
  const extra = labels.length - 2;
  return extra > 0 ? `${preview} +${extra}` : preview;
}

export const HomeTab = ({
  user,
  restricted = false,
  warranties = [],
  warrantiesLoading = false,
  quotations,
  forwardedSet,
  proposalsCount,
  brandingStatus,
  orderRequests,
  unreadCount,
  theme,
  setTheme,
  onNewOrder,
  onViewAllRequests,
  onOpenRequest,
  onOpenQuotation,
  onOpenNotifications,
  onOpenWarranty,
  onOpenProfile,
  onOpenSettings,
  onOpenProposals,
  onOpenPricelist,
  onOpenHistory,
}: {
  user: ProfileUser;
  restricted?: boolean;
  warranties?: WarrantyRecord[];
  warrantiesLoading?: boolean;
  quotations: Quotation[];
  forwardedSet: Set<string>;
  proposalsCount: number;
  brandingStatus: { percent: number; isComplete: boolean; missing: string[] };
  orderRequests: OrderRequest[];
  unreadCount: number;
  theme: "light" | "dark";
  setTheme: (value: "light" | "dark") => void;
  onNewOrder: () => void;
  onViewAllRequests: () => void;
  onOpenRequest: (id?: string) => void;
  onOpenQuotation: (quotationNumber: string) => void;
  onOpenNotifications: () => void;
  onOpenWarranty: (warrantyId?: string) => void;
  onOpenProfile: () => void;
  onOpenSettings: () => void;
  onOpenProposals: () => void;
  onOpenPricelist: () => void;
  onOpenHistory: () => void;
}) => {
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [notifPromptDismissed, setNotifPromptDismissed] = useState(false);
  const [notifPermission, setNotifPermission] =
    useState<BrowserNotificationPermission>(() => getNotificationPermission());
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() =>
    isDesktopAlertsEnabled()
  );
  const [notifRequesting, setNotifRequesting] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const syncNotifState = () => {
      setNotifPermission(getNotificationPermission());
      setNotifEnabled(isDesktopAlertsEnabled());
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncNotifState();
    };
    window.addEventListener(PORTAL_NOTIF_STATE_EVENT, syncNotifState);
    window.addEventListener("storage", syncNotifState);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(PORTAL_NOTIF_STATE_EVENT, syncNotifState);
      window.removeEventListener("storage", syncNotifState);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleEnableNotifications = async () => {
    setNotifRequesting(true);
    try {
      const next = await requestBrowserNotificationPermission();
      setNotifPermission(next);
      if (next === "granted") {
        setNotifEnabled(true);
        toast.success("Notifications turned on");
        void showBrowserNotification({
          title: "Notifications enabled",
          body: restricted
            ? "You'll be alerted for warranty updates and important portal notices."
            : "You'll be alerted for price list updates, new quotations, and order status changes.",
          tag: "portal-notif-enabled",
          routePath: "/profile",
        });
      } else if (next === "denied") {
        toast.error("Notifications blocked in your browser settings");
      }
    } finally {
      setNotifRequesting(false);
    }
  };

  const handleResumeNotifications = () => {
    setDesktopAlertsEnabled(true);
    setNotifEnabled(true);
    toast.success("Notifications resumed");
  };

  const showNotifPrompt =
    !notifPromptDismissed &&
    (notifPermission === "default" ||
      notifPermission === "denied" ||
      (notifPermission === "granted" && !notifEnabled));

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const firstName =
    user.displayName?.trim().split(/\s+/)[0] || user.displayName || "there";

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
    []
  );

  const openRequestsCount = orderRequests.filter(
    (r) => r.status !== "prepared"
  ).length;
  const unreviewedCount = orderRequests.filter(
    (r) => r.status === "not-reviewed"
  ).length;
  const totalQuoteValue = quotations.reduce(
    (sum, q) => sum + Number(q.grandTotal || 0),
    0
  );
  const pendingQuotesCount = quotations.filter(
    (q) => getQuotationStatusGroup(q.status) === "pending"
  ).length;
  const confirmedQuotesCount = quotations.filter(
    (q) => getQuotationStatusGroup(q.status) === "confirmed"
  ).length;

  const recentQuotations = quotations.slice(0, 5);
  const recentRequests = orderRequests.slice(0, 5);
  const activeWarrantiesCount = warranties.filter(
    (w) => getWarrantyStatusSummary(w).tone !== "expired"
  ).length;

  const warrantySection = (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Warranty certificates
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
            {warranties.length > 0
              ? `${activeWarrantiesCount} active of ${warranties.length} linked certificate${warranties.length === 1 ? "" : "s"}.`
              : "View or link your official product guarantee."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenWarranty()}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-slate-900 dark:text-neutral-300 dark:hover:text-white"
        >
          {warranties.length > 0 ? "Manage" : "Link certificate"}
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      {warrantiesLoading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="skeleton h-40 rounded-[22px] border border-slate-200/80 dark:border-neutral-800"
            />
          ))}
        </div>
      ) : warranties.length === 0 ? (
        <button
          type="button"
          onClick={() => onOpenWarranty()}
          className={`flex w-full items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-white px-5 text-left transition hover:border-slate-400 hover:bg-slate-50/70 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-neutral-600 dark:hover:bg-neutral-800/40 ${
            restricted ? "py-6" : "py-4"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                No certificates linked yet
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Enter your warranty or order number to keep your certificate handy.
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {warranties.slice(0, 6).map((w) => {
            const key = getWarrantyKey(w);
            return (
              <WarrantyCertificateCard
                key={key}
                warranty={w}
                onClick={() => onOpenWarranty(key)}
              />
            );
          })}
        </div>
      )}
    </section>
  );

  return (
    <div className="space-y-6">
      {/* Flat minimal desktop header; crisp mobile app-bar */}
      <header
        className={`app-header-sticky app-bleed rounded-b-2xl px-5 py-3.5 transition-colors duration-200 sm:px-7 sm:py-4 md:rounded-none md:border-b md:border-slate-200/80 md:bg-[#f7f9fb]/95 md:px-0 md:py-5 md:shadow-none md:backdrop-blur-md dark:md:border-neutral-800 dark:md:bg-neutral-950/95 ${
          isScrolled
            ? "bg-white/95 shadow-xs backdrop-blur-xl dark:bg-neutral-900/95 md:shadow-none"
            : "bg-transparent shadow-none"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {user.profileImage ? (
              <img
                src={user.profileImage}
                alt="Profile"
                className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200 md:hidden dark:ring-neutral-700"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 md:hidden dark:bg-neutral-800">
                <User className="h-5 w-5 text-slate-500" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-400 md:hidden">
                Hi,
              </p>
              <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900 sm:text-xl md:text-[22px] dark:text-white">
                <span className="hidden md:inline">Good to see you, </span>
                {firstName}
              </h1>
              <p className="mt-0.5 hidden text-xs text-slate-500 md:block dark:text-neutral-400">
                {todayLabel} · {restricted ? "Customer account" : "Partner dashboard"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Desktop unread pill (quiet when 0) */}
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 md:inline-flex dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <Bell className="h-3.5 w-3.5 text-slate-500" />
                <span className="tabular-nums">{unreadCount}</span>
                <span>unread</span>
              </button>
            )}

            {restricted ? (
              <button
                type="button"
                onClick={() => onOpenWarranty()}
                className="hidden h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 md:inline-flex dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Link certificate</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onNewOrder}
                className="hidden h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 md:inline-flex dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New request</span>
              </button>
            )}

            {/* Mobile controls */}
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-95 hover:bg-slate-50 md:hidden dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-neutral-900">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="More menu"
                  className="flex h-10 w-10 touch-manipulation items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition active:scale-95 hover:bg-slate-50 md:hidden dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 rounded-2xl p-1.5">
                <DropdownMenuItem
                  onClick={onOpenProfile}
                  className="gap-2.5 rounded-xl py-2"
                >
                  <CircleUserRound className="h-4 w-4 text-slate-500" />
                  <span className="text-xs font-medium">Profile</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  className="gap-2.5 rounded-xl py-2"
                >
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4 text-slate-500" />
                  ) : (
                    <Moon className="h-4 w-4 text-slate-500" />
                  )}
                  <span className="text-xs font-medium">
                    {theme === "dark" ? "Light mode" : "Dark mode"}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="gap-2.5 rounded-xl py-2">
                  <Link to="/">
                    <ArrowLeft className="h-4 w-4 text-slate-400" />
                    <span className="text-xs font-medium">Back to website</span>
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Attention stack: compact notification enabler + quiet branding line */}
      {(showNotifPrompt || (!restricted && !brandingStatus.isComplete && !noticeDismissed)) && (
        <div className="space-y-2">
          {showNotifPrompt && (
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
                  {notifPermission === "granted" ? (
                    <BellOff className="h-4 w-4" />
                  ) : (
                    <Bell className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    {notifPermission === "granted"
                      ? "Notifications are paused"
                      : notifPermission === "denied"
                      ? "Notifications are blocked"
                      : "Never miss a portal update"}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-neutral-400">
                    {notifPermission === "granted"
                      ? restricted
                        ? "Resume alerts for warranty updates and portal notices."
                        : "Resume alerts for price list updates, new quotations, and status changes."
                      : notifPermission === "denied"
                      ? restricted
                        ? "Allow notifications in browser site settings for warranty alerts."
                        : "Allow notifications in browser site settings for price list and quotation alerts."
                      : restricted
                      ? "Allow browser notifications for warranty updates and portal notices."
                      : "Allow browser notifications for price list changes, new quotations, and order updates."}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                {notifPermission === "default" && (
                  <button
                    type="button"
                    disabled={notifRequesting}
                    onClick={handleEnableNotifications}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    {notifRequesting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    Allow notifications
                  </button>
                )}
                {notifPermission === "granted" && !notifEnabled && (
                  <button
                    type="button"
                    onClick={handleResumeNotifications}
                    className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifPromptDismissed(true)}
                  aria-label="Dismiss notification prompt"
                  className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {!restricted && !brandingStatus.isComplete && !noticeDismissed && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-slate-50/90 px-4 py-2.5 text-xs dark:border-neutral-800/80 dark:bg-neutral-900/60">
              <p className="min-w-0 truncate text-slate-600 dark:text-neutral-300">
                <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-slate-400 align-middle dark:bg-neutral-500" />
                Sending quotes to clients? Add your logo &amp; details once ({brandingStatus.percent}% complete).
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="whitespace-nowrap font-semibold text-slate-900 underline-offset-4 hover:underline dark:text-white"
                >
                  Add details
                </button>
                <button
                  type="button"
                  onClick={() => setNoticeDismissed(true)}
                  aria-label="Dismiss"
                  className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Partner Dashboard */}
      {!restricted ? (
        <>
          {/* KPI strip */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              icon={ClipboardList}
              label="Open requests"
              value={String(openRequestsCount)}
              meta={
                unreviewedCount > 0
                  ? `${unreviewedCount} waiting review`
                  : `${orderRequests.length} total`
              }
              onClick={onViewAllRequests}
            />
            <MetricCard
              icon={FileText}
              label="Quotations"
              value={String(quotations.length)}
              meta={
                totalQuoteValue > 0
                  ? `${formatINR(totalQuoteValue, 0)} total`
                  : "No quotes yet"
              }
              onClick={onOpenHistory}
            />
            <MetricCard
              icon={Send}
              label="Proposals"
              value={String(proposalsCount)}
              meta={
                forwardedSet.size > 0
                  ? `${forwardedSet.size} forwarded`
                  : "Client quotes"
              }
              onClick={onOpenProposals}
            />
            <MetricCard
              icon={ShieldCheck}
              label="Warranties"
              value={warrantiesLoading ? "—" : String(warranties.length)}
              meta={
                warrantiesLoading
                  ? "Checking…"
                  : warranties.length > 0
                  ? `${activeWarrantiesCount} active`
                  : "Link certificate"
              }
              onClick={() => onOpenWarranty()}
            />
          </section>

          {/* Compact quick actions strip (desktop + mobile) */}
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <QuickAction
              icon={Plus}
              label="New request"
              hint="Send measurements"
              primary
              onClick={onNewOrder}
            />
            <QuickAction
              icon={Tag}
              label="Price list"
              hint="Live dealer rates"
              onClick={onOpenPricelist}
            />
            <QuickAction
              icon={Send}
              label="Proposals"
              hint="Forward with branding"
              className="hidden sm:flex"
              onClick={onOpenProposals}
            />
            <QuickAction
              icon={History}
              label="Quotations"
              hint="View past quotes"
              className="flex sm:hidden"
              onClick={onOpenHistory}
            />
            <QuickAction
              icon={ShieldCheck}
              label="Warranties"
              hint="Link or download"
              onClick={() => onOpenWarranty()}
            />
          </section>

          {/* Primary 2-column workspace feed */}
          <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
            {/* Recent Quotations */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-neutral-800">
                <div className="flex min-w-0 items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Recent quotations
                  </h2>
                  {quotations.length > 0 && (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                      {quotations.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
                >
                  View all
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {(pendingQuotesCount > 0 || confirmedQuotesCount > 0) && (
                <div className="flex items-center gap-3 border-b border-slate-100/80 bg-slate-50/50 px-5 py-2 text-[11px] text-slate-500 dark:border-neutral-800/70 dark:bg-neutral-950/40 dark:text-neutral-400">
                  {pendingQuotesCount > 0 && (
                    <span className="tabular-nums">
                      {pendingQuotesCount} pending
                    </span>
                  )}
                  {pendingQuotesCount > 0 && confirmedQuotesCount > 0 && (
                    <span aria-hidden="true">·</span>
                  )}
                  {confirmedQuotesCount > 0 && (
                    <span className="tabular-nums">
                      {confirmedQuotesCount} confirmed
                    </span>
                  )}
                </div>
              )}

              {recentQuotations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-neutral-800 dark:text-neutral-500">
                    <FileText className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-neutral-200">
                    No quotations yet
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400 dark:text-neutral-500">
                    Once your measurement request is priced, the quote will appear here.
                  </p>
                  <button
                    type="button"
                    onClick={onNewOrder}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Request a quote
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {recentQuotations.map((q) => {
                    const grp = getQuotationStatusGroup(q.status);
                    const meta = QUOTATION_STATUS_META[grp];
                    const isForwarded = forwardedSet.has(q.quotationNumber);
                    const clientLabel = q.customer?.name?.trim();
                    return (
                      <button
                        key={q.quotationNumber}
                        type="button"
                        onClick={() => onOpenQuotation(q.quotationNumber)}
                        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-neutral-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-mono text-[13px] font-semibold text-slate-900 dark:text-white">
                              {q.quotationNumber}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>
                            {isForwarded && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                                Forwarded
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-neutral-500">
                            {formatShortDate(q.createdAt)} · {q.items?.length || 0}{" "}
                            item{(q.items?.length || 0) === 1 ? "" : "s"}
                            {clientLabel ? ` · ${clientLabel}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                            {formatINR(q.grandTotal, 0)}
                          </span>
                          <ChevronRight className="h-4 w-4 text-slate-300 dark:text-neutral-600" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Order Requests */}
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-neutral-800">
                <div className="flex min-w-0 items-center gap-2.5">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Order requests
                  </h2>
                  {orderRequests.length > 0 && (
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                      {orderRequests.length}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onViewAllRequests}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
                >
                  See all
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>

              {openRequestsCount > 0 && (
                <div className="flex items-center gap-3 border-b border-slate-100/80 bg-slate-50/50 px-5 py-2 text-[11px] text-slate-500 dark:border-neutral-800/70 dark:bg-neutral-950/40 dark:text-neutral-400">
                  <span className="tabular-nums">
                    {openRequestsCount} open
                  </span>
                  {unreviewedCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {unreviewedCount} waiting review
                      </span>
                    </>
                  )}
                </div>
              )}

              {recentRequests.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-neutral-800 dark:text-neutral-500">
                    <ClipboardList className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-neutral-200">
                    No measurement requests
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-400 dark:text-neutral-500">
                    Submit window sizes and fabric codes to get a quote prepared quickly.
                  </p>
                  <button
                    type="button"
                    onClick={onNewOrder}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Send your first request
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {recentRequests.map((req) => {
                    const meta = ORDER_STATUS_META[req.status];
                    const quoteNo = getQuotationNumber(req);
                    const itemCount = req.items?.length || 0;
                    return (
                      <button
                        key={req.id}
                        type="button"
                        onClick={() =>
                          quoteNo
                            ? onOpenQuotation(quoteNo)
                            : onOpenRequest(req.id)
                        }
                        className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-neutral-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {summarizeRequestItems(req)}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${meta?.className}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta?.dot}`}
                              />
                              {meta?.label || req.status}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-neutral-500">
                            {formatShortDate(req.createdAt)} · {itemCount} item
                            {itemCount === 1 ? "" : "s"}
                            {quoteNo ? ` · Linked to ${quoteNo}` : ""}
                          </p>
                        </div>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-neutral-600" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Partner warranty cards cleanly below the primary feed */}
          {warrantySection}
        </>
      ) : (
        /* Normal customer Home: calm warranty-first layout */
        <div className="space-y-6">
          {warrantySection}

          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-neutral-900">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Need help with a product or account?
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                Update your contact details in Profile or reach our Mission Road team anytime.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onOpenProfile}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
              >
                <CircleUserRound className="h-3.5 w-3.5" />
                Profile
              </button>
              <Link
                to="/contact"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                Contact us
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

const MetricCard = ({
  icon: Icon,
  label,
  value,
  meta,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  meta: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 text-left transition-colors hover:border-slate-300 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700"
  >
    <div className="flex w-full items-start justify-between gap-2">
      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
        {label}
      </p>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 transition-colors group-hover:bg-slate-900 group-hover:text-white dark:bg-neutral-800 dark:text-neutral-400 dark:group-hover:bg-white dark:group-hover:text-neutral-900">
        <Icon className="h-3.5 w-3.5" />
      </span>
    </div>
    <div className="mt-2 flex items-baseline justify-between gap-2">
      <p className="text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
        {value}
      </p>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-slate-600 dark:text-neutral-600 dark:group-hover:text-neutral-300" />
    </div>
    <p className="mt-1 truncate text-[11px] text-slate-400 group-hover:text-slate-600 dark:text-neutral-500 dark:group-hover:text-neutral-300">
      {meta}
    </p>
  </button>
);

const QuickAction = ({
  icon: Icon,
  label,
  hint,
  primary = false,
  className = "flex",
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  hint: string;
  primary?: boolean;
  className?: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`group items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
      primary
        ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800 dark:border-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
        : "border-slate-200/80 bg-white text-slate-900 hover:border-slate-300 hover:bg-slate-50/70 dark:border-neutral-800 dark:bg-neutral-900 dark:text-white dark:hover:border-neutral-700"
    } ${className}`}
  >
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
        primary
          ? "bg-white/15 text-white dark:bg-neutral-900/10 dark:text-neutral-900"
          : "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
      }`}
    >
      <Icon className="h-4 w-4" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-xs font-semibold">{label}</span>
      <span
        className={`block truncate text-[10px] ${
          primary
            ? "text-white/75 dark:text-neutral-600"
            : "text-slate-400 dark:text-neutral-500"
        }`}
      >
        {hint}
      </span>
    </span>
  </button>
);

export default HomeTab;
