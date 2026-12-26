import React, { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  Forward,
  Loader2,
  Send,
} from "lucide-react";
import toast from "react-hot-toast";
import type { Proposal, Quotation } from "../../types/proposal";
import {
  formatINR,
  getQuotationStatusGroup,
  PROPOSAL_STATUS_META,
  QUOTATION_STATUS_META,
} from "../../utils/proposalMath";
import {
  buildQuotationTemplateHtml,
  exportQuotationPdfFromFrame,
} from "../../utils/quotationDownload";
import { Button } from "../ui/button";

const TEMPLATE_PAGE_W = 794;
const PREVIEW_FRAME_PAD = 40;

interface QuotationTemplatePreviewProps {
  quotation: Quotation;
  linkedProposals: Proposal[];
  onBack: () => void;
  onForward: () => void;
  onOpenProposal: (proposalId: string) => void;
}

const formatFullDate = (value?: number) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";

/**
 * Renders the quotation inline using the actual HTML template
 * (`public/quotation-template/quotation-full.html`) with a direct
 * Download PDF button (no print dialog).
 */
export const QuotationTemplatePreview: React.FC<
  QuotationTemplatePreviewProps
> = ({ quotation, linkedProposals, onBack, onForward, onOpenProposal }) => {
  const [srcDoc, setSrcDoc] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(1180);
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const grp = getQuotationStatusGroup(quotation.status);
  const meta = QUOTATION_STATUS_META[grp];

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    buildQuotationTemplateHtml(quotation, "preview")
      .then((html) => {
        if (!cancelled) {
          setSrcDoc(html);
        }
      })
      .catch((err) => {
        console.error("Quotation template load error:", err);
        if (!cancelled) {
          setError("Could not load quotation preview.");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [quotation]);

  // Keep the full A4 template width scaled neatly inside any viewport (desktop or mobile)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const avail = Math.max(260, el.clientWidth - 24);
      const target = TEMPLATE_PAGE_W + PREVIEW_FRAME_PAD;
      setScale(avail >= target ? 1 : avail / target);
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const syncFrameHeight = () => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const h = Math.max(
        doc.documentElement?.scrollHeight || 0,
        doc.body?.scrollHeight || 0,
        1180
      );
      setContentHeight(h);
    } catch {
      /* ignore cross-origin issues */
    }
  };

  const handleFrameLoad = () => {
    setLoading(false);
    syncFrameHeight();
    // Re-measure after web fonts & logos settle inside the iframe
    window.setTimeout(syncFrameHeight, 350);
    window.setTimeout(syncFrameHeight, 1000);
  };

  const handleDownload = async () => {
    if (!iframeRef.current) {
      toast.error("Preview is still loading. Please try again.");
      return;
    }
    setDownloading(true);
    try {
      await exportQuotationPdfFromFrame(iframeRef.current, quotation);
      toast.success(`Downloaded ${quotation.quotationNumber}.pdf`);
    } catch (err) {
      console.error("Direct PDF download failed:", err);
      toast.error("Could not generate PDF file");
    } finally {
      setDownloading(false);
    }
  };

  const frameOuterW = Math.round((TEMPLATE_PAGE_W + PREVIEW_FRAME_PAD) * scale);
  const frameOuterH = Math.round(contentHeight * scale);

  return (
    <div className="space-y-4">
      {/* Flat desktop toolbar / crisp mobile back bar */}
      <div className="sticky top-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-5 py-3 backdrop-blur-md sm:-mx-8 sm:px-8 md:mx-0 md:bg-[#f7f9fb]/95 md:px-0 md:py-4 dark:border-neutral-800 dark:bg-neutral-950/95">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onBack}
            aria-label="Back to quotations"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 md:text-lg dark:text-white">
                {quotation.quotationNumber}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                {meta.label}
              </span>
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-neutral-400">
              Issued {formatFullDate(quotation.createdAt)} ·{" "}
              {formatINR(quotation.grandTotal, 0)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="hidden md:inline-flex"
            onClick={onForward}
          >
            <Forward className="h-3.5 w-3.5" />
            Forward
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={loading || Boolean(error) || downloading}
            onClick={handleDownload}
          >
            {downloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            {downloading ? "Generating…" : "Download PDF"}
          </Button>
        </div>
      </div>

      {/* Linked forwarded proposals strip */}
      {linkedProposals.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 dark:border-neutral-800 dark:bg-neutral-900">
          <span className="text-[11px] font-medium text-slate-400">
            Forwarded:
          </span>
          {linkedProposals.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onOpenProposal(p.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80 ${
                PROPOSAL_STATUS_META[p.status].badgeClass
              }`}
            >
              <Send className="h-3 w-3" />
              <span>{p.proposalNumber}</span>
              <span className="hidden text-[10px] opacity-75 sm:inline">
                ({p.client.name || p.client.company || "Client"} ·{" "}
                {formatINR(p.grandTotal, 0)})
              </span>
              <ArrowUpRight className="hidden h-3 w-3 md:inline" />
            </button>
          ))}
        </div>
      )}

      {/* Inline Template Preview Canvas */}
      <div
        ref={containerRef}
        className="relative flex min-h-[540px] justify-center overflow-x-hidden rounded-2xl border border-slate-200/80 bg-[#eef2f6] p-3 dark:border-neutral-800 dark:bg-neutral-900"
      >
        {loading && !error && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[#eef2f6]/80 dark:bg-neutral-900/80">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 shadow-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Loading quotation preview…
            </div>
          </div>
        )}

        {error ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-neutral-200">
              {error}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={onBack}
            >
              Back to history
            </Button>
          </div>
        ) : (
          <div
            className="relative mx-auto overflow-hidden transition-opacity duration-200"
            style={{
              width: frameOuterW,
              height: frameOuterH,
              opacity: loading ? 0.35 : 1,
            }}
          >
            {srcDoc && (
              <iframe
                ref={iframeRef}
                title={`Quotation ${quotation.quotationNumber}`}
                srcDoc={srcDoc}
                onLoad={handleFrameLoad}
                scrolling="no"
                className="block origin-top-left border-0 bg-transparent"
                style={{
                  width: TEMPLATE_PAGE_W + PREVIEW_FRAME_PAD,
                  height: contentHeight,
                  transform: `scale(${scale})`,
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default QuotationTemplatePreview;
