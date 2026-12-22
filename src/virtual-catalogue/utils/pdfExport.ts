import { jsPDF } from 'jspdf';
import { Catalogue, Product } from '../types/catalogue';
import { getOptimizedImageUrl } from './image';
import { formatB2BPrice } from './price';
import { buildCataloguePath } from './routing';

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
  price?: number;
  currency?: string;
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
  imageData: Uint8Array | string;
  links: PdfImageLink[];
}

type DrawableImage = ImageBitmap | HTMLImageElement;

function getDrawableSize(img: DrawableImage): { w: number; h: number } {
  if ('naturalWidth' in img) {
    return { w: img.naturalWidth, h: img.naturalHeight };
  }
  return { w: img.width, h: img.height };
}

/**
 * Resolves right-sized CDN images specifically for PDF canvas draw dimensions so
 * multi-page PDF exports don't download 1400px+ / multi-MB raw assets for small grid slots.
 */
function getPdfImageUrl(rawSrc: string, tier: 'hero' | 'grid'): string {
  const src = (rawSrc || '').trim();
  if (!src) return getOptimizedImageUrl(src, tier === 'hero' ? 'print' : 'thumb');
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }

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
    const transform =
      tier === 'hero' ? 'c_scale,w_750,q_80,f_auto' : 'c_scale,w_420,q_auto:eco,f_auto';
    return `https://res.cloudinary.com/${cloud}/image/upload/${transform}/${segs.join('/')}`;
  }

  return getOptimizedImageUrl(src, tier === 'hero' ? 'print' : 'thumb');
}

