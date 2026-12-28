import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Save,
  Send,
  Settings,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import type {
  Proposal,
  ProposalBranding,
  ProposalItem,
  ProposalStatus,
  ProposalTemplateId,
  Quotation,
} from "../../types/proposal";
import {
  applyMarkupPercent,
  computeProposalTotals,
  createEmptyProposalItem,
  formatDimensions,
  formatINR,
  generateProposalNumber,
  getLineSubtotal,
  getQuotationStatusGroup,
  getUnitDisplay,
  newProposalId,
  PROPOSAL_STATUS_META,
  QUOTATION_STATUS_META,
} from "../../utils/proposalMath";
import {
  downloadProposalPdf,
  renderProposalPreviewPages,
} from "../../utils/proposalPdf";
import TabHeader from "./TabHeader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Separator } from "../ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

interface ProposalsTabProps {
  proposals: Proposal[];
  quotations: Quotation[];
  branding: ProposalBranding;
  activeProposalId: string | null;
  onSelectProposal: (id: string | null) => void;
  onSaveProposal: (proposal: Proposal) => Promise<void>;
  onDeleteProposal: (id: string) => Promise<void>;
  onForwardQuotation: (quotation: Quotation) => void;
  onOpenSettings: () => void;
  onGoHome: () => void;
}

const STATUS_FILTERS: Array<{ key: "all" | ProposalStatus; label: string }> = [
  { key: "all", label: "All" },
  { key: "draft", label: "Draft" },
  { key: "sent", label: "Forwarded" },
  { key: "accepted", label: "Accepted" },
  { key: "rejected", label: "Rejected" },
  { key: "cancelled", label: "Cancelled" },
];

const MARKUP_PRESETS = [10, 15, 20, 25];

const formatShortDate = (ts?: number) =>
  ts
    ? new Date(ts).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
    : "—";

