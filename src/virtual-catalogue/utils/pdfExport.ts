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

function collectProductAllImages(product: Product): string[] {
  const list: string[] = [];
  if (product.heroImage) list.push(product.heroImage);
  if (product.images) {
    for (const img of product.images) {
      if (img && !list.includes(img)) list.push(img);
    }
  }
  if (product.variants) {
    for (const v of product.variants) {
      if (v.images) {
        for (const img of v.images) {
          if (img && !list.includes(img)) list.push(img);
        }
      }
    }
  }
  return list;
}

async function renderCategoryOverviewSheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  pageProducts: Product[],
  pageNumber: number,
  totalPages: number
): Promise<string> {
  const { canvas, ctx } = createSheetCanvas();
  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    catalogue.brand || 'Decor Drapes Instyle',
    `${pageNumber} / ${totalPages}`
  );

  const cardPositions = [
    { y: 80, h: 468, swapped: false },
    { y: 575, h: 468, swapped: true },
  ];

  for (let i = 0; i < pageProducts.length && i < 2; i++) {
    const product = pageProducts[i];
    const { y: cardY, h: cardH, swapped } = cardPositions[i];

    const mediaX = swapped ? PAD_X + 314 + 28 : PAD_X; // 388 : 46
    const mediaW = 360;
    const txX = swapped ? PAD_X : PAD_X + 360 + 28; // 46 : 434
    const txW = 314;

    const allImages = collectProductAllImages(product);
    const largeSrc = allImages[0] ? getOptimizedImageUrl(allImages[0], 'print') : '';
    const otherImages = allImages.slice(1);
    const visibleThumbs = otherImages.slice(0, 4);
    const overflowCount = Math.max(0, otherImages.length - 4);
    const overflowPreviewSrc =
      overflowCount > 0 ? getOptimizedImageUrl(otherImages[4], 'print') : '';

    const heroH = otherImages.length > 0 ? 400 : cardH;

    // Preload media assets for this card in parallel
    const [largeImg, ...thumbImgs] = await Promise.all([
      largeSrc ? loader.load(largeSrc) : Promise.resolve(null),
      ...visibleThumbs.map((src) => loader.load(getOptimizedImageUrl(src, 'print'))),
    ]);
    const overflowImg = overflowPreviewSrc ? await loader.load(overflowPreviewSrc) : null;

    // Hero frame (.ph)
    drawFittedImage(ctx, largeImg, mediaX, cardY, mediaW, heroH, 12, 'contain', '#f4f4f6', 6);

    // Single horizontal swatch row (4 sub-images + 5th +N mockup tile)
    if (otherImages.length > 0) {
      const thumbY = cardY + heroH + 8;
      const thumbW = 46;
      const thumbH = 60;
      const gap = 6;
      for (let t = 0; t < visibleThumbs.length; t++) {
        const tx = mediaX + t * (thumbW + gap);
        drawFittedImage(ctx, thumbImgs[t], tx, thumbY, thumbW, thumbH, 6, 'contain', '#f4f4f6', 2);
      }

      if (overflowCount > 0) {
        const bx = mediaX + visibleThumbs.length * (thumbW + gap);
        ctx.save();
        drawRoundedRectPath(ctx, bx, thumbY, thumbW, thumbH, 6);
        ctx.fillStyle = '#18181b';
        ctx.fill();
        ctx.clip();

        if (overflowImg && overflowImg.naturalWidth > 0) {
          ctx.globalAlpha = 0.42;
          const sc = Math.min(thumbW / overflowImg.naturalWidth, thumbH / overflowImg.naturalHeight);
          const dw = overflowImg.naturalWidth * sc;
          const dh = overflowImg.naturalHeight * sc;
          ctx.drawImage(
            overflowImg,
            bx + (thumbW - dw) / 2,
            thumbY + (thumbH - dh) / 2,
            dw,
            dh
          );
          ctx.globalAlpha = 1;
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 12px ${FONT_MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`+${overflowCount}`, bx + thumbW / 2, thumbY + thumbH / 2 + 0.5);
        ctx.restore();
      }
    }

    // Text Column (measure total height first so it centers vertically inside cardH)
    const specsEntries = Object.entries(product.specs || {}).filter(([k]) => {
      const lower = k.toLowerCase();
      return !lower.includes('price') && !lower.includes('gst');
    });
    const bore = product.dimensions?.d ? `${product.dimensions.d} mm` : specsEntries[0]?.[1] || '-';
    const od = product.dimensions?.D ? `${product.dimensions.D} mm` : specsEntries[1]?.[1] || '-';
    const width = product.dimensions?.B ? `${product.dimensions.B} mm` : specsEntries[2]?.[1] || '-';
    const boreLabel = product.dimensions?.d ? 'Bore' : specsEntries[0]?.[0]?.slice(0, 12) || 'Spec 1';
    const odLabel = product.dimensions?.D ? 'OD' : specsEntries[1]?.[0]?.slice(0, 12) || 'Spec 2';
    const widthLabel = product.dimensions?.B ? 'Width' : specsEntries[2]?.[0]?.slice(0, 12) || 'Spec 3';

    ctx.font = `700 23px ${FONT_DISPLAY}`;
    const titleLines = wrapTextLines(ctx, product.name, txW, 2);

    ctx.font = `400 12.5px ${FONT_BODY}`;
    const summaryLines = wrapTextLines(ctx, product.summary || '', txW, 4);

    const featList = (product.features || []).slice(0, 3);
    const totalTextH =
      18 + // type
      titleLines.length * 28 +
      20 + // code
      (summaryLines.length > 0 ? summaryLines.length * 18 + 8 : 0) +
      featList.length * 25 +
      (featList.length > 0 ? 8 : 0) +
      38; // specs row

    let curY = cardY + Math.max(0, (cardH - totalTextH) / 2);

    // Type kicker
    curY = drawTextBlock(
      ctx,
      [(product.type || '').toUpperCase()],
      txX,
      curY,
      16,
      `600 10.5px ${FONT_BODY}`,
      '#6b7280'
    );
    curY += 2;

    // Product Title
    curY = drawTextBlock(ctx, titleLines, txX, curY, 28, `700 23px ${FONT_DISPLAY}`, '#111111');
    curY += 2;

    // Code line
    const codeText = `CODE ${product.primaryCode}${
      product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''
    }`;
    curY = drawTextBlock(ctx, [codeText], txX, curY, 16, `500 10.5px ${FONT_MONO}`, '#6b7280');
    curY += 6;

    // Summary
    if (summaryLines.length > 0) {
      curY = drawTextBlock(ctx, summaryLines, txX, curY, 18, `400 12.5px ${FONT_BODY}`, '#3f3f46');
      curY += 6;
    }

    // Features (hairline list)
    for (const feat of featList) {
      ctx.save();
      ctx.font = `500 12px ${FONT_BODY}`;
      const flines = wrapTextLines(ctx, feat, txW, 1);
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(flines[0] || '', txX, curY + 12);
      ctx.strokeStyle = '#e5e7eb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(txX, curY + 24);
      ctx.lineTo(txX + txW, curY + 24);
      ctx.stroke();
      ctx.restore();
      curY += 25;
    }

    if (featList.length > 0) curY += 10;

    // Specs 3-col strip
    const cols = [
      { label: boreLabel, val: bore },
      { label: odLabel, val: od },
      { label: widthLabel, val: width },
    ];
    const colW = Math.floor((txW - 24) / 3);
    cols.forEach((col, cIdx) => {
      const cx = txX + cIdx * (colW + 12);
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `500 10px ${FONT_BODY}`;
      ctx.fillStyle = '#6b7280';
      ctx.fillText(col.label.toUpperCase(), cx, curY);
      ctx.font = `700 12.5px ${FONT_BODY}`;
      ctx.fillStyle = '#111111';
      const valLines = wrapTextLines(ctx, String(col.val), colW, 1);
      ctx.fillText(valLines[0] || '-', cx, curY + 14);
      ctx.restore();
    });
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Dedicated 1-Series-Per-A4-Page showcase sheet displaying enlarged series images cleanly.
 */
async function renderEnlargedSeriesSheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  pageNumber: number,
  totalPages: number
): Promise<string> {
  const { canvas, ctx } = createSheetCanvas();
  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `${pageNumber} / ${totalPages}`
  );

  // Build unique series items (Hero + Variants + Extra Images)
  interface EnlargedItem {
    code: string;
    label: string;
    image: string;
  }
  const seenImgs = new Set<string>();
  const items: EnlargedItem[] = [];

  const heroSrc = product.heroImage || product.images?.[0] || catalogue.coverImage || '';
  if (heroSrc) {
    seenImgs.add(heroSrc);
    items.push({
      code: product.primaryCode,
      label: `${product.name} — Hero`,
      image: heroSrc,
    });
  }

  if (product.variants && product.variants.length > 0) {
    for (const v of product.variants) {
      const vImg = v.images?.[0];
      if (vImg && !seenImgs.has(vImg)) {
        seenImgs.add(vImg);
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
      if (img && !seenImgs.has(img)) {
        seenImgs.add(img);
        items.push({
          code: `${product.primaryCode}-${idx + 1}`,
          label: `${product.name} (${idx + 1})`,
          image: img,
        });
      }
    });
  }

  // Series Header Block (y = 76..146)
  drawTextBlock(
    ctx,
    [`${(product.type || 'SERIES').toUpperCase()}  ·  SERIES GALLERY`],
    PAD_X,
    76,
    14,
    `600 10.5px ${FONT_MONO}`,
    '#6b7280'
  );

  ctx.font = `700 24px ${FONT_DISPLAY}`;
  const titleLines = wrapTextLines(ctx, product.name, CONTENT_W - 140, 1);
  drawTextBlock(ctx, titleLines, PAD_X, 94, 28, `700 24px ${FONT_DISPLAY}`, '#111111');

  const countBadgeText = `${items.length} ${items.length === 1 ? 'IMAGE' : 'IMAGES'}`;
  ctx.save();
  ctx.font = `700 10.5px ${FONT_MONO}`;
  const cbW = Math.ceil(ctx.measureText(countBadgeText).width + 20);
  ctx.restore();
  drawBadgePill(ctx, countBadgeText, A4_W - PAD_X - cbW, 96, {
    bg: '#f4f4f5',
    fg: '#111827',
    border: '#e4e4e7',
    height: 24,
  });

  // Grid dimensions tailored so all enlarged series images fit on this single A4 sheet
  const gridTop = 142;
  const gridBottom = 1044;
  const gridH = gridBottom - gridTop; // 902
  const displayItems = items.slice(0, 16);
  const count = displayItems.length;

  let cols = 2;
  let rows = 2;
  if (count <= 1) {
    cols = 1;
    rows = 1;
  } else if (count === 2) {
    cols = 2;
    rows = 1;
  } else if (count <= 4) {
    cols = 2;
    rows = 2;
  } else if (count <= 6) {
    cols = 2;
    rows = 3;
  } else if (count <= 9) {
    cols = 3;
    rows = 3;
  } else if (count <= 12) {
    cols = 3;
    rows = 4;
  } else {
    cols = 4;
    rows = 4;
  }

  const gapX = 16;
  const gapY = 16;
  const cellW = (CONTENT_W - gapX * (cols - 1)) / cols;
  const cellH = (gridH - gapY * (rows - 1)) / rows;
  const labelH = cols >= 3 ? 28 : 34;
  const mediaH = Math.max(80, cellH - labelH);

  const loadedImgs = await Promise.all(
    displayItems.map((it) => loader.load(getOptimizedImageUrl(it.image, 'print')))
  );

  for (let idx = 0; idx < displayItems.length; idx++) {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const cx = PAD_X + c * (cellW + gapX);
    const cy = gridTop + r * (cellH + gapY);
    const item = displayItems[idx];

    drawFittedImage(ctx, loadedImgs[idx], cx, cy, cellW, mediaH, 10, 'cover', '#f4f4f6');

    if (item.code) {
      drawBadgePill(ctx, item.code, cx + 10, cy + 10, {
        font: `700 ${cols >= 3 ? '9.5px' : '10.5px'} ${FONT_MONO}`,
        bg: '#111827',
        fg: '#ffffff',
        border: 'rgba(255,255,255,0.28)',
        height: cols >= 3 ? 20 : 22,
        padX: cols >= 3 ? 8 : 10,
      });
    }

    // Overflow "+K more" indicator if >16 variants on final cell
    if (idx === 15 && items.length > 16) {
      const remText = `+${items.length - 16} more`;
      drawBadgePill(ctx, remText, cx + cellW - 88, cy + mediaH - 30, {
        bg: 'rgba(17,24,39,0.9)',
        fg: '#ffffff',
        height: 22,
      });
    }

    ctx.save();
    ctx.font = `600 ${cols >= 3 ? '11.5px' : '13px'} ${FONT_DISPLAY}`;
    const captionLines = wrapTextLines(ctx, item.label, cellW - 4, 1);
    drawTextBlock(
      ctx,
      captionLines,
      cx + 2,
      cy + mediaH + 7,
      16,
      ctx.font,
      '#111111'
    );
    ctx.restore();
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

async function renderDetailOverviewSheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  firstItem: DetailGalleryItem,
  specRows: [string, string][],
  totalSheets: number
): Promise<string> {
  const { canvas, ctx } = createSheetCanvas();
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

  // Hero Container (.hero whitespace + centered 3:4 portrait .hero-frame with elevation shadow)
  const heroBoxTop = Math.max(curY + 14, 178);
  const heroBoxH = 442;
  const heroBoxX = PAD_X;

  ctx.save();
  drawRoundedRectPath(ctx, heroBoxX, heroBoxTop, CONTENT_W, heroBoxH, 12);
  ctx.fillStyle = '#f6f7f9';
  ctx.fill();
  ctx.restore();

  const frameW = 306;
  const frameH = 408; // exact 3:4 portrait aspect ratio
  const frameX = heroBoxX + (CONTENT_W - frameW) / 2;
  const frameY = heroBoxTop + (heroBoxH - frameH) / 2;

  // Elevation shadow behind the 3:4 hero frame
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

  // Two-column Overview & Specifications section below Hero
  const twoTop = heroBoxTop + heroBoxH + 22;
  const leftW = 368;
  const rightX = PAD_X + leftW + 32;
  const rightW = 302;

  // Left: Product Overview + Summary + Chips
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
  leftY += 6;

  ctx.font = `400 12.5px ${FONT_BODY}`;
  const descLines = wrapTextLines(ctx, product.summary || '', leftW, 6);
  leftY = drawTextBlock(ctx, descLines, PAD_X, leftY, 18.5, `400 12.5px ${FONT_BODY}`, '#27272a');
  leftY += 10;

  // Feature chips with automatic line wrapping + centered text
  let chipX = PAD_X;
  let chipY = leftY;
  const chipGap = 6;
  const chipH = 24;
  for (const feat of product.features || []) {
    if (chipY + chipH > A4_H - PAD_Y - 36) break;
    ctx.font = `500 11px ${FONT_BODY}`;
    const chipW = Math.ceil(ctx.measureText(feat).width + 20);
    if (chipX + chipW > PAD_X + leftW && chipX > PAD_X) {
      chipX = PAD_X;
      chipY += chipH + 6;
    }
    if (chipY + chipH > A4_H - PAD_Y - 36) break;
    drawBadgePill(ctx, feat, chipX, chipY, {
      font: `500 11px ${FONT_BODY}`,
      bg: '#f4f4f5',
      fg: '#111111',
      border: '#e5e7eb',
      height: chipH,
      padX: 10,
    });
    chipX += chipW + chipGap;
  }

  // Right: Technical Specifications Table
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

  const displaySpecs =
    specRows.length > 0 ? specRows.slice(0, 10) : ([['Category', product.type]] as [string, string][]);

  for (const [key, val] of displaySpecs) {
    if (rightY + 26 > A4_H - PAD_Y - 34) break;
    ctx.save();
    ctx.font = `400 12px ${FONT_BODY}`;
    ctx.fillStyle = '#6b7280';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(key, rightX, rightY + 13);

    ctx.font = `600 12px ${FONT_BODY}`;
    ctx.fillStyle = '#111111';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), rightX + rightW, rightY + 13);

    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rightX, rightY + 26);
    ctx.lineTo(rightX + rightW, rightY + 26);
    ctx.stroke();
    ctx.restore();
    rightY += 27;
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

