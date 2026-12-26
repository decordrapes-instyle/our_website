import { jsPDF } from "jspdf";
import type { WarrantyProductItem, WarrantyRecord } from "../types/warranty";
import {
  formatWarrantyDate,
  getWarrantyStatusSummary,
} from "./warrantyLookup";

const FONT_STACK =
  '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const MONO_STACK = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
const EMBLEM_SRC = "/logos/instyle-emblem.png";
const SITE_URL = "https://www.decordrapesinstyle.com";

export interface WarrantyPdfOptions {
  storeName?: string;
  phone?: string;
  email?: string;
  website?: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function sanitizeFile(name: string): string {
  return (name || "Warranty")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, "_")
    .trim();
}

function coverageLabel(w: WarrantyRecord): string {
  const label = w.warranty?.warrantyPeriodLabel;
  if (label) return label;
  const months = Number(w.warranty?.durationMonths);
  if (!months) return "Covered";
  return months % 12 === 0
    ? `${months / 12} year${months / 12 === 1 ? "" : "s"}`
    : `${months} month${months === 1 ? "" : "s"}`;
}

function hasNoWarranty(item: WarrantyProductItem): boolean {
  const p = (item.warrantyPeriod || "").toLowerCase().trim();
  return item.hasWarranty === false || p === "none" || p === "no warranty";
}

function parseTerms(rawText?: string): string[] {
  if (!rawText) return [];
  const text = rawText.trim();
  if (!text) return [];
  if (text.includes("\n")) {
    return text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => l.replace(/^(\d+[.)]\s*|[-•*]\s*)/, "").trim());
  }
  const split = text.split(/(?=\b\d+[.)])/);
  if (split.length > 1) {
    return split
      .map((l) => l.trim().replace(/^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
  }
  return [text];
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length >= maxLines) {
          let last = lines[maxLines - 1];
          while (last.length > 2 && ctx.measureText(`${last}…`).width > maxWidth) {
            last = last.slice(0, -1);
          }
          lines[maxLines - 1] = `${last.trimEnd()}…`;
          return lines;
        }
      }
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

function statusHex(tone: "active" | "soon" | "expired"): string {
  if (tone === "active") return "#059669";
  if (tone === "soon") return "#b45309";
  return "#be123c";
}

