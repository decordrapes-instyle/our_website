import "@fontsource/comfortaa/latin-400.css";
import "@fontsource/comfortaa/latin-500.css";
import "@fontsource/comfortaa/latin-600.css";
import "@fontsource/comfortaa/latin-700.css";
import "@fontsource/inter/latin-ext-400.css";
import "@fontsource/inter/latin-ext-600.css";
import "@fontsource/inter/latin-ext-700.css";

import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import type { Proposal, ProposalItem } from "../types/proposal";
import {
  buildUpiPaymentString,
  computeProposalTotals,
  formatDimensions,
  formatINRFixed,
  getLineSubtotal,
  getLineTax,
  getUnitDisplay,
  numberToWordsINR,
} from "./proposalMath";

const A4_W = 794;
const A4_H = 1123;
const PAD_X = 50;
const PAD_TOP = 46;
const PAD_BOTTOM = 52; // reserves room for footer line + page count
const CONTENT_W = A4_W - PAD_X * 2; // 694
const BODY_BOTTOM = A4_H - PAD_BOTTOM;

// Production attribution mark always shown quietly in the footer of every PDF page
const PRODUCTION_BRAND_NAME = "Decor Drapes Instyle";
const PRODUCTION_BRAND_URL = "https://www.decordrapesinstyle.com";
const PRODUCTION_LOGO_SOURCES = [
  "/logos/instyle-emblem.png",
  "https://res.cloudinary.com/dmiwq3l2s/image/upload/v1764768203/vfw82jmca7zl5p86czhy.png",
];

// Comfortaa drives all Latin/digit typography; Inter seamlessly covers ₹ (U+20B9).
const FONT_FAMILY = '"Comfortaa", "Inter", system-ui, -apple-system, sans-serif';

interface PdfLink {
  x: number;
  y: number;
  w: number;
  h: number;
  url: string;
}

interface TableColumn {
  key: "index" | "item" | "measure" | "qty" | "rate" | "gst" | "amount";
  label: string;
  width: number;
  align: "left" | "center" | "right";
}

interface MeasuredLineItem {
  index: number;
  item: ProposalItem;
  titleLines: string[];
  metaLines: string[];
  dimLine: string;
  noteLines: string[];
  height: number;
}

interface TermsChunk {
  items: string[];
  isContinuation: boolean;
}

type PageSection =
  | { kind: "heroHeader" }
  | { kind: "table"; rows: MeasuredLineItem[]; isContinuation: boolean }
  | { kind: "summary" }
  | { kind: "paymentAndNotes" }
  | { kind: "terms"; chunk: TermsChunk }
  | { kind: "signature" };

