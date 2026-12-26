import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChevronRight,
  CircleUserRound,
  History,
  Moon,
  MoreHorizontal,
  Plus,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  User,
  X,
} from "lucide-react";
import type { OrderRequest, ProfileUser, Quotation } from "../../types/proposal";
import type { WarrantyRecord } from "../../types/warranty";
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
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  formatShortDate,
  getQuotationNumber,
  ORDER_STATUS_META,
} from "./portalShared";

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
  onOpenHistory: () => void;
}) => {
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const firstName =
    user.displayName?.trim().split(/\s+/)[0] || user.displayName || "there";
  const openRequestsCount = orderRequests.filter(
    (r) => r.status !== "prepared"
  ).length;
  const totalQuoteValue = quotations.reduce(
    (sum, q) => sum + Number(q.grandTotal || 0),
    0
  );
  const recentQuotations = quotations.slice(0, 6);
  const recentRequests = orderRequests.slice(0, 6);
  const activeWarrantiesCount = warranties.filter(
    (w) => getWarrantyStatusSummary(w).tone !== "expired"
  ).length;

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
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 md:text-[22px] dark:text-white">
                <span className="hidden md:inline">Good to see you, </span>
                {firstName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!restricted && (
              <>
                <button
                  type="button"
                  onClick={onOpenProposals}
                  className="hidden h-9 items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 md:inline-flex dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Proposals</span>
                </button>
                <button
                  type="button"
                  onClick={onNewOrder}
                  className="hidden h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition hover:bg-slate-800 md:inline-flex dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New request</span>
                </button>
              </>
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
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel>Portal</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => onOpenWarranty()}>
                  <ShieldCheck />
                  Warranty certificates
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onOpenProfile}>
                  <CircleUserRound />
                  Profile
                </DropdownMenuItem>
                {!restricted && (
                  <>
                    <DropdownMenuItem onClick={onOpenSettings}>
                      <Settings />
                      Forwarding &amp; PDF
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={onOpenHistory}>
                      <History />
                      Quotation history
                    </DropdownMenuItem>
                  </>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                >
                  {theme === "dark" ? <Sun /> : <Moon />}
                  {theme === "dark" ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/">
                    <ArrowLeft />
                    Back to website
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Quiet, human single-line reminder (partner accounts only) */}
      {!restricted && !brandingStatus.isComplete && !noticeDismissed && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-4 py-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <p className="min-w-0 leading-relaxed text-slate-600 dark:text-neutral-300">
            <span className="mr-2 inline-block h-1.5 w-1.5 rounded-full bg-amber-500 align-middle" />
            Sending quotes to your own clients? Add your logo and contact details once so they go out with your name.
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
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Partner overview strip */}
      {!restricted && (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <MetricCard
              label="Open requests"
              value={String(openRequestsCount)}
              meta={`${orderRequests.length} total`}
              onClick={onViewAllRequests}
            />
            <MetricCard
              label="Quotations"
              value={String(quotations.length)}
              meta={
                totalQuoteValue > 0
                  ? formatINR(totalQuoteValue, 0)
                  : "No quotes yet"
              }
              onClick={onOpenHistory}
            />
            <MetricCard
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

          {/* Mobile quick create action */}
          <div className="flex gap-2 md:hidden">
            <button
              type="button"
              onClick={onNewOrder}
              className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition active:scale-[0.98] dark:bg-white dark:text-neutral-900"
            >
              <Plus className="h-4 w-4" />
              New request
            </button>
            <button
              type="button"
              onClick={onViewAllRequests}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition active:scale-[0.98] dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
            >
              Requests
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}

      {/* Minimal Warranty Certificates section directly on Home */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Warranty certificates
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
              {warranties.length > 0
                ? `${warranties.length} certificate${warranties.length === 1 ? "" : "s"} linked to your account.`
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1].map((i) => (
              <div
                key={i}
                className="skeleton h-28 rounded-2xl border border-slate-200/80 dark:border-neutral-800"
              />
            ))}
          </div>
        ) : warranties.length === 0 ? (
          <button
            type="button"
            onClick={() => onOpenWarranty()}
            className="flex w-full items-center justify-between gap-4 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-5 text-left transition hover:border-slate-400 hover:bg-slate-50/70 dark:border-neutral-700 dark:bg-neutral-900 dark:hover:border-neutral-600 dark:hover:bg-neutral-800/40"
          >
            <div className="flex items-center gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  No certificates linked yet
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                  Enter your warranty or order number to save it here.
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

      {/* Partner 2-column feed: Recent Quotations + Order Requests */}
      {!restricted && (
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {/* Recent Quotations */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-neutral-800">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent quotations
              </h2>
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
              >
                View all
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {recentQuotations.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-400 dark:text-neutral-500">
                Your quotations will show up here once ready.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                {recentQuotations.map((q) => {
                  const grp = getQuotationStatusGroup(q.status);
                  const meta = QUOTATION_STATUS_META[grp];
                  const isForwarded = forwardedSet.has(q.quotationNumber);
                  return (
                    <button
                      key={q.quotationNumber}
                      type="button"
                      onClick={() => onOpenQuotation(q.quotationNumber)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50/80 active:bg-slate-100/70 dark:hover:bg-neutral-800/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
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
                            <span className="text-[10px] font-medium text-sky-600 dark:text-sky-400">
                              Forwarded
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400 dark:text-neutral-500">
                          {formatShortDate(q.createdAt)} · {q.items?.length || 0}{" "}
                          item{(q.items?.length || 0) === 1 ? "" : "s"}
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
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Order requests
              </h2>
              <button
                type="button"
                onClick={onViewAllRequests}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
              >
                See all
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {recentRequests.length === 0 ? (
              <div className="px-5 py-12 text-center">
                <p className="text-xs text-slate-400 dark:text-neutral-500">
                  No measurement requests yet.
                </p>
                <button
                  type="button"
                  onClick={onNewOrder}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-900 underline-offset-4 hover:underline dark:text-white"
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
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {itemCount} item{itemCount === 1 ? "" : "s"}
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
                          {formatShortDate(req.createdAt)}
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
      )}
    </div>
  );
};

const MetricCard = ({
  label,
  value,
  meta,
  onClick,
}: {
  label: string;
  value: string;
  meta: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group rounded-xl border border-slate-200/80 bg-white px-4 py-3.5 text-left transition-colors hover:border-slate-300 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-700"
  >
    <p className="text-[11px] font-medium text-slate-400 dark:text-neutral-500">
      {label}
    </p>
    <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
      {value}
    </p>
    <p className="mt-0.5 truncate text-[11px] text-slate-500 group-hover:text-slate-700 dark:text-neutral-400 dark:group-hover:text-neutral-200">
      {meta}
    </p>
  </button>
);

export default HomeTab;