function inrText(value?: number | string): string {
  const n = Number(value) || 0;
  return `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

/* ------------------------------------------------------------------ */
/* 1. Landscape Minimal Certificate Card PDF (210mm x 125mm)           */
/* ------------------------------------------------------------------ */

export async function downloadWarrantyCardPdf(
  warranty: WarrantyRecord,
  options: WarrantyPdfOptions = {}
): Promise<void> {
  const W = 840;
  const H = 500;
  const SCALE = 2.5;
  const PAD = 54;

  const storeName = options.storeName || "Decor Drapes Instyle";
  const phone = options.phone || "+91 98459 18992";
  const email = options.email || "contact@decordrapesinstyle.com";
  const status = getWarrantyStatusSummary(warranty);
  const emblem = await loadImage(EMBLEM_SRC);

  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

  // Tactile warm silk paper gradient matching the on-screen card
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#fbfaf7");
  bg.addColorStop(0.55, "#f2f0ea");
  bg.addColorStop(1, "#e7ebf0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft radial light catch top-left
  const g1 = ctx.createRadialGradient(90, 50, 10, 90, 50, 420);
  g1.addColorStop(0, "rgba(255,255,255,0.92)");
  g1.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  // Soft emerald ambient glow bottom-right
  const glowColor =
    status.tone === "active"
      ? "rgba(16,185,129,0.09)"
      : status.tone === "soon"
      ? "rgba(245,158,11,0.10)"
      : "rgba(244,63,94,0.08)";
  const g2 = ctx.createRadialGradient(W - 80, H - 60, 20, W - 80, H - 60, 360);
  g2.addColorStop(0, glowColor);
  g2.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Subtle concentric architectural arcs
  ctx.save();
  ctx.strokeStyle = "rgba(15,23,42,0.045)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(W - 20, H - 10, 240, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W - 20, H - 10, 330, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Whisper-thin inset frame
  ctx.save();
  ctx.strokeStyle = "rgba(15,23,42,0.075)";
  ctx.lineWidth = 1;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.restore();

  // Faint watermark emblem
  if (emblem) {
    ctx.save();
    ctx.globalAlpha = 0.05;
    const wm = 185;
    ctx.drawImage(emblem, W - wm - 36, H - wm - 24, wm, wm);
    ctx.restore();
  }

  // Top row: Emblem + store name (left) & clean status text (right, NO dot)
  let nameX = PAD;
  if (emblem) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(emblem, PAD, PAD - 2, 26, 26);
    ctx.restore();
    nameX = PAD + 36;
  }

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `700 15px ${FONT_STACK}`;
  ctx.fillStyle = "#1e293b";
  ctx.fillText(storeName, nameX, PAD + 11);

  const statusText =
    status.tone === "expired"
      ? "Expired"
      : status.timeText
      ? `${status.label} · ${status.timeText}`
      : status.label;
  ctx.textAlign = "right";
  ctx.font = `700 13px ${FONT_STACK}`;
  ctx.fillStyle = statusHex(status.tone);
  ctx.fillText(statusText, W - PAD, PAD + 11);

  // Subtle eyebrow
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.font = `600 10.5px ${FONT_STACK}`;
  ctx.fillStyle = "rgba(71,85,105,0.72)";
  ctx.fillText("CERTIFICATE OF WARRANTY  ·  REGISTERED TO", PAD, 148);

  // Prominent holder name
  const holderName = warranty.customer?.name?.trim() || "Valued Customer";
  ctx.font = `700 38px ${FONT_STACK}`;
  ctx.fillStyle = "#0f172a";
  const nameLine = wrapLines(ctx, holderName, W - PAD * 2, 2);
  nameLine.forEach((line, idx) => {
    ctx.fillText(line, PAD, 174 + idx * 44);
  });

  // Subtle hairline above facts
  const factsY = 296;
  ctx.strokeStyle = "rgba(15,23,42,0.09)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, factsY - 22);
  ctx.lineTo(W - PAD, factsY - 22);
  ctx.stroke();

  // 4-column summary: Certificate No. | Registered | Expires | Items summary
  const products = warranty.products || [];
  const itemsSummary =
    products.length === 0
      ? "—"
      : products.length === 1
      ? products[0].productName || "1 product"
      : `${products.length} products covered`;
  const itemsSub =
    products.length > 1 && products[0]?.productName
      ? `${products[0].productName} +${products.length - 1}`
      : coverageLabel(warranty);

  const hasEnd =
    Boolean(warranty.warranty?.endDate) &&
    !Number.isNaN(new Date(warranty.warranty.endDate).getTime());

  const colW = (W - PAD * 2) / 4;
  const cols = [
    {
      label: "CERTIFICATE NO.",
      value: warranty.warrantyNumber || warranty.orderNumber || "—",
      sub: warranty.orderNumber ? `Order ${warranty.orderNumber}` : "",
      mono: true,
    },
    {
      label: "REGISTERED ON",
      value: formatWarrantyDate(warranty.warranty?.startDate),
      sub: coverageLabel(warranty),
      mono: false,
    },
    {
      label: status.tone === "expired" ? "EXPIRED ON" : "VALID UNTIL",
      value: hasEnd ? formatWarrantyDate(warranty.warranty.endDate) : "Lifetime",
      sub: status.tone === "expired" ? "Coverage ended" : status.timeText || "",
      mono: false,
    },
    {
      label: "ITEMS SUMMARY",
      value: itemsSummary,
      sub: itemsSub,
      mono: false,
    },
  ];

  cols.forEach((col, i) => {
    const cx = PAD + i * colW;
    const maxW = colW - 14;
    ctx.font = `600 9.5px ${FONT_STACK}`;
    ctx.fillStyle = "rgba(100,116,139,0.85)";
    ctx.fillText(col.label, cx, factsY);

    ctx.font = col.mono ? `600 13.5px ${MONO_STACK}` : `700 14px ${FONT_STACK}`;
    ctx.fillStyle = "#0f172a";
    const vLine = wrapLines(ctx, col.value, maxW, 1)[0] || "—";
    ctx.fillText(vLine, cx, factsY + 20);

    if (col.sub) {
      ctx.font = `400 11px ${FONT_STACK}`;
      ctx.fillStyle = "#64748b";
      const sLine = wrapLines(ctx, col.sub, maxW, 1)[0] || "";
      ctx.fillText(sLine, cx, factsY + 42);
    }
  });

  // Footer hairline + contact info
  const footY = H - 56;
  ctx.strokeStyle = "rgba(15,23,42,0.08)";
  ctx.beginPath();
  ctx.moveTo(PAD, footY);
  ctx.lineTo(W - PAD, footY);
  ctx.stroke();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `400 11px ${FONT_STACK}`;
  ctx.fillStyle = "#64748b";
  ctx.fillText(`${phone}  ·  ${email}`, PAD, footY + 22);

  ctx.textAlign = "right";
  ctx.font = `500 11px ${FONT_STACK}`;
  ctx.fillStyle = "#475569";
  ctx.fillText("decordrapesinstyle.com/warranty", W - PAD, footY + 22);

  const imgData = canvas.toDataURL("image/jpeg", 0.94);
  canvas.width = 0;
  canvas.height = 0;

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: [210, 125],
    compress: true,
  });
  pdf.addImage(imgData, "JPEG", 0, 0, 210, 125, undefined, "FAST");
  pdf.link(140, 108, 60, 12, { url: `${SITE_URL}/warranty` });
  pdf.link(13, 108, 45, 12, { url: `tel:${phone.replace(/\s+/g, "")}` });
  pdf.save(
    `${sanitizeFile(warranty.warrantyNumber || warranty.orderNumber)}_Warranty_Card.pdf`
  );
}

/* ------------------------------------------------------------------ */
/* 2. Detailed Multi-Page A4 PDF with Smart Page Break Logic           */
/* ------------------------------------------------------------------ */

interface MeasuredProduct {
  index: number;
  item: WarrantyProductItem;
  nameLines: string[];
  specLines: string[];
  noteLines: string[];
  height: number;
}

interface PageContent {
  products: MeasuredProduct[];
  includeSummary: boolean;
  includeTerms: boolean;
}

export async function downloadWarrantyDetailedPdf(
  warranty: WarrantyRecord,
  options: WarrantyPdfOptions = {}
): Promise<void> {
  const A4_W = 794;
  const A4_H = 1123;
  const SCALE = 2;
  const PAD_X = 52;
  const PAD_TOP = 50;
  const PAD_BOT = 56;
  const CONTENT_W = A4_W - PAD_X * 2;
  const BODY_BOTTOM = A4_H - PAD_BOT - 18;

  const storeName = options.storeName || "Decor Drapes Instyle";
  const phone = options.phone || "+91 98459 18992";
  const email = options.email || "contact@decordrapesinstyle.com";
  const status = getWarrantyStatusSummary(warranty);
  const terms = parseTerms(warranty.warranty?.termsAndConditions);
  const emblem = await loadImage(EMBLEM_SRC);

  const canvas = document.createElement("canvas");
  canvas.width = A4_W * SCALE;
  canvas.height = A4_H * SCALE;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

  // Measure every product row precisely so nothing ever clips or splits mid-item
  const rawProducts = warranty.products || [];
  const measured: MeasuredProduct[] = rawProducts.map((item, idx) => {
    const noW = hasNoWarranty(item);
    ctx.font = `700 12.5px ${FONT_STACK}`;
    const nameLines = wrapLines(ctx, item.productName || `Item ${idx + 1}`, 390, 2);

    ctx.font = `400 10.5px ${FONT_STACK}`;
    const specLines = item.productSpecification
      ? wrapLines(ctx, item.productSpecification, 420, 3)
      : [];
    const noteText = noW
      ? item.noWarrantyReason || ""
      : item.productSpecificWarranty || "";
    const noteLines = noteText ? wrapLines(ctx, noteText, 420, 2) : [];

    let h = 24; // top/bottom padding
    h += nameLines.length * 17;
    h += 17; // code / item ID line
    if (specLines.length) h += specLines.length * 14.5 + 4;
    if (noteLines.length) h += noteLines.length * 14.5 + 4;
    return {
      index: idx + 1,
      item,
      nameLines,
      specLines,
      noteLines,
      height: Math.max(66, h),
    };
  });

  // Measure summary + terms heights
  const summaryH = warranty.summary ? 92 : 0;
  ctx.font = `400 10.5px ${FONT_STACK}`;
  const measuredTerms = terms.map((t) => wrapLines(ctx, t, CONTENT_W - 24, 3));
  const termsH =
    measuredTerms.length > 0
      ? 42 + measuredTerms.reduce((s, ls) => s + ls.length * 15 + 6, 0)
      : 0;

  // Smart pagination constants
  const P1_START_Y = 342;
  const PN_START_Y = 122;
  const TABLE_HEAD_H = 30;

  const pages: PageContent[] = [];
  let currentProducts: MeasuredProduct[] = [];
  let cursorY = P1_START_Y + TABLE_HEAD_H;

  for (let i = 0; i < measured.length; i++) {
    const row = measured[i];
    if (cursorY + row.height > BODY_BOTTOM && currentProducts.length > 0) {
      pages.push({
        products: currentProducts,
        includeSummary: false,
        includeTerms: false,
      });
      currentProducts = [];
      cursorY = PN_START_Y + TABLE_HEAD_H;
    }
    currentProducts.push(row);
    cursorY += row.height;
  }

  // Balance check: avoid orphan 1-item final page when > 1 page
  if (
    pages.length > 0 &&
    currentProducts.length === 1 &&
    pages[pages.length - 1].products.length >= 3
  ) {
    const moved = pages[pages.length - 1].products.pop()!;
    currentProducts.unshift(moved);
    cursorY += moved.height;
  }

  const lastPage: PageContent = {
    products: currentProducts,
    includeSummary: false,
    includeTerms: false,
  };
  pages.push(lastPage);

  // Place summary + terms intelligently without splitting heading or overflowing
  if (summaryH > 0) {
    if (cursorY + 20 + summaryH <= BODY_BOTTOM) {
      lastPage.includeSummary = true;
      cursorY += 20 + summaryH;
    } else {
      pages.push({
        products: [],
        includeSummary: true,
        includeTerms: false,
      });
      cursorY = PN_START_Y + summaryH;
    }
  }

  if (termsH > 0) {
    const target = pages[pages.length - 1];
    if (cursorY + 22 + termsH <= BODY_BOTTOM) {
      target.includeTerms = true;
    } else {
      pages.push({
        products: [],
        includeSummary: false,
        includeTerms: true,
      });
    }
  }

  const totalPages = pages.length;

  const drawHeader = (pageIndex: number) => {
    if (pageIndex === 0) {
      // Top-left brand mark + name
      let bx = PAD_X;
      if (emblem) {
        ctx.drawImage(emblem, PAD_X, PAD_TOP, 30, 30);
        bx = PAD_X + 40;
      }
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.font = `700 16px ${FONT_STACK}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText(storeName, bx, PAD_TOP + 2);
      ctx.font = `400 10.5px ${FONT_STACK}`;
      ctx.fillStyle = "#64748b";
      ctx.fillText(`${phone}  ·  ${email}`, bx, PAD_TOP + 22);

      // Top-right title + status text (no dot)
      ctx.textAlign = "right";
      ctx.font = `600 10px ${FONT_STACK}`;
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("OFFICIAL WARRANTY CERTIFICATE", A4_W - PAD_X, PAD_TOP);
      ctx.font = `700 19px ${MONO_STACK}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText(
        warranty.warrantyNumber || warranty.orderNumber || "—",
        A4_W - PAD_X,
        PAD_TOP + 16
      );
      const stText =
        status.tone === "expired"
          ? "Expired"
          : status.timeText
          ? `${status.label} · ${status.timeText}`
          : status.label;
      ctx.font = `700 11px ${FONT_STACK}`;
      ctx.fillStyle = statusHex(status.tone);
      ctx.fillText(stText, A4_W - PAD_X, PAD_TOP + 42);

      // Divider
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD_X, 118);
      ctx.lineTo(A4_W - PAD_X, 118);
      ctx.stroke();

      // Clean 2-column holder + certificate summary
      const halfW = (CONTENT_W - 36) / 2;
      ctx.textAlign = "left";
      ctx.font = `600 9.5px ${FONT_STACK}`;
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("REGISTERED TO", PAD_X, 138);

      ctx.font = `700 15px ${FONT_STACK}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText(
        wrapLines(ctx, warranty.customer?.name || "Customer", halfW, 1)[0] ||
          "Customer",
        PAD_X,
        156
      );

      ctx.font = `400 10.5px ${FONT_STACK}`;
      ctx.fillStyle = "#475569";
      let ly = 179;
      if (warranty.customer?.mobile) {
        ctx.fillText(warranty.customer.mobile, PAD_X, ly);
        ly += 15;
      }
      if (warranty.customer?.email) {
        ctx.fillText(warranty.customer.email, PAD_X, ly);
        ly += 15;
      }
      const addr =
        warranty.customer?.installationAddress || warranty.customer?.address;
      if (addr) {
        const aLines = wrapLines(ctx, addr, halfW, 3);
        aLines.forEach((l) => {
          ctx.fillText(l, PAD_X, ly);
          ly += 14.5;
        });
      }

      // Right summary column
      const rx = PAD_X + halfW + 36;
      ctx.font = `600 9.5px ${FONT_STACK}`;
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("COVERAGE DETAILS", rx, 138);

      const hasEnd =
        Boolean(warranty.warranty?.endDate) &&
        !Number.isNaN(new Date(warranty.warranty.endDate).getTime());
      const rows: [string, string][] = [
        ["Registered on", formatWarrantyDate(warranty.warranty?.startDate)],
        [
          status.tone === "expired" ? "Expired on" : "Valid until",
          hasEnd ? formatWarrantyDate(warranty.warranty.endDate) : "Lifetime",
        ],
        ["Duration", coverageLabel(warranty)],
        ["Order ref", warranty.orderNumber || warranty.quotationId || "—"],
        ["Items covered", `${rawProducts.length} product${rawProducts.length === 1 ? "" : "s"}`],
      ];

      rows.forEach(([k, v], i) => {
        const ry = 158 + i * 20;
        ctx.textAlign = "left";
        ctx.font = `400 10.5px ${FONT_STACK}`;
        ctx.fillStyle = "#64748b";
        ctx.fillText(k, rx, ry);

        ctx.textAlign = "right";
        ctx.font = `600 10.5px ${FONT_STACK}`;
        ctx.fillStyle = "#0f172a";
        ctx.fillText(v, A4_W - PAD_X, ry);
      });

      // Quiet warm divider bar
      ctx.strokeStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(PAD_X, 294);
      ctx.lineTo(A4_W - PAD_X, 294);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = `700 12px ${FONT_STACK}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText("Covered products", PAD_X, 314);
      return P1_START_Y;
    }

    // Continuation page minimal running header
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `600 11px ${FONT_STACK}`;
    ctx.fillStyle = "#0f172a";
    ctx.fillText(
      `${storeName}  ·  ${warranty.warrantyNumber || warranty.orderNumber}`,
      PAD_X,
      PAD_TOP + 12
    );
    ctx.textAlign = "right";
    ctx.font = `400 10px ${FONT_STACK}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText("Detailed Warranty Report (continued)", A4_W - PAD_X, PAD_TOP + 12);

    ctx.strokeStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(PAD_X, 86);
    ctx.lineTo(A4_W - PAD_X, 86);
    ctx.stroke();
    return PN_START_Y;
  };

  const drawFooter = (pageIndex: number) => {
    const fy = A4_H - PAD_BOT;
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, fy);
    ctx.lineTo(A4_W - PAD_X, fy);
    ctx.stroke();

    if (emblem) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.drawImage(emblem, PAD_X, fy + 11, 14, 14);
      ctx.restore();
    }

    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.font = `500 9.5px ${FONT_STACK}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText(
      `${storeName}  ·  decordrapesinstyle.com`,
      emblem ? PAD_X + 20 : PAD_X,
      fy + 18
    );

    if (pageIndex < totalPages - 1) {
      ctx.textAlign = "center";
      ctx.font = `500 9px ${FONT_STACK}`;
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Continued on next page →", A4_W / 2, fy + 18);
    }

    ctx.textAlign = "right";
    ctx.font = `500 9.5px ${FONT_STACK}`;
    ctx.fillStyle = "#64748b";
    ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, A4_W - PAD_X, fy + 18);
  };

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });

  for (let pi = 0; pi < pages.length; pi++) {
    const page = pages[pi];
    ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, A4_W, A4_H);

    let y = drawHeader(pi);

    if (page.products.length > 0) {
      // Minimal table header
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(PAD_X, y, CONTENT_W, TABLE_HEAD_H);
      ctx.strokeStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(PAD_X, y + TABLE_HEAD_H);
      ctx.lineTo(A4_W - PAD_X, y + TABLE_HEAD_H);
      ctx.stroke();

      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.font = `600 9.5px ${FONT_STACK}`;
      ctx.fillStyle = "#64748b";
      ctx.fillText("#", PAD_X + 6, y + TABLE_HEAD_H / 2);
      ctx.fillText("PRODUCT & SPECIFICATION", PAD_X + 34, y + TABLE_HEAD_H / 2);
      ctx.fillText("WARRANTY", A4_W - PAD_X - 180, y + TABLE_HEAD_H / 2);
      ctx.textAlign = "right";
      ctx.fillText("AMOUNT", A4_W - PAD_X - 6, y + TABLE_HEAD_H / 2);
      y += TABLE_HEAD_H;

      for (const mp of page.products) {
        const noW = hasNoWarranty(mp.item);
        const topY = y + 12;

        ctx.textBaseline = "top";
        ctx.textAlign = "left";
        ctx.font = `500 10px ${MONO_STACK}`;
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(String(mp.index).padStart(2, "0"), PAD_X + 4, topY + 2);

        let ty = topY;
        ctx.font = `700 12.5px ${FONT_STACK}`;
        ctx.fillStyle = "#0f172a";
        mp.nameLines.forEach((line) => {
          ctx.fillText(line, PAD_X + 34, ty);
          ty += 17;
        });

        ctx.font = `400 10px ${FONT_STACK}`;
        ctx.fillStyle = "#64748b";
        const metaLine = [
          mp.item.productCategory,
          mp.item.productCode ? `Code ${mp.item.productCode}` : "",
          mp.item.id ? `ID ${mp.item.id}` : "",
        ]
          .filter(Boolean)
          .join("  ·  ");
        ctx.fillText(metaLine, PAD_X + 34, ty);
        ty += 16;

        if (mp.specLines.length) {
          ctx.font = `400 10.5px ${FONT_STACK}`;
          ctx.fillStyle = "#475569";
          mp.specLines.forEach((line) => {
            ctx.fillText(line, PAD_X + 34, ty);
            ty += 14.5;
          });
          ty += 3;
        }

        if (mp.noteLines.length) {
          ctx.font = `400 10px ${FONT_STACK}`;
          ctx.fillStyle = noW ? "#be123c" : "#047857";
          mp.noteLines.forEach((line) => {
            ctx.fillText(line, PAD_X + 34, ty);
            ty += 14.5;
          });
        }

        // Warranty column (plain colored text, NO dot/box)
        ctx.font = `600 10.5px ${FONT_STACK}`;
        ctx.fillStyle = noW ? "#be123c" : "#059669";
        ctx.fillText(
          noW ? "No warranty" : mp.item.warrantyPeriod || coverageLabel(warranty),
          A4_W - PAD_X - 180,
          topY + 1
        );
        if (!noW && warranty.warranty?.endDate) {
          ctx.font = `400 9.5px ${FONT_STACK}`;
          ctx.fillStyle = "#64748b";
          ctx.fillText(
            `Till ${formatWarrantyDate(warranty.warranty.endDate)}`,
            A4_W - PAD_X - 180,
            topY + 18
          );
        }

        // Amount column
        ctx.textAlign = "right";
        ctx.font = `600 11px ${FONT_STACK}`;
        ctx.fillStyle = "#0f172a";
        ctx.fillText(
          mp.item.totalAmount ? inrText(mp.item.totalAmount) : "—",
          A4_W - PAD_X - 6,
          topY + 1
        );

        y += mp.height;
        ctx.strokeStyle = "#f1f5f9";
        ctx.beginPath();
        ctx.moveTo(PAD_X, y);
        ctx.lineTo(A4_W - PAD_X, y);
        ctx.stroke();
      }
    }

    if (page.includeSummary && warranty.summary) {
      y += 20;
      const boxW = 250;
      const bx = A4_W - PAD_X - boxW;
      ctx.strokeStyle = "#e2e8f0";
      ctx.strokeRect(bx, y, boxW, 86);

      const sRows: [string, string, boolean][] = [
        ["Subtotal", inrText(warranty.summary.subTotal), false],
        ["GST", inrText(warranty.summary.totalGst), false],
        ["Grand total", inrText(warranty.summary.grandTotal), true],
      ];
      sRows.forEach(([k, v, bold], i) => {
        const sy = y + 18 + i * 24;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        ctx.font = `${bold ? "700 11.5px" : "400 10.5px"} ${FONT_STACK}`;
        ctx.fillStyle = bold ? "#0f172a" : "#64748b";
        ctx.fillText(k, bx + 14, sy);
        ctx.textAlign = "right";
        ctx.font = `${bold ? "700 12.5px" : "600 10.5px"} ${FONT_STACK}`;
        ctx.fillStyle = "#0f172a";
        ctx.fillText(v, bx + boxW - 14, sy);
      });
      y += 96;
    }

    if (page.includeTerms && measuredTerms.length > 0) {
      y += 24;
      ctx.strokeStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.moveTo(PAD_X, y);
      ctx.lineTo(A4_W - PAD_X, y);
      ctx.stroke();
      y += 18;

      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.font = `700 11.5px ${FONT_STACK}`;
      ctx.fillStyle = "#0f172a";
      ctx.fillText("Terms & Conditions", PAD_X, y);
      y += 22;

      ctx.font = `400 10px ${FONT_STACK}`;
      ctx.fillStyle = "#475569";
      measuredTerms.forEach((lines, idx) => {
        ctx.fillStyle = "#94a3b8";
        ctx.fillText(`${idx + 1}.`, PAD_X, y);
        ctx.fillStyle = "#475569";
        lines.forEach((line) => {
          ctx.fillText(line, PAD_X + 20, y);
          y += 14.5;
        });
        y += 5;
      });
    }

    drawFooter(pi);

    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    if (pi > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");
    pdf.link(14, 283, 60, 10, { url: SITE_URL });
  }

  canvas.width = 0;
  canvas.height = 0;

  pdf.save(
    `${sanitizeFile(warranty.warrantyNumber || warranty.orderNumber)}_Warranty_Detailed.pdf`
  );
}