async function renderDetailGallerySheet(
  loader: ReturnType<typeof createImageLoader>,
  catalogue: Catalogue,
  product: Product,
  group: DetailGalleryItem[],
  sheetNum: number,
  totalSheets: number
): Promise<string> {
  const { canvas, ctx } = createSheetCanvas();
  await drawHeaderAndFooter(
    ctx,
    loader,
    catalogue.title,
    `${product.primaryCode}${product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}`,
    `${sheetNum} / ${totalSheets}`
  );

  const gridTop = 80;
  const colW = 341;
  const gap = 20;
  const cellH = 468;
  const imgH = 382;

  const loadedImgs = await Promise.all(
    group.map((item) => loader.load(getOptimizedImageUrl(item.image, 'detail')))
  );

  for (let idx = 0; idx < group.length && idx < 4; idx++) {
    const item = group[idx];
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const cx = PAD_X + col * (colW + gap);
    const cy = gridTop + row * (cellH + gap);

    drawFittedImage(ctx, loadedImgs[idx], cx, cy, colW, imgH, 11, 'cover', '#f4f4f6');

    if (item.code) {
      drawBadgePill(ctx, item.code, cx + 10, cy + 10, {
        font: `700 11px ${FONT_MONO}`,
        bg: '#111827',
        fg: '#ffffff',
        border: 'rgba(255,255,255,0.28)',
        height: 22,
        padX: 10,
      });
    }

    // Card Title & Specs cleanly positioned below image (zero clipping or overlap)
    let infoY = cy + imgH + 9;
    ctx.font = `700 13px ${FONT_DISPLAY}`;
    const nameLines = wrapTextLines(ctx, item.name, colW, 2);
    infoY = drawTextBlock(ctx, nameLines, cx, infoY, 17, `700 13px ${FONT_DISPLAY}`, '#111111');
    infoY += 3;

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

    if (specsEntries.length > 0 && infoY + 22 <= cy + cellH) {
      let sx = cx;
      const specColW = Math.floor((colW - 14) / specsEntries.length);
      for (const [sk, sv] of specsEntries) {
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `500 8.5px ${FONT_BODY}`;
        ctx.fillStyle = '#6b7280';
        ctx.fillText(sk.toUpperCase(), sx, infoY);
        ctx.font = `600 10.5px ${FONT_BODY}`;
        ctx.fillStyle = '#111111';
        const vLines = wrapTextLines(ctx, String(sv), specColW, 1);
        ctx.fillText(vLines[0] || '', sx, infoY + 11);
        ctx.restore();
        sx += specColW + 14;
      }
    }
  }

  return canvas.toDataURL('image/jpeg', 0.9);
}

