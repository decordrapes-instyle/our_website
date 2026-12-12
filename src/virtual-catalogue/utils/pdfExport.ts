import { jsPDF } from 'jspdf';
import { Catalogue, Product } from '../types/catalogue';
import { getOptimizedImageUrl } from './image';

const A4_W = 794;
const A4_H = 1123;
const RETINA_SCALE = 2; // 1588x2246 crisp retina A4 canvas -> ~1-2MB compressed JPEG PDF
const PAD_X = 46;
const PAD_Y = 40;
const CONTENT_W = A4_W - PAD_X * 2; // 702

const FONT_DISPLAY = "'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif";
const FONT_BODY = "'Inter', system-ui, -apple-system, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

export interface DetailGalleryItem {
  code: string;
  name: string;
  image: string;
  specs: Record<string, string>;
  features: string[];
}

interface PdfImageLink {
  x: number;
  y: number;
  w: number;
  h: number;
  url: string;
}

interface RenderedPdfSheet {
  dataUrl: string;
  links: PdfImageLink[];
}

/**
 * Extracts Cloudinary ID + optional cloud override into a clean on-site viewer link:
 * `<origin>/view?id=<cloudinaryIdOrSrc>&name=<label>`
 */
function buildImageViewerUrl(rawSrc: string, name: string): string | null {
  const src = (rawSrc || '').trim();
  if (!src || src.startsWith('data:')) return null;

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.decordrapesinstyle.com';

  const params = new URLSearchParams();
  const match = src.match(/^https?:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(.+)$/i);
  if (match) {
    const cloud = match[1];
    const segs = match[2].split('/');
    while (
      segs.length > 1 &&
      !/^v\d+$/i.test(segs[0]) &&
      (segs[0].includes(',') || /^(c|w|h|q|f|dpr|g|ar)_/i.test(segs[0]))
    ) {
      segs.shift();
    }
    params.set('id', segs.join('/'));
    const envCloud = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
    if (cloud && cloud !== envCloud) {
      params.set('cloud', cloud);
    }
  } else {
    params.set('id', src);
  }

  if (name) {
    params.set('name', name);
  }
  return `${origin}/view?${params.toString()}`;
}

function applySheetLinks(pdf: jsPDF, links: PdfImageLink[]): void {
  const scaleX = 210 / A4_W;
  const scaleY = 297 / A4_H;
  for (const link of links) {
    if (!link.url) continue;
    pdf.link(link.x * scaleX, link.y * scaleY, link.w * scaleX, link.h * scaleY, {
      url: link.url,
    });
  }
}

/**
 * Formats conventional filenames like:
 * SeriesParentName_CatalogueType_OurBrandName_Catalogue.pdf
 */
export function formatCataloguePdfFilename(
  seriesParentName: string,
  catalogueType: string,
  ourBrandName = 'Decor Drapes Instyle'
): string {
  const toPascalSegment = (input: string, fallback: string): string => {
    const cleaned = (input || '')
      .replace(/&/g, ' ')
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .trim();
    if (!cleaned) return fallback;
    const words = cleaned.split(/[\s_-]+/).filter(Boolean);
    if (words.length === 0) return fallback;
    return words
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join('');
  };

  const parentSeg = toPascalSegment(seriesParentName, 'WindowTreatments');
  const typeSeg = toPascalSegment(catalogueType, 'SeriesCollection');
  const brandSeg = toPascalSegment(ourBrandName, 'DecorDrapesInstyle');

  return `${parentSeg}_${typeSeg}_${brandSeg}_Catalogue.pdf`;
}

/**
 * Fetches and decodes an image via CORS-safe Blob URL fallback so non-CORS cached
 * screen DOM elements never taint or blank exported PDFs.
 */
function createImageLoader(): {
  load: (src: string) => Promise<HTMLImageElement | null>;
  dispose: () => void;
} {
  const cache = new Map<string, Promise<HTMLImageElement | null>>();
  const objectUrls: string[] = [];

  const loadFromElement = (url: string, withCors: boolean): Promise<HTMLImageElement | null> =>
    new Promise((resolve) => {
      const img = new Image();
      if (withCors && !url.startsWith('data:') && !url.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = async () => {
        try {
          if (img.decode) await img.decode().catch(() => {});
        } catch { /* ignore */ }
        resolve(img.naturalWidth > 0 ? img : null);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });

  const load = (rawSrc: string): Promise<HTMLImageElement | null> => {
    if (!rawSrc) return Promise.resolve(null);
    const key = rawSrc.trim();
    const existing = cache.get(key);
    if (existing) return existing;

    const promise = (async (): Promise<HTMLImageElement | null> => {
      // Data URIs, blobs, and same-origin static logos load directly without CORS issues
      if (key.startsWith('data:') || key.startsWith('blob:') || key.startsWith('/')) {
        return loadFromElement(key, false);
      }

      // Fetch fresh CORS blob bypassing any non-CORS browser cache entries
      try {
        const res = await fetch(key, { mode: 'cors', cache: 'no-store' });
        if (res.ok) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          objectUrls.push(objUrl);
          const decoded = await loadFromElement(objUrl, false);
          if (decoded) return decoded;
        }
      } catch { /* fall back to direct Image load */ }

      // Fallback with cache-bust query so CDN returns clean ACAO headers
      const bustUrl = `${key}${key.includes('?') ? '&' : '?'}pdf_cors=1`;
      return (await loadFromElement(bustUrl, true)) || (await loadFromElement(key, true));
    })();

    cache.set(key, promise);
    return promise;
  };

  const dispose = () => {
    objectUrls.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch { /* ignore */ }
    });
    objectUrls.length = 0;
    cache.clear();
  };

  return { load, dispose };
}

function createSheetCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W * RETINA_SCALE;
  canvas.height = A4_H * RETINA_SCALE;
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(RETINA_SCALE, 0, 0, RETINA_SCALE, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);
  return { canvas, ctx };
}

function drawRoundedRectPath(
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

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  mode: 'cover' | 'contain',
  bgColor: string,
  pad = 0
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const innerW = Math.max(1, w - pad * 2);
    const innerH = Math.max(1, h - pad * 2);
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const scale =
      mode === 'cover'
        ? Math.max(innerW / nw, innerH / nh)
        : Math.min(innerW / nw, innerH / nh);
    const dw = nw * scale;
    const dh = nh * scale;
    const dx = x + pad + (innerW - dw) / 2;
    const dy = y + pad + (innerH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
}

/**
 * Draws a centered rounded pill badge (textBaseline = 'middle' guarantees exact vertical centering).
 */
function drawBadgePill(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  opts?: {
    font?: string;
    bg?: string;
    fg?: string;
    border?: string;
    padX?: number;
    height?: number;
  }
): number {
  const font = opts?.font || `700 10.5px ${FONT_MONO}`;
  const bg = opts?.bg || '#111827';
  const fg = opts?.fg || '#ffffff';
  const border = opts?.border;
  const padX = opts?.padX ?? 10;
  const height = opts?.height ?? 22;

  ctx.save();
  ctx.font = font;
  const textW = ctx.measureText(text).width;
  const w = Math.ceil(textW + padX * 2);

  drawRoundedRectPath(ctx, x, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + height / 2 + 0.5);
  ctx.restore();
  return w;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines?: number
): string[] {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (maxLines && lines.length >= maxLines) {
          // Ellipsize last allowed line cleanly if truncated
          let last = lines[maxLines - 1];
          while (last.length > 3 && ctx.measureText(`${last}...`).width > maxWidth) {
            last = last.slice(0, -1);
          }
          lines[maxLines - 1] = `${last.trimEnd()}...`;
          return lines;
        }
      }
      // Handle single long unbroken word gracefully
      if (ctx.measureText(word).width > maxWidth) {
        let partial = word;
        while (partial.length > 1 && ctx.measureText(`${partial}...`).width > maxWidth) {
          partial = partial.slice(0, -1);
        }
        current = `${partial}...`;
      } else {
        current = word;
      }
    }
  }
  if (current) {
    lines.push(current);
  }
  return maxLines ? lines.slice(0, maxLines) : lines;
}

