import React, { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  Download,
  Forward,
  Loader2,
  Search,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import type {
  Proposal,
  Quotation,
  QuotationStatusGroup,
} from "../../types/proposal";
import {
  formatINR,
  getQuotationStatusGroup,
  PROPOSAL_STATUS_META,
  QUOTATION_STATUS_META,
} from "../../utils/proposalMath";
import { downloadQuotationFromTemplate } from "../../utils/quotationDownload";
import TabHeader from "./TabHeader";
import QuotationTemplatePreview from "./QuotationTemplatePreview";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

interface QuotationsTabProps {
  quotations: Quotation[];
  proposals: Proposal[];
  search: string;
  setSearch: (value: string) => void;
  selectedQuotationNumber: string | null;
  onOpenQuotation: (quotationNumber: string) => void;
  onCloseQuotation: () => void;
  onForwardQuotation: (quotation: Quotation) => void;
  onOpenProposal: (proposalId: string) => void;
  onGoHome?: () => void;
}

type HistoryFilter =
  | "all"
  | QuotationStatusGroup
  | "forwarded"
  | "not-forwarded";

const DATE_FILTERS = [
  { key: "all", label: "All time", days: null },
  { key: "7d", label: "Last 7 days", days: 7 },
  { key: "30d", label: "Last 30 days", days: 30 },
  { key: "90d", label: "Last 3 months", days: 90 },
] as const;

const FILTER_OPTIONS: Array<{ key: HistoryFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "forwarded", label: "Forwarded" },
  { key: "not-forwarded", label: "Not forwarded" },
  { key: "cancelled", label: "Cancelled" },
  { key: "rejected", label: "Rejected" },
];

const formatShortDate = (value?: number) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
    : "—";

