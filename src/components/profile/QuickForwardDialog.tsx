import React, { useEffect, useMemo, useState } from "react";
import {
  Download,
  Loader2,
  SlidersHorizontal,
  AlertCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import type {
  Proposal,
  ProposalBranding,
  Quotation,
} from "../../types/proposal";
import {
  computeProposalTotals,
  createProposalFromQuotation,
  formatINR,
  getBrandingCompleteness,
} from "../../utils/proposalMath";
import { downloadProposalPdf } from "../../utils/proposalPdf";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const MARGIN_PRESETS = [10, 15, 20, 25, 30];

interface QuickForwardDialogProps {
  quotation: Quotation | null;
  branding: ProposalBranding;
  existingCount: number;
  onClose: () => void;
  onSaveProposal: (proposal: Proposal) => Promise<void>;
  onOpenAdvanced: (proposalId: string) => void;
  onOpenSettings: () => void;
}

export const QuickForwardDialog: React.FC<QuickForwardDialogProps> = ({
  quotation,
  branding,
  existingCount,
  onClose,
  onSaveProposal,
  onOpenAdvanced,
  onOpenSettings,
}) => {
  const [marginInput, setMarginInput] = useState("15");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [busyMode, setBusyMode] = useState<"quick" | "advanced" | null>(null);

  useEffect(() => {
    if (quotation) {
      setMarginInput("15");
      setClientName("");
      setClientPhone("");
      setClientCompany("");
      setBusyMode(null);
    }
  }, [quotation?.quotationNumber]);

  const marginPercent = Number(marginInput) || 0;
  const brandingStatus = getBrandingCompleteness(branding);

  const previewProposal = useMemo(() => {
    if (!quotation) return null;
    const base = createProposalFromQuotation(
      quotation,
      branding,
      existingCount,
      marginPercent
    );
    return {
      ...base,
      client: {
        ...base.client,
        name: clientName.trim(),
        phone: clientPhone.trim(),
        company: clientCompany.trim(),
      },
    };
  }, [quotation, branding, existingCount, marginPercent, clientName, clientPhone, clientCompany]);

  const totals = useMemo(
    () =>
      previewProposal
        ? computeProposalTotals(previewProposal.items, 0)
        : null,
    [previewProposal]
  );

  const handleQuickDownload = async () => {
    if (!previewProposal || !totals) return;
    setBusyMode("quick");
    try {
      const finalized: Proposal = {
        ...previewProposal,
        status: "sent",
        forwardedAt: Date.now(),
        subTotal: totals.subTotal,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
      };
      await onSaveProposal(finalized);
      await downloadProposalPdf(finalized);
      toast.success("Proposal prepared & PDF downloaded");
      onClose();
    } catch (err) {
      console.error("Quick forward failed:", err);
      toast.error("Could not generate PDF");
    } finally {
      setBusyMode(null);
    }
  };

  const handleOpenAdvanced = async () => {
    if (!previewProposal || !totals) return;
    setBusyMode("advanced");
    try {
      const draft: Proposal = {
        ...previewProposal,
        status: "draft",
        subTotal: totals.subTotal,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
      };
      await onSaveProposal(draft);
      onClose();
      onOpenAdvanced(draft.id);
    } catch {
      toast.error("Could not prepare proposal");
    } finally {
      setBusyMode(null);
    }
  };

  return (
    <Dialog open={Boolean(quotation)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Forward {quotation?.quotationNumber}</DialogTitle>
          <DialogDescription>
            Set a margin to prepare and download immediately, or switch to advanced editing for line-by-line control.
          </DialogDescription>
        </DialogHeader>

        {!brandingStatus.isComplete && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p>
                Branding is {brandingStatus.percent}% complete (missing{" "}
                {brandingStatus.missing.join(", ").toLowerCase()}).
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="mt-1 font-semibold underline underline-offset-2"
              >
                Edit branding &amp; PDF
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {/* Margin picker */}
          <div className="space-y-2">
            <Label htmlFor="quick-margin">Add margin (%)</Label>
            <div className="flex flex-wrap items-center gap-1.5">
              {MARGIN_PRESETS.map((pct) => {
                const active = Number(marginInput) === pct;
                return (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setMarginInput(String(pct))}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300"
                    }`}
                  >
                    +{pct}%
                  </button>
                );
              })}
              <Input
                id="quick-margin"
                type="number"
                step="any"
                value={marginInput}
                onChange={(e) => setMarginInput(e.target.value)}
                className="ml-auto h-8 w-20 text-xs tabular-nums"
                placeholder="%"
              />
            </div>
          </div>

          {/* Instant pricing preview */}
          {totals && (
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-neutral-800 dark:bg-neutral-950/60">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Base cost
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-700 dark:text-neutral-300">
                  {formatINR(totals.costTotal, 0)}
                </p>
              </div>
              <div>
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
                  {formatINR(totals.profitAmount, 0)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  Client total
                </p>
                <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatINR(totals.grandTotal, 0)}
                </p>
              </div>
            </div>
          )}

          {/* Optional client details for quick PDF */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="qf-name">Client name (optional)</Label>
              <Input
                id="qf-name"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Rohan Mehta"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qf-phone">Phone (optional)</Label>
              <Input
                id="qf-phone"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="qf-company">Company (optional)</Label>
              <Input
                id="qf-company"
                value={clientCompany}
                onChange={(e) => setClientCompany(e.target.value)}
                placeholder="Client studio / firm"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Button
              type="button"
              className="flex-1"
              disabled={busyMode !== null}
              onClick={handleQuickDownload}
            >
              {busyMode === "quick" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {busyMode === "quick" ? "Preparing…" : "Prepare & download"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busyMode !== null}
              onClick={handleOpenAdvanced}
            >
              {busyMode === "advanced" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SlidersHorizontal className="h-4 w-4" />
              )}
              Advanced
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuickForwardDialog;