function drawTextBlock(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  lineHeight: number,
  font: string,
  color: string
): number {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let curY = y;
  for (const line of lines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  ctx.restore();
  return curY;
}

async function drawHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  loader: ReturnType<typeof createImageLoader>,
  headerRight: string,
  footerLeft: string,
  footerRight: string
): Promise<void> {
  const [instyleLogo, bangaloreLogo] = await Promise.all([
    loader.load('/logos/instyle-emblem.png'),
    loader.load('/logos/bangalore-curtains.png'),
  ]);

  const hdMidY = PAD_Y + 11;
  let curX = PAD_X;

  if (instyleLogo) {
    drawFittedImage(ctx, instyleLogo, curX, hdMidY - 9, 18, 18, 0, 'contain', 'transparent');
    curX += 24;
  }

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT_BODY}`;
  ctx.fillStyle = '#111111';
  ctx.fillText('Instyle', curX, hdMidY);
  curX += ctx.measureText('Instyle').width + 6;

  ctx.font = `500 12px ${FONT_BODY}`;
  ctx.fillStyle = '#a1a1aa';
  ctx.fillText('×', curX, hdMidY);
  curX += ctx.measureText('×').width + 6;

  if (bangaloreLogo) {
    drawFittedImage(ctx, bangaloreLogo, curX, hdMidY - 9, 18, 18, 0, 'contain', 'transparent');
    curX += 24;
  }

  ctx.font = `600 11px ${FONT_BODY}`;
  ctx.fillStyle = '#52525b';
  ctx.fillText('Bangalore Curtains', curX, hdMidY);

  // Header Right (Catalogue Title)
  ctx.textAlign = 'right';
  ctx.font = `500 12px ${FONT_BODY}`;
  ctx.fillStyle = '#6b7280';
  ctx.fillText(headerRight, A4_W - PAD_X, hdMidY);

  // Footer
  const ftMidY = A4_H - PAD_Y - 11;
  ctx.textAlign = 'left';
  ctx.font = `500 12px ${FONT_BODY}`;
  ctx.fillStyle = '#6b7280';
  ctx.fillText(footerLeft, PAD_X, ftMidY);

  ctx.textAlign = 'right';
  ctx.fillText(footerRight, A4_W - PAD_X, ftMidY);
  ctx.restore();
}

interface SeriesGalleryItem {
  code: string;
  label: string;
  image: string;
}

/**
 * Collects series variant/gallery images EXCLUDING the hero image so the bottom grid
 * shows only the series images without duplicating the hero shot.
 */
function collectNonHeroSeriesItems(product: Product, heroSrc: string): SeriesGalleryItem[] {
  const seen = new Set<string>();
  if (heroSrc) seen.add(heroSrc);
  const items: SeriesGalleryItem[] = [];

  if (product.variants && product.variants.length > 0) {
    for (const v of product.variants) {
      const vImg = v.images?.[0];
      if (vImg && !seen.has(vImg)) {
        seen.add(vImg);
        items.push({
          code: v.code,
          label: v.name || v.code,
          image: vImg,
        });
      }
    }
  }

  if (product.images && product.images.length > 0) {
    product.images.forEach((img, idx) => {
      if (img && !seen.has(img)) {
        seen.add(img);
        items.push({
          code: `${product.primaryCode}-${idx + 1}`,
          label: `${product.name} (${idx + 1})`,
          image: img,
        });
      }
    });
  }

  return items;
}

/**
 * Renders 1 A4 page per series for Category Catalogue PDF:
 * - Top ~40%: 3:4 Hero Image (clickable) + vertically centered, left-aligned Info & Specs
 * - Bottom ~60%: Non-hero series images in a tight fixed-height multi-column 3:4 grid with viewer links
 */
async function renderCategorySeriesSplitSheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  pageNumber: number,
  totalPages: number
): Promise<RenderedPdfSheet> {
  const { canvas, ctx } = createSheetCanvas();
  const links: PdfImageLink[] = [];

  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `${pageNumber} / ${totalPages}`
  );

  const heroSrc = product.heroImage || product.images?.[0] || catalogue.coverImage || '';
  const seriesItems = collectNonHeroSeriesItems(product, heroSrc);

  // Up to 32 items fit smoothly in fixed-height multi-column 3:4 rows inside bottom 60%
  const displayItems = seriesItems.slice(0, 32);
  const [heroImg, ...itemImgs] = await Promise.all([
    heroSrc ? loader.load(getOptimizedImageUrl(heroSrc, 'detail')) : Promise.resolve(null),
    ...displayItems.map((it) => loader.load(getOptimizedImageUrl(it.image, 'print'))),
  ]);

  // ===== TOP ~40%: 3:4 Hero Image + Left-Aligned, Vertically Centered Info & Specs =====
  const topY = 78;
  const heroMatW = 280;
  const heroMatH = 374;
  ctx.save();
  drawRoundedRectPath(ctx, PAD_X, topY, heroMatW, heroMatH, 12);
  ctx.fillStyle = '#f6f7f9';
  ctx.fill();
  ctx.restore();

  const heroW = 258;
  const heroH = 344; // strict 3:4
  const heroX = PAD_X + (heroMatW - heroW) / 2;
  const heroY = topY + (heroMatH - heroH) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.2)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 10;
  drawRoundedRectPath(ctx, heroX, heroY, heroW, heroH, 9);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  drawFittedImage(ctx, heroImg, heroX, heroY, heroW, heroH, 9, 'cover', '#ffffff');

  const heroViewerUrl = buildImageViewerUrl(
    heroSrc,
    `${product.name}${product.primaryCode ? ` (${product.primaryCode})` : ''}`
  );
  if (heroViewerUrl) {
    links.push({ x: heroX, y: heroY, w: heroW, h: heroH, url: heroViewerUrl });
  }

  if (product.primaryCode) {
    drawBadgePill(ctx, product.primaryCode, heroX + 9, heroY + 9, {
      font: `700 10.5px ${FONT_MONO}`,
      bg: '#111827',
      fg: '#ffffff',
      border: 'rgba(255,255,255,0.28)',
      height: 21,
      padX: 9,
    });
  }

  // Right Info & Specifications Column — measure first so entire block is vertically center-justified
  const infoX = PAD_X + heroMatW + 26;
  const infoW = CONTENT_W - heroMatW - 26; // 396px

  ctx.font = `700 22px ${FONT_DISPLAY}`;
  const titleLines = wrapTextLines(ctx, product.name, infoW, 2);

  ctx.font = `400 11.5px ${FONT_BODY}`;
  const summaryLines = product.summary ? wrapTextLines(ctx, product.summary, infoW, 3) : [];

  const featureList = (product.features || []).slice(0, 4);
  let chipRowsCount = 0;
  if (featureList.length > 0) {
    let simX = 0;
    chipRowsCount = 1;
    ctx.font = `500 10px ${FONT_BODY}`;
    for (const feat of featureList) {
      const cw = Math.ceil(ctx.measureText(feat).width + 16);
      if (simX + cw > infoW && simX > 0) {
        simX = 0;
        chipRowsCount += 1;
        if (chipRowsCount >= 2) break;
      }
      simX += cw + 5;
    }
  }

  const specRows = Object.entries(product.specs || {}).filter(([k]) => {
    const lower = k.toLowerCase();
    return (
      !lower.includes('series code') &&
      !lower.includes('variant') &&
      !lower.includes('serial slot') &&
      !lower.includes('price') &&
      !lower.includes('gst')
    );
  });
  const displaySpecs = (
    specRows.length > 0
      ? specRows
      : ([
          product.dimensions?.d ? ['Bore / Dia', `${product.dimensions.d} mm`] : null,
          product.dimensions?.D ? ['Outside Dia', `${product.dimensions.D} mm`] : null,
          product.dimensions?.B ? ['Width', `${product.dimensions.B} mm`] : null,
          ['Category', product.type || 'Custom Window Treatment'],
        ].filter(Boolean) as [string, string][])
  ).slice(0, 6);

  const specRowH = 22;
  const estRightH =
    16 + // type
    titleLines.length * 27 +
    20 + // code
    (summaryLines.length > 0 ? summaryLines.length * 16.5 + 8 : 0) +
    (chipRowsCount > 0 ? chipRowsCount * 26 + 6 : 0) +
    (displaySpecs.length > 0 ? 18 + displaySpecs.length * specRowH : 0);

  let curY = topY + Math.max(0, (heroMatH - estRightH) / 2);

  curY = drawTextBlock(
    ctx,
    [(product.type || 'SERIES').toUpperCase()],
    infoX,
    curY,
    14,
    `600 10.5px ${FONT_BODY}`,
    '#6b7280'
  );
  curY += 2;

  curY = drawTextBlock(ctx, titleLines, infoX, curY, 27, `700 22px ${FONT_DISPLAY}`, '#111111');
  curY += 2;

  const codeLine = `CODE ${product.primaryCode}${
    product.seriesCodeRange ? `  (${product.seriesCodeRange})` : ''
  }`;
  curY = drawTextBlock(ctx, [codeLine], infoX, curY, 15, `500 10.5px ${FONT_MONO}`, '#6b7280');
  curY += 5;

  if (summaryLines.length > 0) {
    curY = drawTextBlock(ctx, summaryLines, infoX, curY, 16.5, `400 11.5px ${FONT_BODY}`, '#3f3f46');
    curY += 6;
  }

  if (featureList.length > 0) {
    let chipX = infoX;
    let chipY = curY;
    const chipH = 21;
    let rowsDrawn = 1;
    let maxRowY = chipY + chipH;
    for (const feat of featureList) {
      ctx.font = `500 10px ${FONT_BODY}`;
      const cw = Math.ceil(ctx.measureText(feat).width + 16);
      if (chipX + cw > infoX + infoW && chipX > infoX) {
        if (rowsDrawn >= 2) break;
        rowsDrawn += 1;
        chipX = infoX;
        chipY += chipH + 5;
      }
      drawBadgePill(ctx, feat, chipX, chipY, {
        font: `500 10px ${FONT_BODY}`,
        bg: '#f4f4f5',
        fg: '#111111',
        border: '#e5e7eb',
        height: chipH,
        padX: 8,
      });
      maxRowY = chipY + chipH;
      chipX += cw + 5;
    }
    curY = maxRowY + 9;
  }

  // Left-Aligned Specifications Table (key at infoX, value left-aligned cleanly at infoX + 168)
  const maxSpecBottom = topY + heroMatH;
  if (displaySpecs.length > 0 && curY + 32 <= maxSpecBottom) {
    curY = drawTextBlock(
      ctx,
      ['TECHNICAL SPECIFICATIONS'],
      infoX,
      curY,
      14,
      `600 9.5px ${FONT_BODY}`,
      '#6b7280'
    );
    curY += 3;

    const valColX = infoX + 168;
    const valColW = infoW - 168;
    for (const [key, val] of displaySpecs) {
      if (curY + specRowH > maxSpecBottom) break;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';

      ctx.font = `400 11px ${FONT_BODY}`;
      ctx.fillStyle = '#6b7280';
      const keyText = wrapTextLines(ctx, key, 158, 1)[0] || key;
      ctx.fillText(keyText, infoX, curY + specRowH / 2);

      ctx.font = `600 11px ${FONT_BODY}`;
      ctx.fillStyle = '#111111';
      const valText = wrapTextLines(ctx, String(val), valColW, 1)[0] || String(val);
      ctx.fillText(valText, valColX, curY + specRowH / 2);

      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(infoX, curY + specRowH);
      ctx.lineTo(infoX + infoW, curY + specRowH);
      ctx.stroke();
      ctx.restore();
      curY += specRowH;
    }
  }

  // ===== Hairline Section Separator =====
  const sepY = topY + heroMatH + 16; // 468
  ctx.save();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD_X, sepY);
  ctx.lineTo(A4_W - PAD_X, sepY);
  ctx.stroke();
  ctx.restore();

  // ===== BOTTOM ~60%: Fixed-Height Tight Multi-Column 3:4 Series Gallery =====
  const galleryHeaderY = sepY + 12;
  drawTextBlock(
    ctx,
    ['SERIES VARIANTS & FINISHES'],
    PAD_X,
    galleryHeaderY,
    14,
    `600 10px ${FONT_BODY}`,
    '#6b7280'
  );
  ctx.save();
  ctx.font = `600 10px ${FONT_MONO}`;
  ctx.fillStyle = '#6b7280';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText(
    `${seriesItems.length} ${seriesItems.length === 1 ? 'VARIANT' : 'VARIANTS'}`,
    A4_W - PAD_X,
    galleryHeaderY
  );
  ctx.restore();

  const gridTop = galleryHeaderY + 22;
  const gridBottom = A4_H - PAD_Y - 36;
  const availH = gridBottom - gridTop; // 545px

  if (displayItems.length === 0) {
    ctx.save();
    drawRoundedRectPath(ctx, PAD_X, gridTop + 12, CONTENT_W, 120, 12);
    ctx.fillStyle = '#f8f8fa';
    ctx.fill();
    ctx.font = `500 12px ${FONT_BODY}`;
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'Single-profile series — full specification shown above.',
      PAD_X + CONTENT_W / 2,
      gridTop + 72
    );
    ctx.restore();
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), links };
  }

  // Pack columns tightly (starting at 4 cols, increasing columns so fixed 3:4 height fits without gaps)
  const gapX = 11;
  const gapY = 11;
  let chosenCols = 4;
  let chosenRows = 1;
  let chosenImgW = (CONTENT_W - gapX * 3) / 4;
  let chosenImgH = chosenImgW * (4 / 3);
  let captionH = 20;
  let foundGrid = false;

  for (let c = 4; c <= 8; c++) {
    const r = Math.max(1, Math.ceil(displayItems.length / c));
    if (r > 4) continue;
    const capH = r <= 3 ? 20 : 0;
    const w = (CONTENT_W - gapX * (c - 1)) / c;
    const h = w * (4 / 3);
    const totalH = r * (h + capH) + (r - 1) * gapY;
    if (totalH <= availH) {
      chosenCols = c;
      chosenRows = r;
      chosenImgW = w;
      chosenImgH = h;
      captionH = capH;
      foundGrid = true;
      break;
    }
  }

  // Fallback cap if extremely high count: 4 rows x 8 cols fixed height
  if (!foundGrid) {
    chosenRows = 4;
    chosenCols = 8;
    captionH = 0;
    const maxH = (availH - gapY * 3) / 4;
    chosenImgH = maxH;
    chosenImgW = maxH * 0.75;
  }

  const rowH = chosenImgH + captionH;
  const totalGridH = chosenRows * rowH + gapY * (chosenRows - 1);
  const startY = gridTop + Math.max(0, (availH - totalGridH) / 2);

  for (let idx = 0; idx < displayItems.length && idx < chosenCols * chosenRows; idx++) {
    const r = Math.floor(idx / chosenCols);
    const c = idx % chosenCols;
    const imgX = PAD_X + c * (chosenImgW + gapX);
    const cellY = startY + r * (rowH + gapY);
    const item = displayItems[idx];

    drawFittedImage(
      ctx,
      itemImgs[idx],
      imgX,
      cellY,
      chosenImgW,
      chosenImgH,
      8,
      'cover',
      '#f4f4f6'
    );

    const itemViewerUrl = buildImageViewerUrl(
      item.image,
      `${item.label}${item.code ? ` (${item.code})` : ''}`
    );
    if (itemViewerUrl) {
      links.push({ x: imgX, y: cellY, w: chosenImgW, h: chosenImgH, url: itemViewerUrl });
    }

    if (item.code) {
      const compactBadge = chosenCols >= 5;
      drawBadgePill(ctx, item.code, imgX + 6, cellY + 6, {
        font: `700 ${compactBadge ? '8.5px' : '9.5px'} ${FONT_MONO}`,
        bg: '#111827',
        fg: '#ffffff',
        border: 'rgba(255,255,255,0.28)',
        height: compactBadge ? 17 : 20,
        padX: compactBadge ? 6 : 8,
      });
    }

    if (
      idx === chosenCols * chosenRows - 1 &&
      seriesItems.length > chosenCols * chosenRows
    ) {
      drawBadgePill(
        ctx,
        `+${seriesItems.length - chosenCols * chosenRows}`,
        imgX + chosenImgW - 42,
        cellY + chosenImgH - 25,
        {
          font: `700 9px ${FONT_MONO}`,
          bg: 'rgba(17,24,39,0.92)',
          fg: '#ffffff',
          height: 18,
          padX: 6,
        }
      );
    }

    if (captionH > 0) {
      ctx.save();
      ctx.font = `600 ${chosenCols >= 6 ? '9.5px' : '10.5px'} ${FONT_DISPLAY}`;
      const cap = wrapTextLines(ctx, item.label, chosenImgW - 2, 1);
      drawTextBlock(ctx, cap, imgX + 1, cellY + chosenImgH + 4, 14, ctx.font, '#111111');
      ctx.restore();
    }
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), links };
}

async function renderDetailOverviewSheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  firstItem: DetailGalleryItem,
  specRows: [string, string][],
  totalSheets: number
): Promise<RenderedPdfSheet> {
  const { canvas, ctx } = createSheetCanvas();
  const links: PdfImageLink[] = [];

  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `1 / ${totalSheets}`
  );

  // Title Block (y = 76)
  let curY = 76;
  curY = drawTextBlock(
    ctx,
    [(product.type || '').toUpperCase()],
    PAD_X,
    curY,
    15,
    `600 11px ${FONT_BODY}`,
    '#6b7280'
  );
  curY += 3;

  ctx.font = `700 31px ${FONT_DISPLAY}`;
  const titleLines = wrapTextLines(ctx, product.name, CONTENT_W, 2);
  curY = drawTextBlock(ctx, titleLines, PAD_X, curY, 37, `700 31px ${FONT_DISPLAY}`, '#111111');
  curY += 3;

  const codeLine = `CODE ${product.primaryCode}${
    product.seriesCodeRange ? `   (SERIES: ${product.seriesCodeRange})` : ''
  }`;
  curY = drawTextBlock(ctx, [codeLine], PAD_X, curY, 15, `500 11px ${FONT_MONO}`, '#6b7280');

  // Measure bottom Two-Column section first so the 3:4 Hero stretches as large as the website (flex: 1)
  const leftW = 368;
  const rightX = PAD_X + leftW + 32;
  const rightW = 302;

  ctx.font = `400 12.5px ${FONT_BODY}`;
  const descLines = wrapTextLines(ctx, product.summary || '', leftW, 5);

  const featuresList = product.features || [];
  let chipRows = 0;
  if (featuresList.length > 0) {
    let simX = 0;
    chipRows = 1;
    ctx.font = `500 11px ${FONT_BODY}`;
    for (const feat of featuresList) {
      const chipW = Math.ceil(ctx.measureText(feat).width + 20);
      if (simX + chipW > leftW && simX > 0) {
        simX = 0;
        chipRows += 1;
        if (chipRows >= 3) break;
      }
      simX += chipW + 6;
    }
  }
  const leftBlockH =
    19 +
    (descLines.length > 0 ? descLines.length * 18 + 8 : 0) +
    (chipRows > 0 ? chipRows * 29 - 5 : 0);

  const displaySpecs = (
    specRows.length > 0 ? specRows.slice(0, 8) : ([['Category', product.type]] as [string, string][])
  ).slice(0, 8);
  const rightBlockH = 19 + displaySpecs.length * 26;

  const bottomBlockH = Math.min(275, Math.max(leftBlockH, rightBlockH));
  const twoTop = A4_H - PAD_Y - 36 - bottomBlockH; // Footer top is 1061 -> margin above footer

  // Dynamic Hero Showcase Band: fills full remaining vertical space (like .hero { flex: 1 } on web)
  const heroBoxTop = curY + 12;
  const heroBoxH = Math.max(435, twoTop - 16 - heroBoxTop);
  const heroBoxX = PAD_X;

  ctx.save();
  drawRoundedRectPath(ctx, heroBoxX, heroBoxTop, CONTENT_W, heroBoxH, 12);
  ctx.fillStyle = '#f6f7f9';
  ctx.fill();
  ctx.restore();

  // Centered 3:4 Portrait Hero Frame sized dynamically to match the website hero scale
  const frameH = Math.max(360, heroBoxH - 28);
  const frameW = Math.round(frameH * 0.75); // exact 3:4 portrait aspect ratio
  const frameX = heroBoxX + (CONTENT_W - frameW) / 2;
  const frameY = heroBoxTop + (heroBoxH - frameH) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.24)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 14;
  drawRoundedRectPath(ctx, frameX, frameY, frameW, frameH, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  const heroImg = firstItem.image
    ? await loader.load(getOptimizedImageUrl(firstItem.image, 'detail'))
    : null;
  drawFittedImage(ctx, heroImg, frameX, frameY, frameW, frameH, 10, 'cover', '#ffffff');

  const detailHeroUrl = buildImageViewerUrl(
    firstItem.image,
    `${product.name}${firstItem.code ? ` (${firstItem.code})` : ''}`
  );
  if (detailHeroUrl) {
    links.push({ x: frameX, y: frameY, w: frameW, h: frameH, url: detailHeroUrl });
  }

  if (firstItem.code) {
    drawBadgePill(ctx, firstItem.code, frameX + 10, frameY + 10, {
      font: `700 11px ${FONT_MONO}`,
      bg: '#111827',
      fg: '#ffffff',
      border: 'rgba(255,255,255,0.28)',
      height: 22,
      padX: 10,
    });
  }

  // Render Left Column (Overview + Summary + Chips)
  let leftY = twoTop;
  leftY = drawTextBlock(
    ctx,
    ['PRODUCT OVERVIEW'],
    PAD_X,
    leftY,
    15,
    `600 10.5px ${FONT_BODY}`,
    '#6b7280'
  );
  leftY += 4;

  leftY = drawTextBlock(ctx, descLines, PAD_X, leftY, 18, `400 12.5px ${FONT_BODY}`, '#27272a');
  leftY += 8;

  let chipX = PAD_X;
  let chipY = leftY;
  const chipGap = 6;
  const chipH = 23;
  for (const feat of featuresList) {
    if (chipY + chipH > A4_H - PAD_Y - 34) break;
    ctx.font = `500 10.5px ${FONT_BODY}`;
    const chipW = Math.ceil(ctx.measureText(feat).width + 18);
    if (chipX + chipW > PAD_X + leftW && chipX > PAD_X) {
      chipX = PAD_X;
      chipY += chipH + 6;
    }
    if (chipY + chipH > A4_H - PAD_Y - 34) break;
    drawBadgePill(ctx, feat, chipX, chipY, {
      font: `500 10.5px ${FONT_BODY}`,
      bg: '#f4f4f5',
      fg: '#111111',
      border: '#e5e7eb',
      height: chipH,
      padX: 9,
    });
    chipX += chipW + chipGap;
  }

  // Render Right Column (Technical Specifications Table)
  let rightY = twoTop;
  rightY = drawTextBlock(
    ctx,
    ['TECHNICAL SPECIFICATIONS'],
    rightX,
    rightY,
    15,
    `600 10.5px ${FONT_BODY}`,
    '#6b7280'
  );
  rightY += 4;

  for (const [key, val] of displaySpecs) {
    if (rightY + 25 > A4_H - PAD_Y - 34) break;
    ctx.save();
    ctx.font = `400 11.5px ${FONT_BODY}`;
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(key, rightX, rightY + 12.5);

    ctx.font = `600 11.5px ${FONT_BODY}`;
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), rightX + rightW, rightY + 12.5);

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX, rightY + 25);
    ctx.lineTo(rightX + rightW, rightY + 25);
    ctx.stroke();
    ctx.restore();
    rightY += 26;
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), links };
}

/**
 * Renders Sheet 2+ of Detail Series PDF in a clean 3-row x 3-column grid (9 strict 3:4 items/page)
 * with clickable image links opening the standalone on-site Cloudinary image viewer.
 */
async function renderDetailGallerySheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  group: DetailGalleryItem[],
  sheetNum: number,
  totalSheets: number
): Promise<RenderedPdfSheet> {
  const { canvas, ctx } = createSheetCanvas();
  const links: PdfImageLink[] = [];

  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `${sheetNum} / ${totalSheets}`
  );

  const gridTop = 78;
  const cols = 3;
  const rows = 3;
  const gapX = 18;
  const gapY = 14;
  const colW = (CONTENT_W - gapX * (cols - 1)) / cols; // 222px
  const cellH = (A4_H - PAD_Y - 36 - gridTop - gapY * (rows - 1)) / rows; // ~312px
  // Fixed 3:4 portrait frame inside each 3x3 cell leaving crisp space below for name + specs
  const imgH = 262;
  const imgW = Math.round(imgH * 0.75); // 196.5 -> 196px (strict 3:4!)

  const loadedImgs = await Promise.all(
    group.map((item) => loader.load(getOptimizedImageUrl(item.image, 'detail')))
  );

  for (let idx = 0; idx < group.length && idx < 9; idx++) {
    const item = group[idx];
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const slotX = PAD_X + col * (colW + gapX);
    const cx = slotX + (colW - imgW) / 2;
    const cy = gridTop + row * (cellH + gapY);

    drawFittedImage(ctx, loadedImgs[idx], cx, cy, imgW, imgH, 9, 'cover', '#f4f4f6');

    const itemViewerUrl = buildImageViewerUrl(
      item.image,
      `${item.name}${item.code ? ` (${item.code})` : ''}`
    );
    if (itemViewerUrl) {
      links.push({ x: cx, y: cy, w: imgW, h: imgH, url: itemViewerUrl });
    }

    if (item.code) {
      drawBadgePill(ctx, item.code, cx + 8, cy + 8, {
        font: `700 9.5px ${FONT_MONO}`,
        bg: '#111827',
        fg: '#ffffff',
        border: 'rgba(255,255,255,0.28)',
        height: 19,
        padX: 8,
      });
    }

    let infoY = cy + imgH + 6;
    ctx.font = `700 11.5px ${FONT_DISPLAY}`;
    const nameLines = wrapTextLines(ctx, item.name, imgW, 1);
    infoY = drawTextBlock(ctx, nameLines, cx, infoY, 15, `700 11.5px ${FONT_DISPLAY}`, '#111111');
    infoY += 2;

    const specsEntries = Object.entries(item.specs || {})
      .filter(([k]) => {
        const lower = k.toLowerCase();
        return (
          !lower.includes('series code') &&
          !lower.includes('serial slot') &&
          !lower.includes('price') &&
          !lower.includes('gst')
        );
      })
      .slice(0, 2);

    if (specsEntries.length > 0 && infoY + 20 <= cy + cellH + 4) {
      let sx = cx;
      const specColW = Math.floor((imgW - 10) / specsEntries.length);
      for (const [sk, sv] of specsEntries) {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `500 8px ${FONT_BODY}`;
        ctx.fillStyle = '#6b7280';
        ctx.fillText(sk.toUpperCase(), sx, infoY);
        ctx.font = `600 9.5px ${FONT_BODY}`;
        ctx.fillStyle = '#111111';
        const vLines = wrapTextLines(ctx, String(sv), specColW, 1);
        ctx.fillText(vLines[0] || '', sx, infoY + 9);
        ctx.restore();
        sx += specColW + 10;
      }
    }
  }

  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), links };
}

/**
 * Generates and saves Category Catalogue PDF:
 * 1 dedicated A4 sheet per series — Top ~40% (3:4 Hero + Specifications) &
 * Bottom ~60% (Non-hero series images in tight fixed-height multi-column 3:4 grid).
 */
export async function exportCategoryCataloguePdf(
  catalogue: Catalogue,
  products: Product[],
  onProgress?: (progressText: string) => void
): Promise<void> {
  if (!products || products.length === 0) {
    throw new Error('No catalogue items found to export.');
  }

  onProgress?.('Preparing layout...');
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const totalPages = products.length;
  const loader = createImageLoader();

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let s = 0; s < products.length; s++) {
      onProgress?.(`Page ${s + 1}/${totalPages}`);
      const rendered = await renderCategorySeriesSplitSheet(
        loader,
        catalogue,
        products[s],
        s + 1,
        totalPages
      );
      if (s > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(rendered.dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      applySheetLinks(pdf, rendered.links);
    }

    const filename = formatCataloguePdfFilename(
      catalogue.title || catalogue.slug,
      catalogue.brand && !/decor\s*drapes/i.test(catalogue.brand)
        ? catalogue.brand
        : 'SeriesCollection',
      'Decor Drapes Instyle'
    );
    pdf.save(filename);
  } finally {
    loader.dispose();
  }
}

/**
 * Generates and saves Detail Series PDF (Sheet 1: 3:4 Portrait Hero + Specs, Sheet 2+: 3x3 9-up grid)
 * with embedded image links pointing to the standalone on-site image viewer.
 */
export async function exportDetailCataloguePdf(
  product: Product,
  catalogue: Catalogue,
  firstItem: DetailGalleryItem,
  galleryGroups: DetailGalleryItem[][],
  specRows: [string, string][],
  onProgress?: (progressText: string) => void
): Promise<void> {
  onProgress?.('Preparing layout...');
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  // Re-chunk all secondary series items into 3x3 (9 per page) for Detail PDF sheets
  const allSecondary = galleryGroups.flat();
  const pdfGridGroups: DetailGalleryItem[][] = [];
  for (let i = 0; i < allSecondary.length; i += 9) {
    pdfGridGroups.push(allSecondary.slice(i, i + 9));
  }

  const totalSheets = 1 + pdfGridGroups.length;
  const loader = createImageLoader();

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    onProgress?.(`Page 1/${totalSheets}`);
    const sheet1 = await renderDetailOverviewSheet(
      loader,
      catalogue,
      product,
      firstItem,
      specRows,
      totalSheets
    );
    pdf.addImage(sheet1.dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    applySheetLinks(pdf, sheet1.links);

    for (let n = 0; n < pdfGridGroups.length; n++) {
      const sheetNum = n + 2;
      onProgress?.(`Page ${sheetNum}/${totalSheets}`);
      const sheetN = await renderDetailGallerySheet(
        loader,
        catalogue,
        product,
        pdfGridGroups[n],
        sheetNum,
        totalSheets
      );
      pdf.addPage('a4', 'portrait');
      pdf.addImage(sheetN.dataUrl, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
      applySheetLinks(pdf, sheetN.links);
    }

    const filename = formatCataloguePdfFilename(
      catalogue.title || product.type,
      `${product.primaryCode} ${product.name}`,
      'Decor Drapes Instyle'
    );
    pdf.save(filename);
  } finally {
    loader.dispose();
  }
}