export const QuotationsTab: React.FC<QuotationsTabProps> = ({
  quotations,
  proposals,
  search,
  setSearch,
  selectedQuotationNumber,
  onOpenQuotation,
  onCloseQuotation,
  onForwardQuotation,
  onOpenProposal,
  onGoHome,
}) => {
  const [dateFilter, setDateFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<HistoryFilter>("all");
  const [downloadingQuoteNo, setDownloadingQuoteNo] = useState<string | null>(
    null
  );
  const query = search.trim().toLowerCase();

  const handleDownloadQuotation = async (quotation: Quotation) => {
    setDownloadingQuoteNo(quotation.quotationNumber);
    try {
      await downloadQuotationFromTemplate(quotation);
      toast.success(`Downloaded ${quotation.quotationNumber}.pdf`);
    } catch (err) {
      console.error("Quotation PDF download failed:", err);
      toast.error("Could not generate quotation PDF");
    } finally {
      setDownloadingQuoteNo(null);
    }
  };

  // Map source quotationNumber -> linked proposals
  const proposalsBySource = useMemo(() => {
    const map = new Map<string, Proposal[]>();
    proposals.forEach((p) => {
      if (!p.sourceQuotationNumber) return;
      const list = map.get(p.sourceQuotationNumber) || [];
      list.push(p);
      map.set(p.sourceQuotationNumber, list);
    });
    return map;
  }, [proposals]);

  const counts = useMemo(() => {
    const c = {
      all: quotations.length,
      pending: 0,
      confirmed: 0,
      cancelled: 0,
      rejected: 0,
      forwarded: 0,
      notForwarded: 0,
    };
    quotations.forEach((q) => {
      const grp = getQuotationStatusGroup(q.status);
      c[grp] += 1;
      const linked = proposalsBySource.get(q.quotationNumber) || [];
      if (linked.length > 0) c.forwarded += 1;
      else c.notForwarded += 1;
    });
    return c;
  }, [quotations, proposalsBySource]);

  const filtered = useMemo(() => {
    const activeDate = DATE_FILTERS.find((d) => d.key === dateFilter);
    const cutoff = activeDate?.days
      ? Date.now() - activeDate.days * 86400000
      : null;

    return quotations.filter((q) => {
      if (cutoff && q.createdAt < cutoff) return false;
      const grp = getQuotationStatusGroup(q.status);
      const linked = proposalsBySource.get(q.quotationNumber) || [];

      if (statusFilter === "forwarded" && linked.length === 0) return false;
      if (statusFilter === "not-forwarded" && linked.length > 0) return false;
      if (
        statusFilter !== "all" &&
        statusFilter !== "forwarded" &&
        statusFilter !== "not-forwarded" &&
        grp !== statusFilter
      ) {
        return false;
      }

      if (query) {
        const hit =
          q.quotationNumber.toLowerCase().includes(query) ||
          (q.customer?.name || "").toLowerCase().includes(query) ||
          (q.status || "").toLowerCase().includes(query) ||
          linked.some(
            (p) =>
              p.proposalNumber.toLowerCase().includes(query) ||
              (p.client.name || "").toLowerCase().includes(query)
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [quotations, proposalsBySource, dateFilter, statusFilter, query]);

  const selectedQuotation = selectedQuotationNumber
    ? quotations.find((q) => q.quotationNumber === selectedQuotationNumber) ||
      null
    : null;

  // Inline actual HTML template viewer (replaces the old detail modal)
  if (selectedQuotation) {
    return (
      <QuotationTemplatePreview
        quotation={selectedQuotation}
        linkedProposals={
          proposalsBySource.get(selectedQuotation.quotationNumber) || []
        }
        onBack={onCloseQuotation}
        onForward={() => onForwardQuotation(selectedQuotation)}
        onOpenProposal={(id) => {
          onCloseQuotation();
          onOpenProposal(id);
        }}
      />
    );
  }

  const totalValue = quotations.reduce(
    (sum, q) => sum + Number(q.grandTotal || 0),
    0
  );
  const pendingValue = quotations
    .filter((q) => getQuotationStatusGroup(q.status) === "pending")
    .reduce((sum, q) => sum + Number(q.grandTotal || 0), 0);

  return (
    <div className="space-y-5">
      <TabHeader
        eyebrow=""
        title="History"
        deskEyebrow="Quotations"
        deskTitle="History"
        onBack={onGoHome}
        search={search}
        setSearch={setSearch}
        placeholder="Search quotation or client..."
        extra={
          <div className="hidden w-36 md:block">
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="h-9 text-xs">
                <SelectValue placeholder="All time" />
              </SelectTrigger>
              <SelectContent>
                {DATE_FILTERS.map((d) => (
                  <SelectItem key={d.key} value={d.key}>
                    {d.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {/* Wireframe KPI summary strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <SummaryTile label="Total value" value={formatINR(totalValue, 0)} />
        <SummaryTile
          label="Pending"
          value={formatINR(pendingValue, 0)}
          meta={`${counts.pending} quote${counts.pending === 1 ? "" : "s"}`}
        />
        <SummaryTile
          label="Forwarded"
          value={String(counts.forwarded)}
          meta={`${counts.notForwarded} unforwarded`}
        />
        <SummaryTile
          label="Confirmed"
          value={String(counts.confirmed)}
          meta={`${counts.cancelled + counts.rejected} closed`}
        />
      </div>

      {/* Filter pills + mobile date chips */}
      <div className="space-y-2">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.key;
            const count =
              opt.key === "not-forwarded"
                ? counts.notForwarded
                : counts[opt.key];
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setStatusFilter(opt.key)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:border-neutral-700"
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`tabular-nums text-[10px] ${
                    active
                      ? "text-white/75 dark:text-neutral-900/65"
                      : "text-slate-400 dark:text-neutral-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Date chips on mobile */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 md:hidden">
          {DATE_FILTERS.map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDateFilter(d.key)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                dateFilter === d.key
                  ? "bg-slate-200 text-slate-900 dark:bg-neutral-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-neutral-400"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-neutral-800 dark:bg-neutral-900">
          <Search className="h-5 w-5 text-slate-300 dark:text-neutral-600" />
          <p className="mt-2.5 text-sm font-medium text-slate-700 dark:text-neutral-200">
            No matching quotations
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-neutral-500">
            Try clearing your search or switching the status filter.
          </p>
          {(statusFilter !== "all" || dateFilter !== "all" || query) && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setStatusFilter("all");
                setDateFilter("all");
                setSearch("");
              }}
            >
              Reset filters
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop dense minimal table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200/80 bg-white md:block dark:border-neutral-800 dark:bg-neutral-900">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
                    <th className="px-4 py-3">Quotation</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Proposal</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                  {filtered.map((q) => {
                    const grp = getQuotationStatusGroup(q.status);
                    const meta = QUOTATION_STATUS_META[grp];
                    const linked = proposalsBySource.get(q.quotationNumber) || [];
                    const latestProposal = linked[0];
                    return (
                      <tr
                        key={q.quotationNumber}
                        className="group transition-colors hover:bg-slate-50/70 dark:hover:bg-neutral-800/40"
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => onOpenQuotation(q.quotationNumber)}
                            className="text-left"
                          >
                            <p className="font-semibold text-slate-900 group-hover:underline dark:text-white">
                              {q.quotationNumber}
                            </p>
                            {q.customer?.name && (
                              <p className="text-[11px] text-slate-400 dark:text-neutral-500">
                                {q.customer.name}
                              </p>
                            )}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500 dark:text-neutral-400">
                          {formatShortDate(q.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-600 dark:text-neutral-300">
                          {q.items?.length || 0}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          {latestProposal ? (
                            <button
                              type="button"
                              onClick={() => onOpenProposal(latestProposal.id)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80 ${
                                PROPOSAL_STATUS_META[latestProposal.status]
                                  .badgeClass
                              }`}
                              title="Open forwarded proposal"
                            >
                              <Send className="h-2.5 w-2.5" />
                              <span>
                                {linked.length > 1
                                  ? `${linked.length} proposals`
                                  : latestProposal.proposalNumber}
                              </span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-neutral-500">
                              None
                            </span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatINR(q.grandTotal, 0)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onForwardQuotation(q)}
                            >
                              <Forward className="h-3.5 w-3.5" />
                              Forward
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={downloadingQuoteNo === q.quotationNumber}
                              aria-label={`Download ${q.quotationNumber} PDF`}
                              title="Download quotation PDF"
                              onClick={() => handleDownloadQuotation(q)}
                            >
                              {downloadingQuoteNo === q.quotationNumber ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Download className="h-3.5 w-3.5" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`View ${q.quotationNumber}`}
                              onClick={() => onOpenQuotation(q.quotationNumber)}
                            >
                              <ArrowUpRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile compact list cards */}
          <div className="space-y-2 md:hidden">
            {filtered.map((q) => {
              const grp = getQuotationStatusGroup(q.status);
              const meta = QUOTATION_STATUS_META[grp];
              const linked = proposalsBySource.get(q.quotationNumber) || [];
              const forwarded = linked.length > 0;
              return (
                <button
                  key={q.quotationNumber}
                  type="button"
                  onClick={() => onOpenQuotation(q.quotationNumber)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 text-left transition-colors active:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:active:bg-neutral-800"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                      {forwarded ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:border-sky-900/50 dark:bg-sky-950/40 dark:text-sky-300">
                          <Send className="h-2.5 w-2.5" />
                          Forwarded
                        </span>
                      ) : (
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-400">
                          None
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400 dark:text-neutral-500">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {formatShortDate(q.createdAt)}
                      </span>
                      <span>·</span>
                      <span>
                        {q.items?.length || 0} item
                        {(q.items?.length || 0) === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(q.grandTotal, 0)}
                    </span>
                    <ChevronRight className="h-4 w-4 text-slate-300 dark:text-neutral-600" />
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

const SummaryTile = ({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta?: string;
}) => (
  <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 dark:border-neutral-800 dark:bg-neutral-900">
    <p className="text-[11px] font-medium text-slate-400 dark:text-neutral-500">
      {label}
    </p>
    <p className="mt-1 text-lg font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
      {value}
    </p>
    {meta && (
      <p className="mt-0.5 text-[11px] text-slate-400 dark:text-neutral-500">
        {meta}
      </p>
    )}
  </div>
);

export default QuotationsTab;