export const ProposalsTab: React.FC<ProposalsTabProps> = ({
  proposals,
  quotations,
  branding,
  activeProposalId,
  onSelectProposal,
  onSaveProposal,
  onDeleteProposal,
  onForwardQuotation,
  onOpenSettings,
  onGoHome,
}) => {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProposalStatus>("all");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const activeProposal = useMemo(
    () => proposals.find((p) => p.id === activeProposalId) || null,
    [proposals, activeProposalId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return proposals.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (q) {
        const hit =
          p.proposalNumber.toLowerCase().includes(q) ||
          (p.sourceQuotationNumber || "").toLowerCase().includes(q) ||
          (p.client.name || "").toLowerCase().includes(q) ||
          (p.client.company || "").toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [proposals, statusFilter, search]);

  const stats = useMemo(() => {
    let forwarded = 0;
    let accepted = 0;
    let pipeline = 0;
    let profit = 0;
    proposals.forEach((p) => {
      const totals = computeProposalTotals(p.items, p.discountAmount);
      if (p.status === "sent") forwarded += 1;
      if (p.status === "accepted") accepted += 1;
      if (p.status !== "cancelled" && p.status !== "rejected") {
        pipeline += totals.grandTotal;
        profit += totals.profitAmount;
      }
    });
    return { total: proposals.length, forwarded, accepted, pipeline, profit };
  }, [proposals]);

  const handleSelectQuotationToForward = (quotation: Quotation) => {
    setPickerOpen(false);
    setPickerSearch("");
    onForwardQuotation(quotation);
  };

  const handleDuplicate = async (source: Proposal) => {
    const now = Date.now();
    const copy: Proposal = {
      ...source,
      id: newProposalId(),
      proposalNumber: generateProposalNumber(
        source.sender.defaultPrefix || branding.defaultPrefix,
        proposals.length
      ),
      status: "draft",
      createdAt: now,
      updatedAt: now,
      forwardedAt: undefined,
      items: source.items.map((item) => ({ ...item, id: newProposalId() })),
    };
    await onSaveProposal(copy);
    toast.success(`Duplicated as ${copy.proposalNumber}`);
  };

  const handleQuickStatus = async (proposal: Proposal, status: ProposalStatus) => {
    await onSaveProposal({
      ...proposal,
      status,
      forwardedAt:
        status === "sent" && !proposal.forwardedAt
          ? Date.now()
          : proposal.forwardedAt,
    });
    toast.success(`Marked ${PROPOSAL_STATUS_META[status].label.toLowerCase()}`);
  };

  const handleQuickDownload = async (proposal: Proposal) => {
    setDownloadingId(proposal.id);
    try {
      await downloadProposalPdf(proposal);
      toast.success("PDF downloaded");
    } catch (err) {
      console.error("Proposal PDF export failed:", err);
      toast.error("Failed to generate PDF");
    } finally {
      setDownloadingId(null);
    }
  };

  const pickerQuotations = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return quotations.filter((item) => {
      if (!q) return true;
      return (
        item.quotationNumber.toLowerCase().includes(q) ||
        (item.customer?.name || "").toLowerCase().includes(q)
      );
    });
  }, [quotations, pickerSearch]);

  if (activeProposal) {
    return (
      <ProposalEditor
        proposal={activeProposal}
        branding={branding}
        onBack={() => onSelectProposal(null)}
        onSave={onSaveProposal}
        onOpenSettings={onOpenSettings}
      />
    );
  }

  return (
    <div className="space-y-5">
      <TabHeader
        eyebrow=""
        title="Proposals"
        deskEyebrow="Client forwarding"
        deskTitle="Proposals"
        onBack={onGoHome}
        search={search}
        setSearch={setSearch}
        placeholder="Search proposal, client, or ref..."
        extra={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                New
                <ChevronDown className="h-3.5 w-3.5 opacity-75" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
              <p className="px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Create in portal
              </p>
              <DropdownMenuItem
                onClick={() => setPickerOpen(true)}
                className="items-start gap-2.5 rounded-xl py-2.5"
              >
                <Send className="mt-0.5 text-slate-600 dark:text-neutral-300" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    From quotation
                  </p>
                  <p className="text-[11px] font-normal text-slate-400">
                    Forward an existing quote with margin
                  </p>
                </div>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                External builder
              </p>
              <DropdownMenuItem asChild className="items-center justify-between gap-2.5 rounded-xl py-2.5">
                <a
                  href="https://www.biblion.in"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        Blank
                      </span>
                      <img
                        src="https://biblion.in/logos/logo_biblion.png"
                        alt="Biblion"
                        className="h-3.5 w-auto object-contain dark:hidden"
                      />
                      <img
                        src="https://biblion.in/logos/logo_biblion_dark.png"
                        alt="Biblion"
                        className="hidden h-3.5 w-auto object-contain dark:block"
                      />
                    </div>
                    <p className="text-[11px] font-normal text-slate-400">
                      Create from scratch on biblion.in
                    </p>
                  </div>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />

      {/* Compact KPI wireframe strip */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <KpiBox label="Proposals" value={String(stats.total)} />
        <KpiBox label="Forwarded" value={String(stats.forwarded)} />
        <KpiBox
          label="Active value"
          value={formatINR(stats.pipeline, 0)}
          meta={`${stats.accepted} accepted`}
        />
        <KpiBox
          label="Est. margin"
          value={formatINR(stats.profit, 0)}
          meta={
            stats.pipeline > 0
              ? `${Math.round((stats.profit / stats.pipeline) * 100)}% avg`
              : "Set client rates"
          }
        />
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_FILTERS.map((opt) => {
          const active = statusFilter === opt.key;
          const count =
            opt.key === "all"
              ? proposals.length
              : proposals.filter((p) => p.status === opt.key).length;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setStatusFilter(opt.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
              }`}
            >
              <span>{opt.label}</span>
              <span
                className={`tabular-nums text-[10px] ${
                  active
                    ? "text-white/75 dark:text-neutral-900/65"
                    : "text-slate-400"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">
            <FileText className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            {proposals.length === 0
              ? "No client proposals yet"
              : "No proposals match this filter"}
          </p>
          <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-neutral-400">
            {proposals.length === 0
              ? "Pick any quotation from your history, adjust prices and margin, and export a clean client-ready PDF with your branding."
              : "Reset filters or search for a different proposal or client."}
          </p>
          {proposals.length === 0 && (
            <div className="mt-5 flex items-center gap-2">
              <Button size="sm" onClick={() => setPickerOpen(true)}>
                <Send className="h-3.5 w-3.5" />
                Forward a quotation
              </Button>
              <Button variant="outline" size="sm" asChild>
                <a
                  href="https://www.biblion.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2"
                >
                  <span>Blank with</span>
                  <img
                    src="https://biblion.in/logos/logo_biblion.png"
                    alt="Biblion"
                    className="h-3.5 w-auto object-contain dark:hidden"
                  />
                  <img
                    src="https://biblion.in/logos/logo_biblion_dark.png"
                    alt="Biblion"
                    className="hidden h-3.5 w-auto object-contain dark:block"
                  />
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-400">
                  <th className="px-4 py-3">Proposal</th>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Template</th>
                  <th className="px-4 py-3 text-right">Cost</th>
                  <th className="px-4 py-3 text-right">Quote total</th>
                  <th className="px-4 py-3 text-right">Margin</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/80">
                {filtered.map((p) => {
                  const totals = computeProposalTotals(p.items, p.discountAmount);
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-slate-50/70 dark:hover:bg-neutral-800/40"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onSelectProposal(p.id)}
                          className="text-left"
                        >
                          <p className="font-semibold text-slate-900 hover:underline dark:text-white">
                            {p.proposalNumber}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400 dark:text-neutral-500">
                            {p.sourceQuotationNumber
                              ? `From ${p.sourceQuotationNumber}`
                              : "Custom"}
                            {" · "}
                            {formatShortDate(p.updatedAt || p.createdAt)}
                          </p>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-slate-800 dark:text-neutral-200">
                          {p.client.name || "—"}
                        </p>
                        {p.client.company && (
                          <p className="text-[11px] text-slate-400">
                            {p.client.company}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="text-[10px] capitalize">
                          {p.templateId}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums text-slate-400">
                        {formatINR(totals.costTotal, 0)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatINR(totals.grandTotal, 0)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs tabular-nums">
                        <span
                          className={
                            totals.profitAmount >= 0
                              ? "font-medium text-emerald-600 dark:text-emerald-400"
                              : "font-medium text-rose-600 dark:text-rose-400"
                          }
                        >
                          {totals.profitAmount >= 0 ? "+" : ""}
                          {formatINR(totals.profitAmount, 0)}
                        </span>
                        <span className="ml-1 text-[10px] text-slate-400">
                          {totals.marginPercent.toFixed(0)}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={p.status}
                          onValueChange={(v) =>
                            handleQuickStatus(p, v as ProposalStatus)
                          }
                        >
                          <SelectTrigger className="h-7 w-[112px] rounded-full px-2.5 text-[11px] font-medium">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {(
                              Object.keys(
                                PROPOSAL_STATUS_META
                              ) as ProposalStatus[]
                            ).map((key) => (
                              <SelectItem key={key} value={key}>
                                {PROPOSAL_STATUS_META[key].label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onSelectProposal(p.id)}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={downloadingId === p.id}
                            aria-label="Download PDF"
                            onClick={() => handleQuickDownload(p)}
                          >
                            {downloadingId === p.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label="More actions"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => handleDuplicate(p)}
                              >
                                <Copy />
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleQuickDownload(p)}
                              >
                                <Download />
                                Download PDF
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-rose-600 focus:bg-rose-50 focus:text-rose-700 dark:text-rose-400 dark:focus:bg-rose-950/40"
                                onClick={async () => {
                                  await onDeleteProposal(p.id);
                                  toast.success("Proposal deleted");
                                }}
                              >
                                <Trash2 />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Quotation Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Forward a quotation</DialogTitle>
            <DialogDescription>
              Pick any quotation from your history. You&apos;ll set your margin next and choose quick download or advanced edit.
            </DialogDescription>
          </DialogHeader>

          <Input
            value={pickerSearch}
            onChange={(e) => setPickerSearch(e.target.value)}
            placeholder="Search quotation number..."
          />

          <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
            {pickerQuotations.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No quotations found in history.
              </p>
            ) : (
              pickerQuotations.map((q) => {
                const grp = getQuotationStatusGroup(q.status);
                const meta = QUOTATION_STATUS_META[grp];
                return (
                  <button
                    key={q.quotationNumber}
                    type="button"
                    onClick={() => handleSelectQuotationToForward(q)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200/80 px-3.5 py-2.5 text-left transition-colors hover:border-slate-400 hover:bg-slate-50 dark:border-neutral-800 dark:hover:border-neutral-600 dark:hover:bg-neutral-800/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {q.quotationNumber}
                        </span>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {formatShortDate(q.createdAt)} · {q.items?.length || 0}{" "}
                        item{(q.items?.length || 0) === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatINR(q.grandTotal, 0)}
                      </p>
                      <p className="text-[10px] text-slate-400">Select</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quiet direct link to Biblion for blank proposals */}
      {proposals.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center gap-3">
            <img
              src="https://biblion.in/logos/logo_biblion.png"
              alt="Biblion"
              className="h-5 w-auto object-contain dark:hidden"
            />
            <img
              src="https://biblion.in/logos/logo_biblion_dark.png"
              alt="Biblion"
              className="hidden h-5 w-auto object-contain dark:block"
            />
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Need a standalone blank proposal or invoice from scratch?
            </p>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <a
              href="https://www.biblion.in"
              target="_blank"
              rel="noopener noreferrer"
            >
              Open biblion.in
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Split-Pane Proposal Editor + Live A4 PDF Preview                    */
/* ------------------------------------------------------------------ */

const ProposalEditor = ({
  proposal,
  branding,
  onBack,
  onSave,
  onOpenSettings,
}: {
  proposal: Proposal;
  branding: ProposalBranding;
  onBack: () => void;
  onSave: (next: Proposal) => Promise<void>;
  onOpenSettings: () => void;
}) => {
  const [draft, setDraft] = useState<Proposal>(proposal);
  const [customMarkup, setCustomMarkup] = useState("15");
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [previewPages, setPreviewPages] = useState<string[]>([]);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState(false);

  // Sync when switching to another proposal id
  useEffect(() => {
    setDraft(proposal);
    setDirty(false);
  }, [proposal.id]);

  const totals = useMemo(
    () => computeProposalTotals(draft.items, draft.discountAmount),
    [draft.items, draft.discountAmount]
  );

  // Build normalized snapshot used for both preview and save
  const liveSnapshot = useMemo<Proposal>(() => {
    return {
      ...draft,
      subTotal: totals.subTotal,
      taxAmount: totals.taxAmount,
      grandTotal: totals.grandTotal,
    };
  }, [draft, totals]);

  // Debounced WYSIWYG preview using exact PDF renderer
  useEffect(() => {
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(false);
    const timer = window.setTimeout(async () => {
      try {
        const { pages } = await renderProposalPreviewPages(liveSnapshot);
        if (!cancelled) {
          setPreviewPages(pages);
        }
      } catch (err) {
        console.error("Preview render failed:", err);
        if (!cancelled) setPreviewError(true);
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [liveSnapshot]);

  const patch = (updater: (prev: Proposal) => Proposal) => {
    setDirty(true);
    setDraft(updater);
  };

  const updateItem = (
    itemId: string,
    changes: Partial<ProposalItem>
  ) => {
    patch((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === itemId ? { ...item, ...changes } : item
      ),
    }));
  };

  const handleBulkMarkup = (percent: number) => {
    patch((prev) => ({
      ...prev,
      items: applyMarkupPercent(prev.items, percent),
    }));
    toast.success(
      percent === 0
        ? "Reset rates to base cost"
        : `Applied ${percent > 0 ? "+" : ""}${percent}% markup`
    );
  };

  const handleSave = async (statusOverride?: ProposalStatus) => {
    setSaving(true);
    try {
      const next: Proposal = {
        ...liveSnapshot,
        status: statusOverride || liveSnapshot.status,
        forwardedAt:
          statusOverride === "sent" && !liveSnapshot.forwardedAt
            ? Date.now()
            : liveSnapshot.forwardedAt,
        updatedAt: Date.now(),
      };
      await onSave(next);
      setDraft(next);
      setDirty(false);
      toast.success(
        statusOverride === "sent" ? "Marked as forwarded" : "Proposal saved"
      );
    } catch {
      toast.error("Could not save proposal");
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadProposalPdf(liveSnapshot);
      toast.success("PDF downloaded");
    } catch (err) {
      console.error("Download PDF failed:", err);
      toast.error("Could not generate PDF");
    } finally {
      setDownloading(false);
    }
  };

  const syncFromSettings = () => {
    patch((prev) => ({
      ...prev,
      templateId: branding.defaultTemplate,
      sender: { ...branding },
      terms: branding.defaultTerms?.length ? [...branding.defaultTerms] : prev.terms,
      options: {
        ...prev.options,
        accentColor: branding.accentColor || prev.options.accentColor,
        showDimensions:
          branding.showDimensions !== undefined
            ? branding.showDimensions
            : prev.options.showDimensions,
        showGstColumn:
          branding.showGstColumn !== undefined
            ? branding.showGstColumn
            : prev.options.showGstColumn,
        showPaymentDetails: Boolean(
          branding.accountNumber || branding.ifsc || branding.upiId
        ),
        showPaymentQr: Boolean(branding.showPaymentQr && branding.upiId),
        showAmountInWords: branding.showAmountInWords !== false,
        showSignatureBlock: Boolean(branding.showSignatureBlock),
      },
    }));
    toast.success("Synced latest branding & template from Profile");
  };

  const forceRefreshPreview = async () => {
    setPreviewLoading(true);
    setPreviewError(false);
    try {
      const { pages } = await renderProposalPreviewPages(liveSnapshot);
      setPreviewPages(pages);
    } catch {
      setPreviewError(true);
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Slim flat sticky editor action bar */}
      <div className="sticky top-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8 md:mx-0 md:bg-[#f7f9fb]/95 md:px-0 md:py-4 dark:border-neutral-800 dark:bg-neutral-950/95">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon-sm" onClick={onBack} aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                {draft.proposalNumber}
              </h1>
              {draft.sourceQuotationNumber && (
                <Badge variant="outline" className="text-[10px]">
                  From {draft.sourceQuotationNumber}
                </Badge>
              )}
              {dirty && (
                <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                  Unsaved
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-slate-400">
              {draft.client.name || "Untitled client"} ·{" "}
              {formatINR(totals.grandTotal, 0)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Template Switcher */}
          <div className="hidden items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 xl:inline-flex dark:border-neutral-800 dark:bg-neutral-950">
            {(["editorial", "studio"] as ProposalTemplateId[]).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => patch((prev) => ({ ...prev, templateId: tpl }))}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  draft.templateId === tpl
                    ? "bg-white text-slate-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                    : "text-slate-500 hover:text-slate-800 dark:text-neutral-400"
                }`}
              >
                {tpl}
              </button>
            ))}
          </div>

          <Select
            value={draft.status}
            onValueChange={(v) =>
              patch((prev) => ({ ...prev, status: v as ProposalStatus }))
            }
          >
            <SelectTrigger className="h-8 w-[118px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(PROPOSAL_STATUS_META) as ProposalStatus[]).map(
                (key) => (
                  <SelectItem key={key} value={key}>
                    {PROPOSAL_STATUS_META[key].label}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Proposal options">
                <Settings className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={syncFromSettings}>
                <RefreshCw />
                Sync branding from Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onOpenSettings}>
                <Settings />
                Edit branding &amp; PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() => handleSave()}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            Save
          </Button>
          <Button size="sm" disabled={downloading} onClick={handleDownload}>
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {downloading ? "Exporting…" : "Export PDF"}
          </Button>
        </div>
      </div>

      {/* Split-pane workspace */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:items-start">
        {/* Left: Form controls */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
          <Tabs defaultValue="items">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="items" className="flex-1">
                Items &amp; Pricing
              </TabsTrigger>
              <TabsTrigger value="client" className="flex-1">
                Client
              </TabsTrigger>
            </TabsList>

            {/* Tab 1: Items & Pricing */}
            <TabsContent value="items" className="space-y-4">
              {/* Margin snapshot strip */}
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200/70 bg-slate-50/70 p-3 dark:border-neutral-800 dark:bg-neutral-950/60">
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Your cost
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700 dark:text-neutral-300">
                    {formatINR(totals.costTotal, 0)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Client total
                  </p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatINR(totals.grandTotal, 0)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Margin
                  </p>
                  <p
                    className={`mt-0.5 text-sm font-semibold tabular-nums ${
                      totals.profitAmount >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {totals.profitAmount >= 0 ? "+" : ""}
                    {formatINR(totals.profitAmount, 0)}{" "}
                    <span className="text-[11px] font-normal">
                      ({totals.marginPercent.toFixed(1)}%)
                    </span>
                  </p>
                </div>
              </div>

              {/* Bulk markup bar */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-slate-400">
                  Bulk markup:
                </span>
                {MARKUP_PRESETS.map((pct) => (
                  <Button
                    key={pct}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 px-2.5 text-[11px]"
                    onClick={() => handleBulkMarkup(pct)}
                  >
                    +{pct}%
                  </Button>
                ))}
                <div className="ml-auto flex items-center gap-1.5">
                  <Input
                    type="number"
                    value={customMarkup}
                    onChange={(e) => setCustomMarkup(e.target.value)}
                    className="h-7 w-16 px-2 text-xs tabular-nums"
                    aria-label="Custom markup percentage"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-7 px-2.5 text-[11px]"
                    onClick={() => handleBulkMarkup(Number(customMarkup) || 0)}
                  >
                    Apply %
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[11px] text-slate-400"
                    onClick={() => handleBulkMarkup(0)}
                  >
                    Reset
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Editable line items */}
              <div className="space-y-3">
                {draft.items.map((item, idx) => {
                  const lineSub = getLineSubtotal(item);
                  const dims = formatDimensions(item);
                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200/80 p-3 dark:border-neutral-800"
                    >
                      <div className="flex items-start gap-2">
                        <span className="mt-2 w-5 shrink-0 text-[11px] font-semibold tabular-nums text-slate-400">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0 flex-1 space-y-2.5">
                          <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                            <Input
                              value={item.productName}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  productName: e.target.value,
                                })
                              }
                              placeholder="Product / line item name"
                              className="h-8 text-xs font-medium"
                            />
                            <Input
                              value={item.productCategory}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  productCategory: e.target.value,
                                })
                              }
                              placeholder="Category (opt.)"
                              className="h-8 text-xs"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                            <div className="space-y-1">
                              <Label className="text-[10px]">
                                Qty
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                step="any"
                                value={item.qty}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    qty: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px]">
                                Measure ({getUnitDisplay(item)})
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                step="any"
                                value={item.billingFactor}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    billingFactor: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] text-slate-400">
                                Base cost (₹)
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                step="any"
                                value={item.costPrice}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    costPrice: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 bg-slate-50 text-xs tabular-nums text-slate-500 dark:bg-neutral-950"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-semibold text-slate-800 dark:text-neutral-200">
                                Client rate (₹)
                              </Label>
                              <Input
                                type="number"
                                min={0}
                                step="any"
                                value={item.sellingPrice}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    sellingPrice: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 border-slate-400 text-xs font-semibold tabular-nums dark:border-neutral-600"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px]">GST %</Label>
                              <Input
                                type="number"
                                min={0}
                                max={28}
                                step="any"
                                value={item.gstRate}
                                onChange={(e) =>
                                  updateItem(item.id, {
                                    gstRate: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-8 text-xs tabular-nums"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-400">
                            <span className="truncate">
                              {dims ? `Dimensions: ${dims}` : "Custom item"}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-800 dark:text-neutral-200">
                              Line: {formatINR(lineSub)}
                            </span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={draft.items.length <= 1}
                          aria-label="Remove item"
                          onClick={() =>
                            patch((prev) => ({
                              ...prev,
                              items: prev.items.filter((i) => i.id !== item.id),
                            }))
                          }
                          className="mt-1 shrink-0 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    patch((prev) => ({
                      ...prev,
                      items: [...prev.items, createEmptyProposalItem()],
                    }))
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add item
                </Button>

                <div className="flex items-center gap-2">
                  <Label htmlFor="global-discount">Discount (₹)</Label>
                  <Input
                    id="global-discount"
                    type="number"
                    min={0}
                    step="any"
                    value={draft.discountAmount}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        discountAmount: Number(e.target.value) || 0,
                      }))
                    }
                    className="h-8 w-28 text-xs tabular-nums"
                  />
                </div>
              </div>
            </TabsContent>

            {/* Tab 2: Client & Meta */}
            <TabsContent value="client" className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Proposal number</Label>
                  <Input
                    value={draft.proposalNumber}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        proposalNumber: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Validity (days)</Label>
                  <Input
                    type="number"
                    min={1}
                    max={365}
                    value={draft.validDays}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        validDays: Number(e.target.value) || 7,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Client name</Label>
                  <Input
                    value={draft.client.name}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, name: e.target.value },
                      }))
                    }
                    placeholder="e.g. Rohan Mehta"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Client company (optional)</Label>
                  <Input
                    value={draft.client.company}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, company: e.target.value },
                      }))
                    }
                    placeholder="e.g. Mehta Residence / Studio"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input
                    value={draft.client.phone}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, phone: e.target.value },
                      }))
                    }
                    placeholder="+91 98XXX XXXXX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={draft.client.email}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, email: e.target.value },
                      }))
                    }
                    placeholder="client@email.com"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Client GSTIN (optional)</Label>
                  <Input
                    value={draft.client.gstin}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, gstin: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Site / billing address</Label>
                  <Textarea
                    rows={2}
                    value={draft.client.address}
                    onChange={(e) =>
                      patch((prev) => ({
                        ...prev,
                        client: { ...prev.client, address: e.target.value },
                      }))
                    }
                    placeholder="Flat, street, locality, city"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Notes (shown on PDF)</Label>
                  <Textarea
                    rows={3}
                    value={draft.notes}
                    onChange={(e) =>
                      patch((prev) => ({ ...prev, notes: e.target.value }))
                    }
                    placeholder="Optional installation note, scope, or delivery info..."
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right: Live WYSIWYG A4 PDF Preview */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-100/80 xl:sticky xl:top-20 dark:border-neutral-800 dark:bg-neutral-950">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-2.5 dark:border-neutral-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                Live PDF preview
              </span>
              <Badge variant="outline" className="text-[10px]">
                {previewPages.length || 1} page
                {(previewPages.length || 1) === 1 ? "" : "s"}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              {draft.status === "draft" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-[11px]"
                  onClick={() => handleSave("sent")}
                >
                  <Send className="h-3 w-3" />
                  Mark forwarded
                </Button>
              )}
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
            </div>
          </div>

          <div className="max-h-[calc(100vh-12rem)] space-y-4 overflow-y-auto p-4 sm:p-5">
            {previewError ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white py-16 text-center dark:border-neutral-700 dark:bg-neutral-900">
                <p className="text-xs text-slate-500">
                  Preview failed to render.
                </p>
                <Button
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
                    alt={`Proposal page ${idx + 1}`}
                    className="block h-auto w-full"
                  />
                  <span className="absolute right-2 top-2 rounded bg-slate-900/70 px-1.5 py-0.5 text-[9px] font-medium text-white">
                    {idx + 1}/{previewPages.length}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const KpiBox = ({
  label,
  value,
  meta,
}: {
  label: string;
  value: string;
  meta?: string;
}) => (
  <div className="rounded-xl border border-slate-200/80 bg-white px-4 py-3 dark:border-neutral-800 dark:bg-neutral-900">
    <p className="text-[11px] font-medium text-slate-400 dark:text-neutral-500">
      {label}
    </p>
    <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
      {value}
    </p>
    {meta && (
      <p className="mt-0.5 text-[11px] text-slate-400 dark:text-neutral-500">
        {meta}
      </p>
    )}
  </div>
);

export default ProposalsTab;