interface PageLayout {
  pageNumber: number;
  sections: PageSection[];
  links: PdfLink[];
}

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: 400 | 500 | 600 | 700,
  sizePx: number
): void {
  ctx.font = `${weight} ${sizePx}px ${FONT_FAMILY}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || "#0f172a").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return `rgba(15, 23, 42, ${alpha})`;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function formatDateNice(ts: number): string {
  return new Date(ts).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInitials(name: string): string {
  const parts = (name || "PR")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "PR";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
}

async function ensureFontsLoaded(): Promise<void> {
  if (!document.fonts) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('400 12px "Comfortaa"'),
        document.fonts.load('500 12px "Comfortaa"'),
        document.fonts.load('600 12px "Comfortaa"'),
        document.fonts.load('700 14px "Comfortaa"'),
        document.fonts.load('400 12px "Inter"', "₹"),
        document.fonts.load('600 12px "Inter"', "₹"),
        document.fonts.load('700 14px "Inter"', "₹"),
        document.fonts.ready,
      ]),
      new Promise<void>((resolve) => setTimeout(resolve, 1800)),
    ]);
  } catch {
    // proceed with whatever fonts are available
  }
}

function loadImage(src?: string): Promise<HTMLImageElement | null> {
  if (!src || !src.trim()) return Promise.resolve(null);
  const url = src.trim();
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith("data:") && !url.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = url;
  });
}

async function generateQrImage(text: string): Promise<HTMLImageElement | null> {
  if (!text) return null;
  try {
    const dataUrl = await QRCode.toDataURL(text, {
      margin: 1,
      width: 240,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "M",
    });
    return loadImage(dataUrl);
  } catch {
    return null;
  }
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 8
): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) {
        lines.push(line);
        if (lines.length >= maxLines) {
          let last = lines[maxLines - 1];
          while (last.length > 2 && ctx.measureText(`${last}…`).width > maxWidth) {
            last = last.slice(0, -1);
          }
          lines[maxLines - 1] = `${last.trimEnd()}…`;
          return lines;
        }
      }
      if (ctx.measureText(word).width > maxWidth) {
        let piece = "";
        for (const ch of word) {
          if (ctx.measureText(piece + ch).width > maxWidth && piece) {
            lines.push(piece);
            piece = ch;
            if (lines.length >= maxLines) return lines;
          } else {
            piece += ch;
          }
        }
        line = piece;
      } else {
        line = word;
      }
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function buildColumns(proposal: Proposal): TableColumn[] {
  const showGst = proposal.options.showGstColumn;
  const cols: TableColumn[] = [
    { key: "index", label: "#", width: 34, align: "center" },
    {
      key: "item",
      label: "Item & Specification",
      width: showGst ? 250 : 300,
      align: "left",
    },
    {
      key: "measure",
      label: "Measure",
      width: showGst ? 84 : 92,
      align: "center",
    },
    {
      key: "qty",
      label: "Qty",
      width: 48,
      align: "center",
    },
    {
      key: "rate",
      label: "Rate",
      width: 92,
      align: "right",
    },
  ];
  if (showGst) {
    cols.push({ key: "gst", label: "GST", width: 82, align: "right" });
  }
  cols.push({
    key: "amount",
    label: "Amount",
    width: showGst ? 104 : 128,
    align: "right",
  });
  return cols;
}

function measureLineItems(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  columns: TableColumn[]
): MeasuredLineItem[] {
  const itemCol = columns.find((c) => c.key === "item")!;
  const maxTextW = itemCol.width - 20;

  return proposal.items.map((item, idx) => {
    setFont(ctx, 600, 11);
    const titleLines = wrapText(ctx, item.productName || `Item ${idx + 1}`, maxTextW, 3);

    setFont(ctx, 400, 9);
    const meta = [item.productCategory, item.productCode].filter(Boolean).join(" · ");
    const metaLines = meta ? wrapText(ctx, meta, maxTextW, 2) : [];

    const dimLine = proposal.options.showDimensions ? formatDimensions(item) : "";

    setFont(ctx, 400, 8.5);
    const noteLines = item.notes ? wrapText(ctx, item.notes, maxTextW, 2) : [];

    let h = 10; // top pad
    h += Math.max(1, titleLines.length) * 15;
    if (metaLines.length) h += 3 + metaLines.length * 12;
    if (dimLine) h += 4 + 14;
    if (noteLines.length) h += 3 + noteLines.length * 12;
    h += 10; // bottom pad

    return {
      index: idx + 1,
      item,
      titleLines,
      metaLines,
      dimLine,
      noteLines,
      height: Math.max(42, h),
    };
  });
}

function measureHeroHeight(ctx: CanvasRenderingContext2D, proposal: Proposal): number {
  const isStudio = proposal.templateId === "studio";
  // Top sender/proposal band + client/from band + spacer (leaves room for horizontal logos / colored header band)
  setFont(ctx, 400, 9.5);
  const addrLines = wrapText(ctx, proposal.client.address || "", 280, 3);
  const senderAddrLines = wrapText(ctx, proposal.sender.address || "", 280, 3);
  const extraAddr = Math.max(addrLines.length, senderAddrLines.length, 1);
  if (isStudio) {
    return 134 + 94 + Math.max(0, extraAddr - 1) * 13 + 22;
  }
  return 132 + 88 + Math.max(0, extraAddr - 1) * 13 + 26;
}

function measureSummaryHeight(proposal: Proposal): number {
  const totals = computeProposalTotals(proposal.items, proposal.discountAmount);
  let rows = 2; // subtotal + grand total
  if (totals.discountAmount > 0) rows += 1;
  if (totals.taxAmount > 0 || proposal.options.showGstColumn) rows += 1;
  const wordsExtra = proposal.options.showAmountInWords ? 30 : 0;
  return proposal.templateId === "studio"
    ? Math.max(132, rows * 25 + 48 + wordsExtra)
    : Math.max(114, rows * 24 + 40 + wordsExtra);
}

function measurePaymentAndNotesHeight(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal
): number {
  const hasPay =
    proposal.options.showPaymentDetails &&
    Boolean(
      proposal.sender.bankName ||
        proposal.sender.accountNumber ||
        proposal.sender.ifsc ||
        proposal.sender.upiId
    );
  const hasNotes = Boolean(proposal.notes?.trim());
  if (!hasPay && !hasNotes) return 0;

  let notesH = 0;
  if (hasNotes) {
    setFont(ctx, 400, 9.5);
    const lines = wrapText(ctx, proposal.notes, hasPay ? 320 : CONTENT_W - 24, 6);
    notesH = 26 + lines.length * 14 + 14;
  }

  let payH = 0;
  if (hasPay) {
    payH = proposal.options.showPaymentQr && proposal.sender.upiId ? 124 : 92;
  }

  return Math.max(notesH, payH) + 18;
}

function measureTermLines(
  ctx: CanvasRenderingContext2D,
  term: string,
  maxWidth: number
): string[] {
  setFont(ctx, 400, 9);
  return wrapText(ctx, term, maxWidth, 4);
}

function measureSignatureHeight(proposal: Proposal): number {
  return proposal.options.showSignatureBlock ? 82 : 0;
}

const TABLE_HEAD_H = 34;
const RUNNING_HEADER_H = 44;

/**
 * Smart multi-page pagination engine:
 * - Keeps every row intact (no mid-row splits)
 * - Repeats table column header on continuation pages
 * - Pulls 1-2 rows if needed to avoid a lonely Totals block
 * - Splits Terms cleanly between bullet items without orphaning its heading
 */
function paginateProposal(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  measuredRows: MeasuredLineItem[]
): PageLayout[] {
  const pages: PageLayout[] = [];
  let pageNumber = 1;
  let sections: PageSection[] = [{ kind: "heroHeader" }];
  let cursorY = PAD_TOP + measureHeroHeight(ctx, proposal);

  const flushPage = () => {
    pages.push({ pageNumber, sections, links: [] });
    pageNumber += 1;
    sections = [];
    cursorY = PAD_TOP + RUNNING_HEADER_H;
  };

  // 1) Paginate line items cleanly
  const rowPages: MeasuredLineItem[][] = [];
  let currentBatch: MeasuredLineItem[] = [];
  let simY = cursorY + TABLE_HEAD_H;

  for (const row of measuredRows) {
    if (simY + row.height > BODY_BOTTOM && currentBatch.length > 0) {
      rowPages.push(currentBatch);
      currentBatch = [];
      simY = PAD_TOP + RUNNING_HEADER_H + TABLE_HEAD_H;
    }
    currentBatch.push(row);
    simY += row.height;
  }
  if (currentBatch.length > 0) {
    rowPages.push(currentBatch);
  }

  // Balance table pages: avoid leaving a single lonely row on a continuation page
  if (rowPages.length >= 2) {
    const last = rowPages[rowPages.length - 1];
    const prev = rowPages[rowPages.length - 2];
    if (last.length === 1 && prev.length >= 4) {
      const moved = prev.pop();
      if (moved) last.unshift(moved);
    }
  }

  // Avoid orphan totals: if last batch ends too close to bottom so summary can't fit
  // AND there are >= 3 rows on that page, carry the last row with the summary onto next page.
  const summaryH = measureSummaryHeight(proposal);
  let movedRowForSummary: MeasuredLineItem | null = null;
  if (rowPages.length > 0) {
    const lastBatch = rowPages[rowPages.length - 1];
    const startY =
      rowPages.length === 1
        ? cursorY + TABLE_HEAD_H
        : PAD_TOP + RUNNING_HEADER_H + TABLE_HEAD_H;
    const endY = startY + lastBatch.reduce((s, r) => s + r.height, 0);
    if (endY + 14 + summaryH > BODY_BOTTOM && lastBatch.length >= 3) {
      movedRowForSummary = lastBatch.pop() || null;
    }
  }

  rowPages.forEach((batch, idx) => {
    if (idx > 0) flushPage();
    sections.push({ kind: "table", rows: batch, isContinuation: idx > 0 });
    cursorY += TABLE_HEAD_H + batch.reduce((s, r) => s + r.height, 0) + 14;
  });

  if (movedRowForSummary) {
    flushPage();
    sections.push({
      kind: "table",
      rows: [movedRowForSummary],
      isContinuation: true,
    });
    cursorY += TABLE_HEAD_H + movedRowForSummary.height + 14;
  }

  // 2) Totals / Summary (atomic block)
  if (cursorY + summaryH > BODY_BOTTOM && sections.length > 0) {
    flushPage();
  }
  sections.push({ kind: "summary" });
  cursorY += summaryH + 12;

  // 3) Payment Details + Notes (atomic block)
  const payNotesH = measurePaymentAndNotesHeight(ctx, proposal);
  if (payNotesH > 0) {
    if (cursorY + payNotesH > BODY_BOTTOM && sections.length > 0) {
      flushPage();
    }
    sections.push({ kind: "paymentAndNotes" });
    cursorY += payNotesH + 10;
  }

  // 4) Terms & Conditions (keeps heading + >= 2 items together when possible)
  const terms = (proposal.terms || []).map((t) => t.trim()).filter(Boolean);
  if (terms.length > 0) {
    const termsHeadingH = 28;
    const lineMaxW = CONTENT_W - 22;
    let remaining = [...terms];
    let isContinuation = false;

    while (remaining.length > 0) {
      const firstBatchHeights = remaining.map(
        (t) => measureTermLines(ctx, t, lineMaxW).length * 13.5 + 5
      );
      const minNeeded =
        termsHeadingH +
        (firstBatchHeights[0] || 0) +
        (remaining.length > 1 ? firstBatchHeights[1] : 0) +
        12;

      if (cursorY + minNeeded > BODY_BOTTOM && sections.length > 0) {
        flushPage();
      }

      const fitItems: string[] = [];
      let usedH = termsHeadingH;
      for (let i = 0; i < remaining.length; i++) {
        const itemH = firstBatchHeights[i];
        if (usedH + itemH > BODY_BOTTOM - cursorY - 6 && fitItems.length > 0) {
          break;
        }
        fitItems.push(remaining[i]);
        usedH += itemH;
      }

      // Avoid leaving a single orphaned bullet on the next page when balancing is easy
      const leftover = remaining.length - fitItems.length;
      if (leftover === 1 && fitItems.length >= 3) {
        fitItems.pop();
      }

      sections.push({
        kind: "terms",
        chunk: { items: fitItems, isContinuation },
      });
      cursorY += usedH + 14;
      remaining = remaining.slice(fitItems.length);
      isContinuation = true;
    }
  }

  // 5) Signature block (never create an empty page containing only a signature line)
  const sigH = measureSignatureHeight(proposal);
  if (sigH > 0) {
    if (cursorY + sigH > BODY_BOTTOM && sections.length > 0) {
      const lastSection = sections[sections.length - 1];
      let pulled: PageSection | null = null;
      if (lastSection.kind === "terms" && lastSection.chunk.items.length >= 2) {
        // Carry the final bullet item with the signature onto the next page
        const carriedBullet = lastSection.chunk.items.pop();
        if (carriedBullet) {
          pulled = {
            kind: "terms",
            chunk: { items: [carriedBullet], isContinuation: true },
          };
        }
      } else if (
        (lastSection.kind === "paymentAndNotes" || lastSection.kind === "summary") &&
        sections.length >= 2
      ) {
        pulled = sections.pop() || null;
      }
      flushPage();
      if (pulled) sections.push(pulled);
    }
    sections.push({ kind: "signature" });
  }

  pages.push({ pageNumber, sections, links: [] });
  return pages;
}

/* ------------------------------------------------------------------ */
/* Logo background analyzer & shared drawing helpers                   */
/* ------------------------------------------------------------------ */

interface LogoSurfaceInfo {
  bgHex: string | null;
  isDark: boolean;
  isHorizontal: boolean;
}

function analyzeLogoSurface(logo: HTMLImageElement | null): LogoSurfaceInfo {
  if (!logo || !logo.naturalWidth || !logo.naturalHeight) {
    return { bgHex: null, isDark: false, isHorizontal: false };
  }
  const isHorizontal = logo.naturalWidth / logo.naturalHeight >= 1.55;

  try {
    const sampleSize = 48;
    const probe = document.createElement("canvas");
    probe.width = sampleSize;
    probe.height = sampleSize;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    if (!pctx) return { bgHex: null, isDark: false, isHorizontal };

    pctx.drawImage(logo, 0, 0, sampleSize, sampleSize);
    const data = pctx.getImageData(0, 0, sampleSize, sampleSize).data;

    // Sample all border pixels along all 4 edges (2px deep for safety against anti-aliasing)
    const opaqueSamples: Array<[number, number, number]> = [];
    let totalBorder = 0;
    let transparentBorder = 0;

    for (let y = 0; y < sampleSize; y++) {
      for (let x = 0; x < sampleSize; x++) {
        const isEdge =
          x < 2 || x >= sampleSize - 2 || y < 2 || y >= sampleSize - 2;
        if (!isEdge) continue;
        totalBorder += 1;
        const idx = (y * sampleSize + x) * 4;
        const a = data[idx + 3];
        if (a < 210) {
          transparentBorder += 1;
        } else {
          opaqueSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
        }
      }
    }

    // Mostly transparent logo -> keep clean white header
    if (
      totalBorder === 0 ||
      transparentBorder / totalBorder > 0.35 ||
      opaqueSamples.length < 16
    ) {
      return { bgHex: null, isDark: false, isHorizontal };
    }

    // Compute average edge color
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (const [r, g, b] of opaqueSamples) {
      sumR += r;
      sumG += g;
      sumB += b;
    }
    const avgR = sumR / opaqueSamples.length;
    const avgG = sumG / opaqueSamples.length;
    const avgB = sumB / opaqueSamples.length;

    // Verify edge color is reasonably uniform (solid background, not a busy photo)
    let varianceSum = 0;
    for (const [r, g, b] of opaqueSamples) {
      varianceSum +=
        Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
    }
    const meanDist = varianceSum / opaqueSamples.length;
    if (meanDist > 42) {
      return { bgHex: null, isDark: false, isHorizontal };
    }

    // Skip near-pure white backgrounds — already blends seamlessly with white PDF paper
    if (avgR >= 243 && avgG >= 243 && avgB >= 243) {
      return { bgHex: null, isDark: false, isHorizontal };
    }

    const r = Math.round(avgR);
    const g = Math.round(avgG);
    const b = Math.round(avgB);
    const toHex = (n: number) => n.toString(16).padStart(2, "0");
    const bgHex = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return { bgHex, isDark: luminance < 148, isHorizontal };
  } catch {
    // Tainted canvas (external image without CORS) — keep clean default header
    return { bgHex: null, isDark: false, isHorizontal };
  }
}

function drawLogoMark(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  businessName: string,
  x: number,
  y: number,
  maxW: number,
  maxH: number,
  accent: string
): { width: number; height: number } {
  if (logo) {
    const ratio = Math.min(maxW / logo.naturalWidth, maxH / logo.naturalHeight);
    const dw = Math.max(1, logo.naturalWidth * ratio);
    const dh = Math.max(1, logo.naturalHeight * ratio);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(logo, x, y + (maxH - dh) / 2, dw, dh);
    ctx.restore();
    return { width: dw, height: dh };
  }
  const box = Math.min(maxH, 46);
  drawRoundedRect(ctx, x, y, box, box, 10);
  ctx.fillStyle = accent;
  ctx.fill();
  setFont(ctx, 700, 15);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(getInitials(businessName), x + box / 2, y + box / 2 + 1);
  return { width: box, height: box };
}

function drawRunningHeader(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  accent: string,
  logoSurface: LogoSurfaceInfo
): void {
  const isStudio = proposal.templateId === "studio";
  const bandBg = logoSurface.bgHex;
  const textPrimary = bandBg
    ? logoSurface.isDark
      ? "#ffffff"
      : "#0f172a"
    : "#0f172a";
  const textMuted = bandBg
    ? logoSurface.isDark
      ? "rgba(255,255,255,0.78)"
      : "rgba(15,23,42,0.7)"
    : "#64748b";

  ctx.save();
  if (bandBg) {
    ctx.fillStyle = bandBg;
    ctx.fillRect(0, 0, A4_W, PAD_TOP + 30);
  }
  ctx.textBaseline = "middle";
  setFont(ctx, 700, 10);
  ctx.fillStyle = textPrimary;
  ctx.textAlign = "left";
  ctx.fillText(
    proposal.sender.businessName || "Proposal",
    PAD_X,
    bandBg ? (PAD_TOP + 30) / 2 : PAD_TOP + 12
  );

  setFont(ctx, 500, 9);
  ctx.fillStyle = textMuted;
  ctx.textAlign = "right";
  const rightMeta = [
    proposal.proposalNumber,
    proposal.client.name || proposal.client.company,
  ]
    .filter(Boolean)
    .join("  ·  ");
  ctx.fillText(
    rightMeta,
    A4_W - PAD_X,
    bandBg ? (PAD_TOP + 30) / 2 : PAD_TOP + 12
  );

  if (!bandBg) {
    ctx.strokeStyle = isStudio ? "#cbd5e1" : "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, PAD_TOP + 28);
    ctx.lineTo(A4_W - PAD_X, PAD_TOP + 28);
    ctx.stroke();
  }
  void accent;
  ctx.restore();
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  productionLogo: HTMLImageElement | null,
  pageNumber: number,
  totalPages: number,
  links: PdfLink[]
): void {
  ctx.save();
  const y = A4_H - 34;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y - 12);
  ctx.lineTo(A4_W - PAD_X, y - 12);
  ctx.stroke();

  // Left: small production attribution logo + "Production from Decor Drapes Instyle"
  let attrX = PAD_X;
  const centerY = y + 3;
  const logoSize = 15;
  if (productionLogo) {
    const ratio = Math.min(
      logoSize / productionLogo.naturalWidth,
      logoSize / productionLogo.naturalHeight
    );
    const dw = Math.max(1, productionLogo.naturalWidth * ratio);
    const dh = Math.max(1, productionLogo.naturalHeight * ratio);
    ctx.globalAlpha = 0.88;
    ctx.drawImage(productionLogo, attrX, centerY - dh / 2, dw, dh);
    ctx.globalAlpha = 1;
    attrX += dw + 6;
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  setFont(ctx, 400, 7.6);
  ctx.fillStyle = "#94a3b8";
  const prefixText = "Production from ";
  ctx.fillText(prefixText, attrX, centerY);
  const prefixW = ctx.measureText(prefixText).width;

  setFont(ctx, 600, 7.6);
  ctx.fillStyle = "#64748b";
  ctx.fillText(PRODUCTION_BRAND_NAME, attrX + prefixW, centerY);
  const brandW = ctx.measureText(PRODUCTION_BRAND_NAME).width;

  links.push({
    x: PAD_X,
    y: centerY - 9,
    w: attrX - PAD_X + prefixW + brandW,
    h: 18,
    url: PRODUCTION_BRAND_URL,
  });

  // Subtle doc ref centered quietly
  if (proposal.proposalNumber) {
    ctx.textAlign = "center";
    setFont(ctx, 400, 7.3);
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(proposal.proposalNumber, A4_W / 2, centerY);
  }

  // Right: continuation hint (on multi-page non-final pages) + Page X of Y
  ctx.textAlign = "right";
  const pageText = `Page ${pageNumber} of ${totalPages}`;
  setFont(ctx, 500, 7.8);
  ctx.fillStyle = "#64748b";
  ctx.fillText(pageText, A4_W - PAD_X, centerY);

  if (pageNumber < totalPages) {
    const pageTextW = ctx.measureText(pageText).width;
    setFont(ctx, 400, 7.2);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("Continued →  ·  ", A4_W - PAD_X - pageTextW, centerY);
  }

  ctx.restore();
}

async function loadProductionLogo(): Promise<HTMLImageElement | null> {
  for (const src of PRODUCTION_LOGO_SOURCES) {
    const img = await loadImage(src);
    if (img) return img;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Template 1: Editorial Minimal                                       */
/* ------------------------------------------------------------------ */

function drawEditorialHero(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  logo: HTMLImageElement | null,
  logoSurface: LogoSurfaceInfo,
  accent: string,
  links: PdfLink[]
): number {
  const hasLogo = Boolean(logo);
  const bandBg = logoSurface.bgHex;
  const bandH = bandBg ? 148 : 0;
  const y = bandBg ? 30 : PAD_TOP;

  // Seamless full-width colored header band when logo carries a solid background (NO line above logo)
  if (bandBg) {
    ctx.fillStyle = bandBg;
    ctx.fillRect(0, 0, A4_W, bandH);
  }

  const headPrimary = bandBg
    ? logoSurface.isDark
      ? "#ffffff"
      : "#0f172a"
    : "#0f172a";
  const headMuted = bandBg
    ? logoSurface.isDark
      ? "rgba(255,255,255,0.78)"
      : "rgba(15,23,42,0.72)"
    : "#64748b";
  const headAccent = bandBg
    ? logoSurface.isDark
      ? "rgba(255,255,255,0.78)"
      : "#0f172a"
    : accent;

  // Left: big crisp logo lockup aligned mathematically with its text AND the right proposal block
  const hideName = Boolean(hasLogo && proposal.sender.hideBusinessNameInHeader);
  const isStackedHorizontal = hasLogo && logoSurface.isHorizontal;
  const hasTagline = Boolean(proposal.sender.tagline?.trim());
  const logoMaxW = hasLogo
    ? isStackedHorizontal
      ? hideName
        ? 290
        : 260
      : hideName
      ? 96
      : 84
    : 46;
  const logoMaxH = hasLogo
    ? isStackedHorizontal
      ? hideName
        ? 70
        : 54
      : hideName
      ? 84
      : 74
    : 46;

  const textStackH =
    (!hideName ? (isStackedHorizontal ? 16 : 20) : 0) +
    (!hideName && hasTagline ? 6 : 0) +
    (hasTagline ? 12 : 0);
  const rightBlockH = 82;
  const leftBlockH = isStackedHorizontal
    ? logoMaxH + (textStackH > 0 ? 10 + textStackH : 0)
    : Math.max(logoMaxH, textStackH);
  const rowH = Math.max(leftBlockH, rightBlockH);
  const rowCenterY = bandBg ? bandH / 2 : y + rowH / 2;

  const logoDrawY = isStackedHorizontal
    ? Math.round(rowCenterY - leftBlockH / 2)
    : Math.round(rowCenterY - logoMaxH / 2);

  const drawn = drawLogoMark(
    ctx,
    logo,
    proposal.sender.businessName,
    PAD_X,
    logoDrawY,
    logoMaxW,
    logoMaxH,
    accent
  );

  const nameX = isStackedHorizontal ? PAD_X : PAD_X + drawn.width + 18;
  const nameY = isStackedHorizontal
    ? logoDrawY + logoMaxH + 10
    : Math.round(rowCenterY - textStackH / 2);
  const maxNameW = isStackedHorizontal ? 380 : 380 - drawn.width;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let edTextY = nameY;
  if (!hideName) {
    setFont(ctx, 700, isStackedHorizontal ? 14 : 17);
    ctx.fillStyle = headPrimary;
    const nameLine =
      wrapText(
        ctx,
        proposal.sender.businessName || "Your Business Name",
        Math.max(180, maxNameW),
        1
      )[0] || "Your Business Name";
    ctx.fillText(nameLine, nameX, edTextY);
    edTextY += (isStackedHorizontal ? 16 : 20) + 6;
  }

  if (hasTagline) {
    setFont(ctx, 400, 9.5);
    ctx.fillStyle = headMuted;
    const tagLine =
      wrapText(ctx, proposal.sender.tagline, Math.max(180, maxNameW), 1)[0] || "";
    ctx.fillText(tagLine, nameX, edTextY);
  }

  // Right: PROPOSAL title + metadata centered on the exact same vertical axis
  const validUntil = proposal.createdAt + (proposal.validDays || 7) * 86400000;
  const rightTopY = Math.round(rowCenterY - rightBlockH / 2);
  ctx.textAlign = "right";
  setFont(ctx, 600, 9);
  ctx.fillStyle = headAccent;
  ctx.fillText("P R O P O S A L", A4_W - PAD_X, rightTopY);

  setFont(ctx, 700, 18);
  ctx.fillStyle = headPrimary;
  ctx.fillText(proposal.proposalNumber || "PR-DRAFT", A4_W - PAD_X, rightTopY + 18);

  setFont(ctx, 400, 9.5);
  ctx.fillStyle = headMuted;
  ctx.fillText(`Issued  ${formatDateNice(proposal.createdAt)}`, A4_W - PAD_X, rightTopY + 46);
  ctx.fillText(`Valid until  ${formatDateNice(validUntil)}`, A4_W - PAD_X, rightTopY + 62);

  let nextY = bandBg ? bandH + 22 : y + rowH + 22;

  if (!bandBg) {
    // Subtle divider below header
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, nextY);
    ctx.lineTo(A4_W - PAD_X, nextY);
    ctx.stroke();
    nextY += 18;
  }

  // Two open columns: Prepared For / From
  const colW = (CONTENT_W - 44) / 2;
  const rightX = PAD_X + colW + 44;

  // Left: Prepared For
  ctx.textAlign = "left";
  setFont(ctx, 600, 8);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("PREPARED FOR", PAD_X, nextY);

  let cy = nextY + 16;
  setFont(ctx, 700, 12.5);
  ctx.fillStyle = "#0f172a";
  ctx.fillText(
    proposal.client.name || proposal.client.company || "Valued Client",
    PAD_X,
    cy
  );
  cy += 18;

  setFont(ctx, 500, 9.5);
  ctx.fillStyle = "#475569";
  if (proposal.client.company && proposal.client.name) {
    ctx.fillText(proposal.client.company, PAD_X, cy);
    cy += 14;
  }
  setFont(ctx, 400, 9);
  ctx.fillStyle = "#64748b";
  const clientAddr = wrapText(ctx, proposal.client.address || "", colW, 3);
  clientAddr.forEach((line) => {
    ctx.fillText(line, PAD_X, cy);
    cy += 13;
  });
  const clientMeta = [
    proposal.client.phone,
    proposal.client.email,
    proposal.client.gstin ? `GSTIN: ${proposal.client.gstin}` : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  if (clientMeta) {
    wrapText(ctx, clientMeta, colW, 2).forEach((line) => {
      ctx.fillText(line, PAD_X, cy);
      cy += 13;
    });
  }

  // Right: From
  setFont(ctx, 600, 8);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("FROM", rightX, nextY);

  let sy = nextY + 16;
  setFont(ctx, 600, 10.5);
  ctx.fillStyle = "#0f172a";
  ctx.fillText(proposal.sender.businessName || "—", rightX, sy);
  sy += 16;

  setFont(ctx, 400, 9);
  ctx.fillStyle = "#64748b";
  const senderAddr = wrapText(ctx, proposal.sender.address || "", colW, 3);
  senderAddr.forEach((line) => {
    ctx.fillText(line, rightX, sy);
    sy += 13;
  });
  if (proposal.sender.phone) {
    ctx.fillText(proposal.sender.phone, rightX, sy);
    links.push({
      x: rightX,
      y: sy,
      w: Math.min(colW, ctx.measureText(proposal.sender.phone).width),
      h: 12,
      url: `tel:${proposal.sender.phone.replace(/[^\d+]/g, "")}`,
    });
    sy += 13;
  }
  if (proposal.sender.email) {
    ctx.fillText(proposal.sender.email, rightX, sy);
    links.push({
      x: rightX,
      y: sy,
      w: Math.min(colW, ctx.measureText(proposal.sender.email).width),
      h: 12,
      url: `mailto:${proposal.sender.email}`,
    });
    sy += 13;
  }
  if (proposal.sender.gstin) {
    ctx.fillText(`GSTIN: ${proposal.sender.gstin}`, rightX, sy);
    sy += 13;
  }

  return Math.max(cy, sy) + 22;
}

/* ------------------------------------------------------------------ */
/* Template 2: Structured Studio                                       */
/* ------------------------------------------------------------------ */

function drawStudioHero(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  logo: HTMLImageElement | null,
  logoSurface: LogoSurfaceInfo,
  accent: string,
  links: PdfLink[]
): number {
  const totals = computeProposalTotals(proposal.items, proposal.discountAmount);
  const validUntil = proposal.createdAt + (proposal.validDays || 7) * 86400000;
  const bandBg = logoSurface.bgHex;
  const bandH = bandBg ? 156 : 0;
  let y = bandBg ? 30 : PAD_TOP;

  // Seamless full-width colored header band matching the logo background (NO line above logo)
  if (bandBg) {
    ctx.fillStyle = bandBg;
    ctx.fillRect(0, 0, A4_W, bandH);
  }

  const headPrimary = bandBg
    ? logoSurface.isDark
      ? "#ffffff"
      : "#0f172a"
    : "#0f172a";
  const headMuted = bandBg
    ? logoSurface.isDark
      ? "rgba(255,255,255,0.78)"
      : "rgba(15,23,42,0.72)"
    : "#64748b";

  // Left: big crisp logo lockup aligned vertically with text stack AND right meta box
  const hideName = Boolean(logo && proposal.sender.hideBusinessNameInHeader);
  const isStackedHorizontal = Boolean(logo) && logoSurface.isHorizontal;
  const sContact = [proposal.sender.phone, proposal.sender.email]
    .filter(Boolean)
    .join("  ·  ");
  const sTextLines =
    (!hideName ? 19 : 0) +
    (proposal.sender.tagline ? 13 : 0) +
    (sContact ? 13 : 0) +
    (proposal.sender.gstin ? 13 : 0);

  const logoMaxW = logo
    ? isStackedHorizontal
      ? hideName
        ? 275
        : 250
      : hideName
      ? 90
      : 78
    : 46;
  const logoMaxH = logo
    ? isStackedHorizontal
      ? hideName
        ? 64
        : 54
      : hideName
      ? 80
      : 72
    : 46;

  const metaH = 92;
  const leftTotalH = isStackedHorizontal
    ? logoMaxH + (sTextLines > 0 ? 8 + sTextLines : 0)
    : Math.max(logoMaxH, sTextLines);
  const studioRowH = Math.max(leftTotalH, metaH);
  const rowCenterY = bandBg ? bandH / 2 : y + studioRowH / 2;

  const logoDrawY = isStackedHorizontal
    ? Math.round(rowCenterY - leftTotalH / 2)
    : Math.round(rowCenterY - logoMaxH / 2);

  const drawn = drawLogoMark(
    ctx,
    logo,
    proposal.sender.businessName,
    PAD_X,
    logoDrawY,
    logoMaxW,
    logoMaxH,
    accent
  );

  const leftTextX = isStackedHorizontal ? PAD_X : PAD_X + drawn.width + 18;
  const leftTextY = isStackedHorizontal
    ? logoDrawY + logoMaxH + 8
    : Math.round(rowCenterY - sTextLines / 2);
  const maxLeftW = isStackedHorizontal ? 380 : 380 - drawn.width;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  let sLineY = leftTextY;
  if (!hideName) {
    setFont(ctx, 700, isStackedHorizontal ? 14 : 15.5);
    ctx.fillStyle = headPrimary;
    const sNameLine =
      wrapText(
        ctx,
        proposal.sender.businessName || "Your Business Name",
        Math.max(170, maxLeftW),
        1
      )[0] || "Your Business Name";
    ctx.fillText(sNameLine, leftTextX, leftTextY);
    sLineY = leftTextY + 19;
  }
  setFont(ctx, 400, 8.8);
  ctx.fillStyle = headMuted;
  if (proposal.sender.tagline) {
    ctx.fillText(proposal.sender.tagline, leftTextX, sLineY);
    sLineY += 13;
  }
  if (sContact) {
    ctx.fillText(sContact, leftTextX, sLineY);
    if (proposal.sender.email) {
      links.push({
        x: leftTextX,
        y: sLineY,
        w: 240,
        h: 12,
        url: `mailto:${proposal.sender.email}`,
      });
    }
    sLineY += 13;
  }
  if (proposal.sender.gstin) {
    ctx.fillText(`GSTIN: ${proposal.sender.gstin}`, leftTextX, sLineY);
  }

  // Right: Framed meta box centered on the exact same vertical axis
  const metaW = 240;
  const metaX = A4_W - PAD_X - metaW;
  const metaY = Math.round(rowCenterY - metaH / 2);
  drawRoundedRect(ctx, metaX, metaY, metaW, metaH, 10);
  if (bandBg) {
    ctx.fillStyle = logoSurface.isDark
      ? "rgba(255,255,255,0.12)"
      : "rgba(255,255,255,0.68)";
    ctx.fill();
    ctx.strokeStyle = logoSurface.isDark
      ? "rgba(255,255,255,0.22)"
      : "rgba(15,23,42,0.12)";
  } else {
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
  }
  ctx.lineWidth = 1;
  ctx.stroke();

  // Accent badge inside meta card
  drawRoundedRect(ctx, metaX + 14, metaY + 12, 76, 18, 9);
  ctx.fillStyle = bandBg
    ? logoSurface.isDark
      ? "rgba(255,255,255,0.18)"
      : "rgba(15,23,42,0.08)"
    : hexToRgba(accent, 0.1);
  ctx.fill();
  setFont(ctx, 700, 7.5);
  ctx.fillStyle = bandBg ? headPrimary : accent;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PROPOSAL", metaX + 52, metaY + 21);

  ctx.textAlign = "right";
  setFont(ctx, 700, 12.5);
  ctx.fillStyle = headPrimary;
  ctx.fillText(proposal.proposalNumber || "PR-DRAFT", metaX + metaW - 14, metaY + 21);

  ctx.textBaseline = "top";
  const drawMetaRow = (label: string, val: string, ry: number) => {
    setFont(ctx, 500, 8.5);
    ctx.fillStyle = headMuted;
    ctx.textAlign = "left";
    ctx.fillText(label, metaX + 14, ry);
    setFont(ctx, 600, 8.5);
    ctx.fillStyle = headPrimary;
    ctx.textAlign = "right";
    ctx.fillText(val, metaX + metaW - 14, ry);
  };
  drawMetaRow("Issued", formatDateNice(proposal.createdAt), metaY + 44);
  drawMetaRow("Valid until", formatDateNice(validUntil), metaY + 61);
  if (proposal.sender.website) {
    drawMetaRow("Web", proposal.sender.website.replace(/^https?:\/\//, ""), metaY + 76);
  }

  y = bandBg ? bandH + 22 : y + studioRowH + 24;

  // Dual info cards: Client Card + Quote Snapshot Card
  const clientW = CONTENT_W - 210 - 14;
  const totalCardX = PAD_X + clientW + 14;
  const clientAddrLines = wrapText(ctx, proposal.client.address || "", clientW - 28, 3);
  const cardH = Math.max(82, 54 + Math.max(1, clientAddrLines.length) * 13);

  drawRoundedRect(ctx, PAD_X, y, clientW, cardH, 10);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  setFont(ctx, 600, 8);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("BILLED TO", PAD_X + 14, y + 12);

  setFont(ctx, 700, 11.5);
  ctx.fillStyle = "#0f172a";
  ctx.fillText(
    proposal.client.name || proposal.client.company || "Valued Client",
    PAD_X + 14,
    y + 27
  );

  let cy = y + 44;
  setFont(ctx, 400, 8.5);
  ctx.fillStyle = "#64748b";
  clientAddrLines.forEach((line) => {
    ctx.fillText(line, PAD_X + 14, cy);
    cy += 12.5;
  });
  const cMeta = [
    proposal.client.phone,
    proposal.client.email,
    proposal.client.gstin ? `GST: ${proposal.client.gstin}` : "",
  ]
    .filter(Boolean)
    .join("  ·  ");
  if (cMeta) {
    ctx.fillText(wrapText(ctx, cMeta, clientW - 28, 1)[0] || cMeta, PAD_X + 14, cy);
  }

  // Right snapshot total card
  drawRoundedRect(ctx, totalCardX, y, 210, cardH, 10);
  ctx.fillStyle = accent;
  ctx.fill();
  setFont(ctx, 600, 8);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fillText("ESTIMATED TOTAL", totalCardX + 16, y + 16);

  setFont(ctx, 700, 19);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(formatINRFixed(totals.grandTotal), totalCardX + 16, y + 34);

  setFont(ctx, 400, 8.5);
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.fillText(
    `${proposal.items.length} line item${proposal.items.length === 1 ? "" : "s"} · Incl. applicable taxes`,
    totalCardX + 16,
    y + cardH - 22
  );

  return y + cardH + 20;
}

/* ------------------------------------------------------------------ */
/* Table, Totals, Payment, Terms, Signature                            */
/* ------------------------------------------------------------------ */

function drawTable(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  columns: TableColumn[],
  rows: MeasuredLineItem[],
  startY: number,
  accent: string
): number {
  const isStudio = proposal.templateId === "studio";
  const totalH = TABLE_HEAD_H + rows.reduce((sum, r) => sum + r.height, 0);

  if (isStudio) {
    ctx.save();
    drawRoundedRect(ctx, PAD_X, startY, CONTENT_W, totalH, 10);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.clip();

    // Header fill
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(PAD_X, startY, CONTENT_W, TABLE_HEAD_H);
  } else {
    // Editorial: open hairline table
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(PAD_X, startY + TABLE_HEAD_H);
    ctx.lineTo(A4_W - PAD_X, startY + TABLE_HEAD_H);
    ctx.stroke();
  }

  // Draw column headers
  ctx.textBaseline = "middle";
  setFont(ctx, 600, 8.2);
  ctx.fillStyle = isStudio ? "#334155" : "#64748b";
  let hx = PAD_X;
  for (const col of columns) {
    const label = col.label.toUpperCase();
    ctx.textAlign = col.align;
    const tx =
      col.align === "left"
        ? hx + 10
        : col.align === "right"
        ? hx + col.width - 10
        : hx + col.width / 2;
    ctx.fillText(label, tx, startY + TABLE_HEAD_H / 2);
    hx += col.width;
  }

  // Draw rows
  let ry = startY + TABLE_HEAD_H;
  rows.forEach((row, rIdx) => {
    const lineSub = getLineSubtotal(row.item);
    const lineTax = getLineTax(row.item);
    const unitLabel = getUnitDisplay(row.item);

    let cx = PAD_X;
    for (const col of columns) {
      ctx.textAlign = col.align;
      if (col.key === "index") {
        setFont(ctx, 500, 9.5);
        ctx.fillStyle = "#94a3b8";
        ctx.textBaseline = "top";
        ctx.fillText(String(row.index).padStart(2, "0"), cx + col.width / 2, ry + 11);
      } else if (col.key === "item") {
        ctx.textBaseline = "top";
        let ty = ry + 10;
        setFont(ctx, 600, 10.5);
        ctx.fillStyle = "#0f172a";
        row.titleLines.forEach((line) => {
          ctx.fillText(line, cx + 10, ty);
          ty += 14.5;
        });
        if (row.metaLines.length) {
          ty += 2;
          setFont(ctx, 400, 8.5);
          ctx.fillStyle = "#64748b";
          row.metaLines.forEach((line) => {
            ctx.fillText(line, cx + 10, ty);
            ty += 11.5;
          });
        }
        if (row.dimLine) {
          ty += 3;
          setFont(ctx, 500, 8);
          const pillW = Math.min(col.width - 24, ctx.measureText(row.dimLine).width + 12);
          drawRoundedRect(ctx, cx + 10, ty - 1, pillW, 14, 4);
          ctx.fillStyle = "#f1f5f9";
          ctx.fill();
          ctx.fillStyle = "#475569";
          ctx.fillText(row.dimLine, cx + 16, ty + 2);
          ty += 15;
        }
        if (row.noteLines.length) {
          ty += 2;
          setFont(ctx, 400, 8.2);
          ctx.fillStyle = "#64748b";
          row.noteLines.forEach((line) => {
            ctx.fillText(line, cx + 10, ty);
            ty += 11.5;
          });
        }
      } else if (col.key === "measure") {
        setFont(ctx, 500, 9.2);
        ctx.fillStyle = "#334155";
        ctx.textBaseline = "top";
        const factor = Number(row.item.billingFactor || 0);
        const text = factor ? `${Number(factor.toFixed(2))} ${unitLabel}` : "—";
        ctx.fillText(text, cx + col.width / 2, ry + 11);
      } else if (col.key === "qty") {
        setFont(ctx, 500, 9.5);
        ctx.fillStyle = "#334155";
        ctx.textBaseline = "top";
        ctx.fillText(String(row.item.qty || 1), cx + col.width / 2, ry + 11);
      } else if (col.key === "rate") {
        setFont(ctx, 500, 9.5);
        ctx.fillStyle = "#334155";
        ctx.textBaseline = "top";
        ctx.fillText(formatINRFixed(row.item.sellingPrice), cx + col.width - 10, ry + 11);
      } else if (col.key === "gst") {
        setFont(ctx, 400, 8.8);
        ctx.fillStyle = "#475569";
        ctx.textBaseline = "top";
        if (row.item.gstRate > 0) {
          ctx.fillText(`${row.item.gstRate}%`, cx + col.width - 10, ry + 10);
          setFont(ctx, 400, 7.8);
          ctx.fillStyle = "#94a3b8";
          ctx.fillText(formatINRFixed(lineTax), cx + col.width - 10, ry + 23);
        } else {
          ctx.fillText("—", cx + col.width - 10, ry + 11);
        }
      } else if (col.key === "amount") {
        setFont(ctx, 600, 10);
        ctx.fillStyle = "#0f172a";
        ctx.textBaseline = "top";
        ctx.fillText(formatINRFixed(lineSub), cx + col.width - 10, ry + 11);
      }
      cx += col.width;
    }

    // Row divider
    if (rIdx < rows.length - 1 || !isStudio) {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(PAD_X, ry + row.height);
      ctx.lineTo(A4_W - PAD_X, ry + row.height);
      ctx.stroke();
    }
    ry += row.height;
  });

  ctx.restore();

  if (isStudio) {
    drawRoundedRect(ctx, PAD_X, startY, CONTENT_W, totalH, 10);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  return startY + totalH + 14;
}

function drawSummary(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  startY: number,
  accent: string
): number {
  const isStudio = proposal.templateId === "studio";
  const totals = computeProposalTotals(proposal.items, proposal.discountAmount);
  const blockW = 280;
  const blockX = A4_W - PAD_X - blockW;
  const y = startY;

  const lines: Array<{ label: string; value: string; muted?: boolean }> = [
    { label: "Subtotal", value: formatINRFixed(totals.subTotal) },
  ];
  if (totals.discountAmount > 0) {
    lines.push({
      label: "Discount",
      value: `− ${formatINRFixed(totals.discountAmount)}`,
      muted: true,
    });
  }
  if (totals.taxAmount > 0 || proposal.options.showGstColumn) {
    lines.push({ label: "Total GST", value: formatINRFixed(totals.taxAmount) });
  }

  const cardH = lines.length * 24 + 54;

  // Left side: Amount in words (quiet, editorial)
  if (proposal.options.showAmountInWords) {
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    setFont(ctx, 600, 8);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("AMOUNT IN WORDS", PAD_X, y + 10);

    setFont(ctx, 500, 10);
    ctx.fillStyle = "#334155";
    const words = wrapText(ctx, numberToWordsINR(totals.grandTotal), CONTENT_W - blockW - 36, 3);
    words.forEach((line, idx) => {
      ctx.fillText(line, PAD_X, y + 26 + idx * 15);
    });
  }

  if (isStudio) {
    drawRoundedRect(ctx, blockX, y, blockW, cardH, 10);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  let ty = y + (isStudio ? 14 : 6);
  lines.forEach((line) => {
    setFont(ctx, 400, 9.5);
    ctx.fillStyle = line.muted ? "#64748b" : "#475569";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(line.label, blockX + (isStudio ? 14 : 0), ty);

    setFont(ctx, 500, 9.5);
    ctx.fillStyle = line.muted ? "#64748b" : "#0f172a";
    ctx.textAlign = "right";
    ctx.fillText(line.value, blockX + blockW - (isStudio ? 14 : 0), ty);
    ty += 24;
  });

  // Grand total divider & emphasis
  if (isStudio) {
    ctx.fillStyle = accent;
    drawRoundedRect(ctx, blockX + 8, ty + 2, blockW - 16, 34, 8);
    ctx.fill();
    ctx.textBaseline = "middle";
    setFont(ctx, 600, 9.5);
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.textAlign = "left";
    ctx.fillText("Grand Total", blockX + 20, ty + 19);

    setFont(ctx, 700, 12.5);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.fillText(formatINRFixed(totals.grandTotal), blockX + blockW - 20, ty + 19);
    return y + cardH + 14;
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(blockX, ty + 2);
  ctx.lineTo(blockX + blockW, ty + 2);
  ctx.stroke();

  ctx.textBaseline = "top";
  setFont(ctx, 600, 10.5);
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "left";
  ctx.fillText("Grand Total", blockX, ty + 12);

  setFont(ctx, 700, 14.5);
  ctx.fillStyle = accent;
  ctx.textAlign = "right";
  ctx.fillText(formatINRFixed(totals.grandTotal), blockX + blockW, ty + 10);

  return Math.max(y + cardH, ty + 38) + 12;
}

function drawPaymentAndNotes(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  qrImg: HTMLImageElement | null,
  startY: number,
  links: PdfLink[]
): number {
  const hasPay =
    proposal.options.showPaymentDetails &&
    Boolean(
      proposal.sender.bankName ||
        proposal.sender.accountNumber ||
        proposal.sender.ifsc ||
        proposal.sender.upiId
    );
  const hasNotes = Boolean(proposal.notes?.trim());
  if (!hasPay && !hasNotes) return startY;

  const isStudio = proposal.templateId === "studio";
  const totals = computeProposalTotals(proposal.items, proposal.discountAmount);
  const colW = hasPay && hasNotes ? (CONTENT_W - 20) / 2 : CONTENT_W;
  let maxBottom = startY;

  if (hasNotes) {
    setFont(ctx, 400, 9);
    const noteLines = wrapText(ctx, proposal.notes, colW - (isStudio ? 28 : 0), 6);
    const boxH = 34 + noteLines.length * 14;
    if (isStudio) {
      drawRoundedRect(ctx, PAD_X, startY, colW, Math.max(92, boxH), 10);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    const nx = PAD_X + (isStudio ? 14 : 0);
    let ny = startY + (isStudio ? 12 : 4);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    setFont(ctx, 600, 8);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("NOTES", nx, ny);
    ny += 16;
    setFont(ctx, 400, 9);
    ctx.fillStyle = "#475569";
    noteLines.forEach((line) => {
      ctx.fillText(line, nx, ny);
      ny += 14;
    });
    maxBottom = Math.max(maxBottom, startY + (isStudio ? Math.max(92, boxH) : ny - startY + 6));
  }

  if (hasPay) {
    const px = hasNotes ? PAD_X + colW + 20 : PAD_X;
    const showQr = Boolean(proposal.options.showPaymentQr && qrImg && proposal.sender.upiId);
    const boxH = showQr ? 114 : 92;

    if (isStudio) {
      drawRoundedRect(ctx, px, startY, colW, boxH, 10);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(px, startY);
      ctx.lineTo(px + colW, startY);
      ctx.stroke();
    }

    const tx = px + (isStudio ? 14 : 0);
    let py = startY + 12;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    setFont(ctx, 600, 8);
    ctx.fillStyle = "#94a3b8";
    ctx.fillText("PAYMENT DETAILS", tx, py);
    py += 16;

    setFont(ctx, 400, 8.8);
    ctx.fillStyle = "#334155";
    const rows: string[] = [];
    if (proposal.sender.accountName) rows.push(`Name: ${proposal.sender.accountName}`);
    if (proposal.sender.bankName) rows.push(`Bank: ${proposal.sender.bankName}`);
    if (proposal.sender.accountNumber) rows.push(`A/c: ${proposal.sender.accountNumber}`);
    if (proposal.sender.ifsc) rows.push(`IFSC: ${proposal.sender.ifsc}`);
    if (proposal.sender.upiId) rows.push(`UPI: ${proposal.sender.upiId}`);

    rows.slice(0, 5).forEach((line) => {
      ctx.fillText(line, tx, py);
      py += 14;
    });

    if (showQr && qrImg) {
      const qrSize = 72;
      const qrX = px + colW - qrSize - (isStudio ? 14 : 2);
      const qrY = startY + 18;
      drawRoundedRect(ctx, qrX - 4, qrY - 4, qrSize + 8, qrSize + 8, 8);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      setFont(ctx, 500, 7.2);
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.fillText("Scan to pay", qrX + qrSize / 2, qrY + qrSize + 6);

      links.push({
        x: qrX,
        y: qrY,
        w: qrSize,
        h: qrSize,
        url: buildUpiPaymentString(
          proposal.sender.upiId,
          proposal.sender.businessName,
          totals.grandTotal
        ),
      });
    }

    maxBottom = Math.max(maxBottom, startY + boxH);
  }

  return maxBottom + 14;
}

function drawTerms(
  ctx: CanvasRenderingContext2D,
  chunk: TermsChunk,
  startY: number
): number {
  let y = startY;
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 0.75;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y);
  ctx.lineTo(A4_W - PAD_X, y);
  ctx.stroke();

  y += 12;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  setFont(ctx, 600, 8);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(
    chunk.isContinuation ? "TERMS & CONDITIONS (CONT.)" : "TERMS & CONDITIONS",
    PAD_X,
    y
  );
  y += 16;

  setFont(ctx, 400, 8.8);
  ctx.fillStyle = "#475569";
  for (const term of chunk.items) {
    const lines = measureTermLines(ctx, term, CONTENT_W - 22);
    ctx.fillText("•", PAD_X + 2, y);
    lines.forEach((line, idx) => {
      ctx.fillText(line, PAD_X + 14, y + idx * 13.5);
    });
    y += lines.length * 13.5 + 5;
  }
  return y + 10;
}

function drawSignature(
  ctx: CanvasRenderingContext2D,
  proposal: Proposal,
  startY: number
): number {
  const y = startY + 12;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  setFont(ctx, 400, 8.5);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Client acceptance", PAD_X, y + 40);
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y + 34);
  ctx.lineTo(PAD_X + 180, y + 34);
  ctx.stroke();

  ctx.textAlign = "right";
  ctx.beginPath();
  ctx.moveTo(A4_W - PAD_X - 200, y + 34);
  ctx.lineTo(A4_W - PAD_X, y + 34);
  ctx.stroke();
  setFont(ctx, 600, 9);
  ctx.fillStyle = "#0f172a";
  ctx.fillText(
    `For ${proposal.sender.businessName || "Authorized Signatory"}`,
    A4_W - PAD_X,
    y + 40
  );
  setFont(ctx, 400, 7.8);
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Authorized signatory", A4_W - PAD_X, y + 54);
  return y + 72;
}

async function renderAllPages(
  proposal: Proposal,
  scale: number
): Promise<{
  pageImages: Array<{ dataUrl: string; links: PdfLink[] }>;
  pageCount: number;
}> {
  await ensureFontsLoaded();

  const accent = proposal.options.accentColor || proposal.sender.accentColor || "#0f172a";
  const totals = computeProposalTotals(proposal.items, proposal.discountAmount);
  const [logo, productionLogo, qrImg] = await Promise.all([
    loadImage(proposal.sender.logoUrl),
    loadProductionLogo(),
    proposal.options.showPaymentQr && proposal.sender.upiId
      ? generateQrImage(
          buildUpiPaymentString(
            proposal.sender.upiId,
            proposal.sender.businessName,
            totals.grandTotal
          )
        )
      : Promise.resolve(null),
  ]);
  const logoSurface = analyzeLogoSurface(logo);

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(A4_W * scale);
  canvas.height = Math.round(A4_H * scale);
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Canvas context unavailable");

  try {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const columns = buildColumns(proposal);
    const measuredRows = measureLineItems(ctx, proposal, columns);
    const layoutPages = paginateProposal(ctx, proposal, measuredRows);
    const totalPages = layoutPages.length;

    const pageImages: Array<{ dataUrl: string; links: PdfLink[] }> = [];

    for (const page of layoutPages) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, A4_W, A4_H);

      const links: PdfLink[] = [];
      let curY = PAD_TOP;

      const hasHero = page.sections.some((s) => s.kind === "heroHeader");
      if (!hasHero) {
        drawRunningHeader(ctx, proposal, accent, logoSurface);
        curY = PAD_TOP + RUNNING_HEADER_H;
      }

      for (const section of page.sections) {
        if (section.kind === "heroHeader") {
          curY =
            proposal.templateId === "studio"
              ? drawStudioHero(ctx, proposal, logo, logoSurface, accent, links)
              : drawEditorialHero(ctx, proposal, logo, logoSurface, accent, links);
        } else if (section.kind === "table") {
          curY = drawTable(ctx, proposal, columns, section.rows, curY, accent);
        } else if (section.kind === "summary") {
          curY = drawSummary(ctx, proposal, curY, accent);
        } else if (section.kind === "paymentAndNotes") {
          curY = drawPaymentAndNotes(ctx, proposal, qrImg, curY, links);
        } else if (section.kind === "terms") {
          curY = drawTerms(ctx, section.chunk, curY);
        } else if (section.kind === "signature") {
          curY = drawSignature(ctx, proposal, curY);
        }
      }

      drawFooter(ctx, proposal, productionLogo, page.pageNumber, totalPages, links);
      pageImages.push({
        dataUrl: canvas.toDataURL("image/jpeg", scale >= 2 ? 0.92 : 0.86),
        links,
      });
    }

    return { pageImages, pageCount: totalPages };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function renderProposalPreviewPages(
  proposal: Proposal
): Promise<{ pages: string[]; pageCount: number }> {
  const { pageImages, pageCount } = await renderAllPages(proposal, 1.25);
  return { pages: pageImages.map((p) => p.dataUrl), pageCount };
}

export async function downloadProposalPdf(proposal: Proposal): Promise<void> {
  const { pageImages } = await renderAllPages(proposal, 2);
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  const scaleX = 210 / A4_W;
  const scaleY = 297 / A4_H;

  pageImages.forEach((page, idx) => {
    if (idx > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(page.dataUrl, "JPEG", 0, 0, 210, 297, undefined, "FAST");
    page.links.forEach((link) => {
      if (link.w > 0 && link.h > 0 && link.url) {
        pdf.link(
          link.x * scaleX,
          link.y * scaleY,
          link.w * scaleX,
          link.h * scaleY,
          { url: link.url }
        );
      }
    });
  });

  const safeNum = (proposal.proposalNumber || "Proposal").replace(/[^a-zA-Z0-9_-]/g, "_");
  const safeClient = (proposal.client.name || proposal.client.company || "Client")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 32);
  pdf.save(`${safeNum}_${safeClient}.pdf`);
}