/**
 * Generates and saves Category Catalogue PDF containing:
 * 1) Overview A4 sheets (2 series per A4 sheet, no prices or CTA)
 * 2) Enlarged Series A4 sheets (1 dedicated A4 sheet per series showing enlarged series images)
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

  const overviewSheets: Product[][] = [];
  for (let i = 0; i < products.length; i += 2) {
    overviewSheets.push(products.slice(i, i + 2));
  }

  const totalPages = overviewSheets.length + products.length;
  const loader = createImageLoader();

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    let currentPage = 0;

    for (let i = 0; i < overviewSheets.length; i++) {
      currentPage += 1;
      onProgress?.(`Page ${currentPage}/${totalPages}`);
      const imgData = await renderCategoryOverviewSheet(
        loader,
        catalogue,
        overviewSheets[i],
        currentPage,
        totalPages
      );
      if (currentPage > 1) pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    for (let s = 0; s < products.length; s++) {
      currentPage += 1;
      onProgress?.(`Series ${s + 1}/${products.length}`);
      const imgData = await renderEnlargedSeriesSheet(
        loader,
        catalogue,
        products[s],
        currentPage,
        totalPages
      );
      pdf.addPage('a4', 'portrait');
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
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
 * Generates and saves Detail Series PDF (Sheet 1: 3:4 Portrait Hero + Specs, Sheet 2+: 2x2 quad gallery).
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

  const totalSheets = 1 + galleryGroups.length;
  const loader = createImageLoader();

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    onProgress?.(`Page 1/${totalSheets}`);
    const sheet1Data = await renderDetailOverviewSheet(
      loader,
      catalogue,
      product,
      firstItem,
      specRows,
      totalSheets
    );
    pdf.addImage(sheet1Data, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

    for (let n = 0; n < galleryGroups.length; n++) {
      const sheetNum = n + 2;
      onProgress?.(`Page ${sheetNum}/${totalSheets}`);
      const sheetNData = await renderDetailGallerySheet(
        loader,
        catalogue,
        product,
        galleryGroups[n],
        sheetNum,
        totalSheets
      );
      pdf.addPage('a4', 'portrait');
      pdf.addImage(sheetNData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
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