async function waitForFontsReady(timeoutMs = 400): Promise<void> {
  if (!document.fonts?.ready) return;
  await Promise.race([
    document.fonts.ready.catch(() => {}),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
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

function buildSeriesDetailUrl(catalogueSlug: string, productCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.decordrapesinstyle.com';
  return `${origin}${buildCataloguePath(catalogueSlug, productCode)}`;
}

function measureHeadingPriceWidth(
  ctx: CanvasRenderingContext2D,
  b2bPrice: string,
  large = false
): number {
  ctx.save();
  ctx.font = `600 8.5px ${FONT_BODY}`;
  const labelW = ctx.measureText('B2B PRICE').width;
  ctx.font = `700 ${large ? 20 : 16}px ${FONT_DISPLAY}`;
  const valW = ctx.measureText(`${b2bPrice} / sq.ft`).width;
  ctx.font = `500 8.5px ${FONT_BODY}`;
  const gstW = ctx.measureText('GST charges extra').width;
  ctx.restore();
  return Math.ceil(Math.max(labelW, valW, gstW));
}

/**
 * Draws B2B rate per sq.ft + GST note aligned cleanly to the right of the series heading.
 */
function drawHeadingB2BPrice(
  ctx: CanvasRenderingContext2D,
  rightEdgeX: number,
  topY: number,
  b2bPrice: string,
  large = false
): void {
  ctx.save();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';

  ctx.font = `600 8.5px ${FONT_BODY}`;
  ctx.fillStyle = '#6b7280';
  ctx.fillText('B2B PRICE', rightEdgeX, topY);

  ctx.font = `700 ${large ? 20 : 16}px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#111111';
  ctx.fillText(`${b2bPrice} / sq.ft`, rightEdgeX, topY + 11);

  ctx.font = `500 8.5px ${FONT_BODY}`;
  ctx.fillStyle = '#6b7280';
  ctx.fillText('GST charges extra', rightEdgeX, topY + (large ? 34 : 30));

  ctx.restore();
}

/**
 * Draws muted "View live" text before a hollow circular tilt-up arrow icon (↗),
 * keeping text, border, and icon in the same subtle neutral tone with zero fill.
 */
function drawSeriesDetailLinkIcon(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  y: number,
  diameter = 22,
  align: 'left' | 'right' = 'left'
): { x: number; y: number; w: number; h: number } {
  const tone = 'rgba(17, 24, 39, 0.48)';
  const r = diameter / 2;
  const gap = 6;

  ctx.save();
  ctx.font = `500 9.5px ${FONT_BODY}`;
  const labelText = '(View live';
  const closeText = ')';
  const labelW = ctx.measureText(labelText).width;
  const closeW = ctx.measureText(closeText).width;
  const totalW = Math.ceil(labelW + gap + diameter + 3 + closeW);

  const leftX = align === 'left' ? anchorX : anchorX - totalW;
  const circleX = leftX + labelW + gap;
  const cx = circleX + r;
  const cy = y + r;

  ctx.fillStyle = tone;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, leftX, cy + 0.5);

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const arm = r * 0.36;
  ctx.strokeStyle = tone;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy + arm);
  ctx.lineTo(cx + arm, cy - arm);
  ctx.moveTo(cx - arm * 0.15, cy - arm);
  ctx.lineTo(cx + arm, cy - arm);
  ctx.lineTo(cx + arm, cy + arm * 0.15);
  ctx.stroke();

  ctx.fillStyle = tone;
  ctx.fillText(closeText, circleX + diameter + 3, cy + 0.5);

  ctx.restore();
  return { x: leftX, y, w: totalW, h: diameter };
}

function measureSeriesHeadingWithViewLive(
  ctx: CanvasRenderingContext2D,
  name: string,
  maxW: number,
  titleFont: string,
  lineH: number,
  diameter = 22
): {
  titleLines: string[];
  inlineSameLine: boolean;
  inlineOffsetX: number;
  blockH: number;
} {
  ctx.save();
  ctx.font = titleFont;
  const titleLines = wrapTextLines(ctx, name, maxW, 2);
  const lastLine = titleLines[titleLines.length - 1] || '';
  const lastLineW = ctx.measureText(lastLine).width;
  ctx.font = `500 9.5px ${FONT_BODY}`;
  const linkW = Math.ceil(ctx.measureText('(View live').width + 6 + diameter + 3 + ctx.measureText(')').width);
  ctx.restore();

  const inlineGap = 10;
  const inlineSameLine = titleLines.length > 0 && lastLineW + inlineGap + linkW <= maxW;
  const blockH = inlineSameLine
    ? titleLines.length * lineH
    : titleLines.length * lineH + diameter + 6;

  return {
    titleLines,
    inlineSameLine,
    inlineOffsetX: lastLineW + inlineGap,
    blockH,
  };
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
 * Fetches and decodes images using browser HTTP cache first (`force-cache`), off-thread
 * `createImageBitmap` decoding, and CORS-safe fallback so PDFs never blank or stall.
 */
function createImageLoader(): {
  load: (src: string) => Promise<DrawableImage | null>;
  prefetch: (urls: string[], concurrency?: number) => void;
  dispose: () => void;
} {
  const cache = new Map<string, Promise<DrawableImage | null>>();
  const objectUrls: string[] = [];
  const bitmaps: ImageBitmap[] = [];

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

  const decodeBlob = async (blob: Blob): Promise<DrawableImage | null> => {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(blob);
        bitmaps.push(bitmap);
        return bitmap;
      } catch { /* fall back to object URL element decode */ }
    }
    const objUrl = URL.createObjectURL(blob);
    objectUrls.push(objUrl);
    return loadFromElement(objUrl, false);
  };

  const tryFetchDecode = async (
    url: string,
    cacheMode: RequestCache
  ): Promise<DrawableImage | null> => {
    try {
      const res = await fetch(url, { mode: 'cors', cache: cacheMode });
      if (res.ok) {
        const blob = await res.blob();
        if (blob.size > 0) {
          return await decodeBlob(blob);
        }
      }
    } catch { /* fall through */ }
    return null;
  };

  const load = (rawSrc: string): Promise<DrawableImage | null> => {
    if (!rawSrc) return Promise.resolve(null);
    const key = rawSrc.trim();
    const existing = cache.get(key);
    if (existing) return existing;

    const promise = (async (): Promise<DrawableImage | null> => {
      // Data URIs, blobs, and same-origin static logos load directly without CORS issues
      if (key.startsWith('data:') || key.startsWith('blob:') || key.startsWith('/')) {
        return loadFromElement(key, false);
      }

      // 1. Hit browser HTTP cache first for near-instant repeat/viewed image loads
      const cachedHit = await tryFetchDecode(key, 'force-cache');
      if (cachedHit) return cachedHit;

      // 2. Bypass potentially poisoned non-CORS cache entry if force-cache failed CORS
      const freshHit = await tryFetchDecode(key, 'no-store');
      if (freshHit) return freshHit;

      // 3. Last-resort HTMLImageElement fallback with clean CORS bust param
      const bustUrl = `${key}${key.includes('?') ? '&' : '?'}pdf_cors=1`;
      return (await loadFromElement(bustUrl, true)) || (await loadFromElement(key, true));
    })();

    cache.set(key, promise);
    return promise;
  };

  const prefetch = (urls: string[], concurrency = 12): void => {
    const queue: string[] = [];
    const seen = new Set<string>();
    for (const raw of urls) {
      const key = (raw || '').trim();
      if (!key || seen.has(key) || cache.has(key)) continue;
      seen.add(key);
      queue.push(key);
    }
    if (queue.length === 0) return;

    let idx = 0;
    const workerCount = Math.min(concurrency, queue.length);
    for (let w = 0; w < workerCount; w++) {
      void (async () => {
        while (idx < queue.length) {
          const url = queue[idx++];
          await load(url).catch(() => null);
        }
      })();
    }
  };

  const dispose = () => {
    bitmaps.forEach((bmp) => {
      try {
        bmp.close();
      } catch { /* ignore */ }
    });
    bitmaps.length = 0;
    objectUrls.forEach((u) => {
      try {
        URL.revokeObjectURL(u);
      } catch { /* ignore */ }
    });
    objectUrls.length = 0;
    cache.clear();
  };

  return { load, prefetch, dispose };
}

interface SheetSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  reset: () => void;
  toPdfImage: () => Promise<Uint8Array | string>;
  dispose: () => void;
}

function createSheetSurface(): SheetSurface {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W * RETINA_SCALE;
  canvas.height = A4_H * RETINA_SCALE;
  const ctx = canvas.getContext('2d', { alpha: false })!;

  const reset = () => {
    ctx.setTransform(RETINA_SCALE, 0, 0, RETINA_SCALE, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, A4_W, A4_H);
  };
  reset();

  const toPdfImage = (): Promise<Uint8Array | string> =>
    new Promise((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              blob
                .arrayBuffer()
                .then((buf) => resolve(new Uint8Array(buf)))
                .catch(() => resolve(canvas.toDataURL('image/jpeg', 0.86)));
            } else {
              resolve(canvas.toDataURL('image/jpeg', 0.86));
            }
          },
          'image/jpeg',
          0.86
        );
      } else {
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      }
    });

  const dispose = () => {
    canvas.width = 0;
    canvas.height = 0;
  };

  return { canvas, ctx, reset, toPdfImage, dispose };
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
  img: DrawableImage | null,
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

  if (img) {
    const { w: nw, h: nh } = getDrawableSize(img);
    if (nw > 0 && nh > 0) {
      const innerW = Math.max(1, w - pad * 2);
      const innerH = Math.max(1, h - pad * 2);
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
  price?: number;
  currency?: string;
}

/**
 * Collects series variant/gallery images EXCLUDING the hero image so the bottom grid
 * shows only the series images without duplicating the hero shot.
 */
function collectNonHeroSeriesItems(
  product: Product,
  heroSrc: string,
  currency: string
): SeriesGalleryItem[] {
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
          price: typeof v.price === 'number' && v.price > 0 ? v.price : undefined,
          currency,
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
          currency,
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
  surface: SheetSurface,
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  pageNumber: number,
  totalPages: number
): Promise<RenderedPdfSheet> {
  surface.reset();
  const { ctx } = surface;
  const links: PdfImageLink[] = [];

  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `${pageNumber} / ${totalPages}`
  );

  const defaultCurrency = product.currency || catalogue.currency || '₹';
  const heroSrc = product.heroImage || product.images?.[0] || catalogue.coverImage || '';
  const seriesItems = collectNonHeroSeriesItems(product, heroSrc, defaultCurrency);
  const heroB2BPrice = formatB2BPrice(product.price, defaultCurrency);
  const anyVariantHasPrice = seriesItems.some((it) => Boolean(formatB2BPrice(it.price, it.currency)));

  // Up to 32 items fit smoothly in fixed-height multi-column 3:4 rows inside bottom 60%
  const displayItems = seriesItems.slice(0, 32);
  const [heroImg, ...itemImgs] = await Promise.all([
    heroSrc ? loader.load(getPdfImageUrl(heroSrc, 'hero')) : Promise.resolve(null),
    ...displayItems.map((it) => loader.load(getPdfImageUrl(it.image, 'grid'))),
  ]);

  // ===== ADAPTIVE TOP/BOTTOM RATIO: expands Hero cleanly to eliminate slack above/below 1–2 rows =====
  const topY = 78;
  const gridBottom = A4_H - PAD_Y - 36; // 1047
  const sepOverhead = 46; // 14 sepGap + 12 header + 20 title->grid
  const gapX = 8;
  const gapY = 8;

  interface SolvedGrid {
    heroMatH: number;
    heroMatW: number;
    heroW: number;
    heroH: number;
    cols: number;
    rows: number;
    imgW: number;
    imgH: number;
    captionH: number;
  }

  const buildHeroDimensions = (heroMatH: number) => {
    const heroH = Math.min(heroMatH - 28, 440);
    const heroW = Math.round(heroH * 0.75);
    const exactHeroH = Math.round(heroW * (4 / 3));
    const heroMatW = Math.min(354, heroW + 22);
    return { heroMatH, heroMatW, heroW, heroH: exactHeroH };
  };

  const solveForHeroHeight = (candidateMatH: number): SolvedGrid | null => {
    const heroDims = buildHeroDimensions(candidateMatH);
    const availH = gridBottom - (topY + candidateMatH + sepOverhead);

    if (displayItems.length === 0) {
      return {
        ...heroDims,
        cols: 4,
        rows: 0,
        imgW: 0,
        imgH: 0,
        captionH: 0,
      };
    }

    // Low variant count (1-3): 1 centered row sized proportionally to remaining space
    if (displayItems.length <= 3) {
      const capH = anyVariantHasPrice ? 30 : 19;
      const c = displayItems.length;
      const maxColW = c === 1 ? 290 : (CONTENT_W - gapX * (c - 1)) / c;
      const maxImgHFromAvail = availH - capH;
      if (maxImgHFromAvail < 120) return null;
      const iW = Math.min(maxColW, maxImgHFromAvail * 0.75);
      const iH = iW * (4 / 3);
      return {
        ...heroDims,
        cols: c,
        rows: 1,
        imgW: iW,
        imgH: iH,
        captionH: capH,
      };
    }

    // 4+ variants: tight fixed-height multi-column rows (starting at 4 cols, expanding up to 8 cols)
    for (let c = 4; c <= 8; c++) {
      const r = Math.max(1, Math.ceil(displayItems.length / c));
      if (r > 4) continue;
      const capH = r <= 3 ? (anyVariantHasPrice ? 30 : 19) : 0;
      const w = (CONTENT_W - gapX * (c - 1)) / c;
      const h = w * (4 / 3);
      const totalH = r * (h + capH) + (r - 1) * gapY;
      if (totalH <= availH) {
        return {
          ...heroDims,
          cols: c,
          rows: r,
          imgW: w,
          imgH: h,
          captionH: capH,
        };
      }
    }
    return null;
  };

  let layout: SolvedGrid | null = null;
  const candidateHeights =
    displayItems.length <= 4 ? [472, 418, 374] : [418, 396, 374, 344];
  for (const hCandidate of candidateHeights) {
    layout = solveForHeroHeight(hCandidate);
    if (layout) break;
  }

  // Fallback for ultra-dense series (>24 items): 38/62 with 4 rows x 8 cols fixed height
  if (!layout) {
    const fallbackMatH = 374;
    const availH = gridBottom - (topY + fallbackMatH + sepOverhead);
    const maxH = (availH - gapY * 3) / 4;
    layout = {
      ...buildHeroDimensions(fallbackMatH),
      cols: 8,
      rows: 4,
      imgW: maxH * 0.75,
      imgH: maxH,
      captionH: 0,
    };
  }

  // Auto-absorb unused vertical gap below 1–2 rows (e.g. 5–16 items) by growing the Hero showcase cleanly
  if (layout.rows >= 1 && layout.rows <= 2) {
    const rowHCheck = layout.imgH + layout.captionH;
    const totalGridHCheck = layout.rows * rowHCheck + gapY * Math.max(0, layout.rows - 1);
    const maxExpandedHeroH = Math.min(
      540,
      Math.floor(gridBottom - topY - sepOverhead - totalGridHCheck - 8)
    );
    if (maxExpandedHeroH > layout.heroMatH + 10) {
      layout = {
        ...layout,
        ...buildHeroDimensions(maxExpandedHeroH),
      };
    }
  }

  const heroMatW = layout.heroMatW;
  const heroMatH = layout.heroMatH;
  ctx.save();
  drawRoundedRectPath(ctx, PAD_X, topY, heroMatW, heroMatH, 12);
  ctx.fillStyle = '#f6f7f9';
  ctx.fill();
  ctx.restore();

  const heroW = layout.heroW;
  const heroH = layout.heroH; // strict 3:4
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

  // Reserve space to the right of the series title for B2B Price (/ sq.ft + GST note)
  const infoGap = 24;
  const infoX = PAD_X + heroMatW + infoGap;
  const infoW = CONTENT_W - heroMatW - infoGap;
  const priceClusterW = heroB2BPrice ? measureHeadingPriceWidth(ctx, heroB2BPrice, false) + 14 : 0;

  const catTitleFont = `700 22px ${FONT_DISPLAY}`;
  const catTitleLineH = 27;
  const viewLiveSize = 22;
  const headingLayout = measureSeriesHeadingWithViewLive(
    ctx,
    product.name,
    infoW - priceClusterW,
    catTitleFont,
    catTitleLineH,
    viewLiveSize
  );
  const { titleLines } = headingLayout;

  ctx.font = `400 11.5px ${FONT_BODY}`;
  const summaryLines = product.summary ? wrapTextLines(ctx, product.summary, infoW, 3) : [];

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
  const baseSpecs =
    specRows.length > 0
      ? specRows
      : ([
          product.dimensions?.d ? ['Bore / Dia', `${product.dimensions.d} mm`] : null,
          product.dimensions?.D ? ['Outside Dia', `${product.dimensions.D} mm`] : null,
          product.dimensions?.B ? ['Width', `${product.dimensions.B} mm`] : null,
          ['Category', product.type || 'Custom Window Treatment'],
        ].filter(Boolean) as [string, string][]);

  const displaySpecs = baseSpecs.slice(0, 6);

  const specRowH = 22;
  const estRightH =
    16 + // type
    headingLayout.blockH +
    20 + // code
    (summaryLines.length > 0 ? summaryLines.length * 16.5 + 8 : 0) +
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

  const titleStartY = curY;
  curY = drawTextBlock(ctx, titleLines, infoX, curY, catTitleLineH, catTitleFont, '#111111');

  // Inline "(View live ↗)" directly beside the series heading; price stays right-aligned
  const catViewX = headingLayout.inlineSameLine ? infoX + headingLayout.inlineOffsetX : infoX;
  const catViewY = headingLayout.inlineSameLine
    ? titleStartY + (titleLines.length - 1) * catTitleLineH + Math.max(0, (catTitleLineH - viewLiveSize) / 2) - 2
    : curY + 2;
  const catViewRect = drawSeriesDetailLinkIcon(ctx, catViewX, catViewY, viewLiveSize, 'left');
  links.push({
    ...catViewRect,
    url: buildSeriesDetailUrl(catalogue.slug, product.primaryCode),
  });
  if (!headingLayout.inlineSameLine) {
    curY += viewLiveSize + 6;
  }

  if (heroB2BPrice) {
    drawHeadingB2BPrice(ctx, infoX + infoW, titleStartY - 2, heroB2BPrice, false);
  }

  curY += 2;

  const codeLine = `CODE ${product.primaryCode}${
    product.seriesCodeRange ? `  (${product.seriesCodeRange})` : ''
  }`;
  curY = drawTextBlock(ctx, [codeLine], infoX, curY, 15, `500 10.5px ${FONT_MONO}`, '#6b7280');
  curY += 5;

  if (summaryLines.length > 0) {
    curY = drawTextBlock(ctx, summaryLines, infoX, curY, 16.5, `400 11.5px ${FONT_BODY}`, '#3f3f46');
    curY += 8;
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
  const sepY = topY + heroMatH + 14;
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

  const gridTop = galleryHeaderY + 20;
  const availH = gridBottom - gridTop;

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
    return { imageData: await surface.toPdfImage(), links };
  }

  const chosenCols = layout.cols;
  const chosenRows = layout.rows;
  const chosenImgW = layout.imgW;
  const chosenImgH = layout.imgH;
  const captionH = layout.captionH;

  const rowH = chosenImgH + captionH;
  const totalGridH = chosenRows * rowH + gapY * Math.max(0, chosenRows - 1);
  // Keep top padding tight below the section header so 1–2 rows never float with an awkward void above them
  const startY = gridTop + Math.min(12, Math.max(0, (availH - totalGridH) * 0.25));

  // Center single-row low-count grids cleanly beneath the separator
  const activeColsInRow = Math.min(chosenCols, displayItems.length);
  const gridRowW = activeColsInRow * chosenImgW + gapX * Math.max(0, activeColsInRow - 1);
  const startX =
    displayItems.length <= 3
      ? PAD_X + Math.max(0, (CONTENT_W - gridRowW) / 2)
      : PAD_X;

  for (let idx = 0; idx < displayItems.length && idx < chosenCols * chosenRows; idx++) {
    const r = Math.floor(idx / chosenCols);
    const c = idx % chosenCols;
    const imgX = startX + c * (chosenImgW + gapX);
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
      const nextY = drawTextBlock(ctx, cap, imgX + 1, cellY + chosenImgH + 4, 14, ctx.font, '#111111');
      const vPrice = formatB2BPrice(item.price, item.currency);
      if (vPrice) {
        drawTextBlock(
          ctx,
          [`B2B ${vPrice}/sqft`],
          imgX + 1,
          nextY - 1,
          12,
          `600 9px ${FONT_BODY}`,
          '#52525b'
        );
      }
      ctx.restore();
    }
  }

  return { imageData: await surface.toPdfImage(), links };
}

async function renderDetailOverviewSheet(
  surface: SheetSurface,
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  firstItem: DetailGalleryItem,
  specRows: [string, string][],
  totalSheets: number
): Promise<RenderedPdfSheet> {
  surface.reset();
  const { ctx } = surface;
  const links: PdfImageLink[] = [];

  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `1 / ${totalSheets}`
  );

  // Title Block (y = 76)
  const heroB2BPrice = formatB2BPrice(
    firstItem.price,
    firstItem.currency || product.currency || catalogue.currency || '₹'
  );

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

  const detailPriceW = heroB2BPrice ? measureHeadingPriceWidth(ctx, heroB2BPrice, true) + 16 : 0;
  const detailTitleFont = `700 31px ${FONT_DISPLAY}`;
  const detailTitleLineH = 37;
  const detailViewSize = 24;
  const detailHeading = measureSeriesHeadingWithViewLive(
    ctx,
    product.name,
    CONTENT_W - detailPriceW,
    detailTitleFont,
    detailTitleLineH,
    detailViewSize
  );
  const { titleLines } = detailHeading;
  const titleStartY = curY;
  curY = drawTextBlock(ctx, titleLines, PAD_X, curY, detailTitleLineH, detailTitleFont, '#111111');

  // Inline "(View live ↗)" directly beside the series name; price stays right-aligned
  const detailViewX = detailHeading.inlineSameLine
    ? PAD_X + detailHeading.inlineOffsetX
    : PAD_X;
  const detailViewY = detailHeading.inlineSameLine
    ? titleStartY + (titleLines.length - 1) * detailTitleLineH + Math.max(0, (detailTitleLineH - detailViewSize) / 2) - 2
    : curY + 2;
  const detailHeadingViewRect = drawSeriesDetailLinkIcon(
    ctx,
    detailViewX,
    detailViewY,
    detailViewSize,
    'left'
  );
  links.push({
    ...detailHeadingViewRect,
    url: buildSeriesDetailUrl(catalogue.slug, product.primaryCode),
  });
  if (!detailHeading.inlineSameLine) {
    curY += detailViewSize + 6;
  }

  // Show B2B Price (/ sq.ft + GST charges extra) immediately beside the detail heading
  if (heroB2BPrice) {
    drawHeadingB2BPrice(ctx, A4_W - PAD_X, titleStartY - 2, heroB2BPrice, true);
  }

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
    (descLines.length > 0 ? descLines.length * 18 + 10 : 8) +
    (chipRows > 0 ? chipRows * 29 - 5 : 0);

  const displaySpecs = (
    specRows.length > 0 ? specRows.slice(0, 8) : ([['Category', product.type]] as [string, string][])
  ).slice(0, 8);
  const detailSpecRowH = 24;
  const rightBlockH = 19 + displaySpecs.length * detailSpecRowH;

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
    ? await loader.load(getPdfImageUrl(firstItem.image, 'hero'))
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

  // Render Left Column (Overview + Summary + B2B Price + Chips)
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
  leftY += 10;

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
    if (rightY + detailSpecRowH > A4_H - PAD_Y - 34) break;
    ctx.save();
    ctx.font = `400 11.5px ${FONT_BODY}`;
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(key, rightX, rightY + detailSpecRowH / 2);

    ctx.font = `600 11.5px ${FONT_BODY}`;
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), rightX + rightW, rightY + detailSpecRowH / 2);

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX, rightY + detailSpecRowH);
    ctx.lineTo(rightX + rightW, rightY + detailSpecRowH);
    ctx.stroke();
    ctx.restore();
    rightY += detailSpecRowH;
  }

  return { imageData: await surface.toPdfImage(), links };
}

/**
 * Renders Sheet 2+ of Detail Series PDF in a clean 3-row x 3-column grid (9 strict 3:4 items/page)
 * with clickable image links opening the standalone on-site Cloudinary image viewer.
 */
async function renderDetailGallerySheet(
  surface: SheetSurface,
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  group: DetailGalleryItem[],
  sheetNum: number,
  totalSheets: number
): Promise<RenderedPdfSheet> {
  surface.reset();
  const { ctx } = surface;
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
  const gapX = 14;
  const gapY = 10;
  const colW = (CONTENT_W - gapX * (cols - 1)) / cols; // ~224.6px
  const cellH = (A4_H - PAD_Y - 36 - gridTop - gapY * (rows - 1)) / rows; // ~315px
  // Fixed 3:4 portrait frame leaving crisp space below for name + code (no repeated specs)
  const imgH = 276;
  const imgW = Math.round(imgH * 0.75); // 207px (strict 3:4!)

  const loadedImgs = await Promise.all(
    group.map((item) => loader.load(getPdfImageUrl(item.image, 'grid')))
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

    if (item.code && infoY + 12 <= cy + cellH + 4) {
      drawTextBlock(
        ctx,
        [item.code],
        cx,
        infoY + 1,
        13,
        `500 9.5px ${FONT_MONO}`,
        '#6b7280'
      );
    }
  }

  return { imageData: await surface.toPdfImage(), links };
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
  await waitForFontsReady(400);

  const totalPages = products.length;
  const loader = createImageLoader();
  const surface = createSheetSurface();

  // Warm brand logos + all series hero and grid images concurrently across a 12-slot pool
  const warmupUrls: string[] = ['/logos/instyle-emblem.png', '/logos/bangalore-curtains.png'];
  for (const prod of products) {
    const heroSrc = prod.heroImage || prod.images?.[0] || catalogue.coverImage || '';
    if (heroSrc) warmupUrls.push(getPdfImageUrl(heroSrc, 'hero'));
    const currency = prod.currency || catalogue.currency || '₹';
    const items = collectNonHeroSeriesItems(prod, heroSrc, currency).slice(0, 32);
    for (const it of items) {
      warmupUrls.push(getPdfImageUrl(it.image, 'grid'));
    }
  }
  loader.prefetch(warmupUrls, 12);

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
        surface,
        loader,
        catalogue,
        products[s],
        s + 1,
        totalPages
      );
      if (s > 0) pdf.addPage('a4', 'portrait');
      pdf.addImage(rendered.imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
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
    surface.dispose();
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
  await waitForFontsReady(400);

  // Re-chunk all secondary series items into 3x3 (9 per page) for Detail PDF sheets
  const allSecondary = galleryGroups.flat();
  const pdfGridGroups: DetailGalleryItem[][] = [];
  for (let i = 0; i < allSecondary.length; i += 9) {
    pdfGridGroups.push(allSecondary.slice(i, i + 9));
  }

  const totalSheets = 1 + pdfGridGroups.length;
  const loader = createImageLoader();
  const surface = createSheetSurface();

  // Warm brand logos + hero + all 3x3 grid images in parallel immediately
  const warmupUrls: string[] = ['/logos/instyle-emblem.png', '/logos/bangalore-curtains.png'];
  if (firstItem.image) warmupUrls.push(getPdfImageUrl(firstItem.image, 'hero'));
  for (const item of allSecondary) {
    warmupUrls.push(getPdfImageUrl(item.image, 'grid'));
  }
  loader.prefetch(warmupUrls, 12);

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    onProgress?.(`Page 1/${totalSheets}`);
    const sheet1 = await renderDetailOverviewSheet(
      surface,
      loader,
      catalogue,
      product,
      firstItem,
      specRows,
      totalSheets
    );
    pdf.addImage(sheet1.imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    applySheetLinks(pdf, sheet1.links);

    for (let n = 0; n < pdfGridGroups.length; n++) {
      const sheetNum = n + 2;
      onProgress?.(`Page ${sheetNum}/${totalSheets}`);
      const sheetN = await renderDetailGallerySheet(
        surface,
        loader,
        catalogue,
        product,
        pdfGridGroups[n],
        sheetNum,
        totalSheets
      );
      pdf.addPage('a4', 'portrait');
      pdf.addImage(sheetN.imageData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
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
    surface.dispose();
  }
}
