import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import type { Font } from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';

const DEFAULT_RTDB_URL = 'https://decor-drapes-default-rtdb.asia-southeast1.firebasedatabase.app';
const IMAGE_W = 1200;
const IMAGE_H = 630;
const OUTER_PAD = 24;
const CARD_W = IMAGE_W - OUTER_PAD * 2; // 1152
const CARD_H = IMAGE_H - OUTER_PAD * 2; // 582
const CARD_PAD_X = 38;
const CARD_PAD_Y = 28;
const INNER_W = CARD_W - CARD_PAD_X * 2; // 1076
const HEADER_H = 44;
const STAGE_TOP_GAP = 18;
const STAGE_H = CARD_H - CARD_PAD_Y * 2 - HEADER_H - STAGE_TOP_GAP; // 464 (348x464 is exact 3:4)
const STAGE_COL_GAP = 36;
const HERO_3X4_W = 348; // 348 / 464 = 3 / 4 exact
const SWATCH_COL_GAP = 14;
const SWATCH_3X4_W = 78; // 78 / 104 = 3 / 4 exact
const SWATCH_3X4_H = 104; // 4*104 + 3*16 = 464 exact
const SWATCH_ROW_GAP = 16;
const RIGHT_W = HERO_3X4_W + SWATCH_COL_GAP + SWATCH_3X4_W; // 440
const LEFT_W = INNER_W - RIGHT_W - STAGE_COL_GAP; // 600

interface VariantItem {
  code?: string;
  name?: string;
  images?: string[];
}

interface ProductItem {
  id?: string;
  catalogueId?: string;
  isSeries?: boolean;
  seriesCodeRange?: string;
  primaryCode?: string;
  name?: string;
  type?: string;
  description?: string;
  summary?: string;
  heroImage?: string;
  images?: string[];
  variants?: VariantItem[];
  specs?: Record<string, string>;
  specifications?: Record<string, string>;
  sortOrder?: number;
}

interface CatalogueItem {
  id?: string;
  slug?: string;
  title?: string;
  brand?: string;
  subtitle?: string;
  coverImage?: string;
  order?: number;
  active?: boolean;
}

interface SatoriNode {
  type: string;
  props: Record<string, unknown>;
}

let bootPromise: Promise<{ fonts: Font[]; logoDataUri: string }> | null = null;

function resolveAssetPath(...relativeCandidates: string[]): string {
  const cwd = process.cwd();
  let here = cwd;
  try {
    here = dirname(fileURLToPath(import.meta.url));
  } catch {
    // Fallback to process.cwd()
  }

  const attempts: string[] = [];
  for (const rel of relativeCandidates) {
    attempts.push(join(cwd, rel));
    attempts.push(join(here, rel));
    attempts.push(join(here, '..', '..', rel));
    attempts.push(join('/var/task', rel));
  }

  for (const candidate of attempts) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(`Unable to locate bundled asset: ${relativeCandidates[0]}`);
}

async function ensureBoot(): Promise<{ fonts: Font[]; logoDataUri: string }> {
  if (bootPromise) return bootPromise;

  bootPromise = (async () => {
    const wasmPath = resolveAssetPath('node_modules/@resvg/resvg-wasm/index_bg.wasm');
    const wasmBytes = readFileSync(wasmPath);
    await initWasm(wasmBytes);

    const pjs600 = readFileSync(
      resolveAssetPath(
        'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-600-normal.woff'
      )
    );
    const pjs700 = readFileSync(
      resolveAssetPath(
        'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff'
      )
    );
    const pjs800 = readFileSync(
      resolveAssetPath(
        'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-800-normal.woff'
      )
    );
    const inter400 = readFileSync(
      resolveAssetPath('node_modules/@fontsource/inter/files/inter-latin-400-normal.woff')
    );
    const inter600 = readFileSync(
      resolveAssetPath('node_modules/@fontsource/inter/files/inter-latin-600-normal.woff')
    );

    const logoPath = resolveAssetPath('public/assets/image/logo-minified.png');
    const logoDataUri = `data:image/png;base64,${readFileSync(logoPath).toString('base64')}`;

    const fonts: Font[] = [
      { name: 'Plus Jakarta Sans', data: pjs600, weight: 600, style: 'normal' },
      { name: 'Plus Jakarta Sans', data: pjs700, weight: 700, style: 'normal' },
      { name: 'Plus Jakarta Sans', data: pjs800, weight: 800, style: 'normal' },
      { name: 'Inter', data: inter400, weight: 400, style: 'normal' },
      { name: 'Inter', data: inter600, weight: 600, style: 'normal' },
    ];

    return { fonts, logoDataUri };
  })().catch((err) => {
    bootPromise = null;
    throw err;
  });

  return bootPromise;
}

function getRtdbBaseUrl(): string {
  const raw =
    process.env.VITE_FIREBASE_DATABASE_URL ||
    process.env.VITE_CATALOGUE_RTDB_URL ||
    DEFAULT_RTDB_URL;
  return raw.replace(/\/$/, '');
}

async function fetchRtdbJson<T>(path: string, timeoutMs = 3000): Promise<T | null> {
  const base = getRtdbBaseUrl();
  try {
    const res = await fetch(`${base}/${path}.json`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as T | { error?: string } | null;
    if (!data || (typeof data === 'object' && 'error' in data && data.error)) {
      return null;
    }
    return data as T;
  } catch {
    return null;
  }
}

async function loadCatalogueDataset(): Promise<{
  catalogues: CatalogueItem[];
  products: ProductItem[];
}> {
  const [catsPrimary, prodsPrimary] = await Promise.all([
    fetchRtdbJson<Record<string, CatalogueItem>>('legend-catalogue/catalogues'),
    fetchRtdbJson<Record<string, ProductItem>>('legend-catalogue/products'),
  ]);

  let catsMap = catsPrimary;
  let prodsMap = prodsPrimary;

  if (!catsMap || !prodsMap) {
    const [catsFallback, prodsFallback] = await Promise.all([
      catsMap ? Promise.resolve(null) : fetchRtdbJson<Record<string, CatalogueItem>>('virtual-catalogue/catalogues'),
      prodsMap ? Promise.resolve(null) : fetchRtdbJson<Record<string, ProductItem>>('virtual-catalogue/products'),
    ]);
    catsMap = catsMap || catsFallback;
    prodsMap = prodsMap || prodsFallback;
  }

  const catalogues = catsMap
    ? Object.values(catsMap)
        .filter((c) => c && c.active !== false)
        .sort((a, b) => (a.order || 999) - (b.order || 999))
    : [];
  const products = prodsMap
    ? Object.values(prodsMap)
        .filter(Boolean)
        .sort((a, b) => (a.sortOrder || 999) - (b.sortOrder || 999))
    : [];

  return { catalogues, products };
}

function isPlaceholderSvg(src: string | undefined): boolean {
  return Boolean(src && src.trim().startsWith('data:image/svg+xml'));
}

function pickProductPhotos(product: ProductItem): string[] {
  const candidates: string[] = [];
  if (product.heroImage) candidates.push(product.heroImage);
  if (Array.isArray(product.images)) candidates.push(...product.images);
  if (Array.isArray(product.variants)) {
    for (const v of product.variants) {
      if (Array.isArray(v.images)) candidates.push(...v.images);
    }
  }
  const clean = Array.from(new Set(candidates.map((u) => (u || '').trim()).filter(Boolean)));
  const photos = clean.filter((u) => !isPlaceholderSvg(u));
  return photos.length > 0 ? photos : clean;
}

function toSatoriFriendlyImageUrl(raw: string, origin: string, size = 640): string | null {
  const src = (raw || '').trim();
  if (!src) return null;

  if (src.startsWith('data:image/')) {
    if (src.startsWith('data:image/svg+xml;utf8,')) {
      const svgBody = decodeURIComponent(src.slice('data:image/svg+xml;utf8,'.length));
      return `data:image/svg+xml;base64,${Buffer.from(svgBody, 'utf-8').toString('base64')}`;
    }
    if (
      src.startsWith('data:image/png;base64,') ||
      src.startsWith('data:image/jpeg;base64,') ||
      src.startsWith('data:image/svg+xml;base64,')
    ) {
      return src;
    }
    return null;
  }

  const abs = src.startsWith('/') ? `${origin.replace(/\/$/, '')}${src}` : src;
  const cloudMatch = abs.match(/^https?:\/\/res\.cloudinary\.com\/([^/]+)\/image\/upload\/(.+)$/i);
  if (cloudMatch) {
    const cloud = cloudMatch[1];
    const segs = cloudMatch[2].split('/');
    while (
      segs.length > 1 &&
      !/^v\d+$/i.test(segs[0]) &&
      (segs[0].includes(',') || /^(c|w|h|q|f|dpr|g|ar)_/i.test(segs[0]))
    ) {
      segs.shift();
    }
    return `https://res.cloudinary.com/${cloud}/image/upload/f_jpg,q_84,w_${size},c_limit/${segs.join('/')}`;
  }

  if (/^https?:\/\//i.test(abs)) {
    return abs;
  }

  return null;
}

async function resolveImageDataUri(raw: string | undefined, origin: string, size = 640): Promise<string | null> {
  if (!raw) return null;
  const targetUrl = toSatoriFriendlyImageUrl(raw, origin, size);
  if (!targetUrl) return null;
  if (targetUrl.startsWith('data:')) return targetUrl;

  try {
    const res = await fetch(targetUrl, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;

    const rawMime = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const allowedMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/svg+xml'];
    if (!allowedMime.includes(rawMime)) {
      return null;
    }

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > 2_500_000) {
      return null;
    }

    const mime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function truncateText(value: string | undefined, maxLen: number): string {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function extractCleanSpecChips(product: ProductItem, maxChips = 3): string[] {
  const source = { ...(product.specs || {}), ...(product.specifications || {}) };
  const chips: string[] = [];
  for (const [k, v] of Object.entries(source)) {
    const kl = k.toLowerCase();
    if (
      !v ||
      kl.includes('price') ||
      kl.includes('gst') ||
      kl.includes('serial') ||
      kl.includes('series code') ||
      kl.includes('variant')
    ) {
      continue;
    }
    const text = truncateText(String(v), 36);
    if (text && !chips.includes(text)) {
      chips.push(text);
    }
    if (chips.length >= maxChips) break;
  }
  return chips;
}

function node(
  type: string,
  style: Record<string, string | number>,
  children?: SatoriNode | SatoriNode[] | string,
  extra?: Record<string, unknown>
): SatoriNode {
  return {
    type,
    props: {
      style,
      ...(extra || {}),
      ...(children !== undefined ? { children } : {}),
    },
  };
}

function arrowRightIcon(color = '#058DD0'): SatoriNode {
  return {
    type: 'svg',
    props: {
      width: 15,
      height: 15,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: color,
      strokeWidth: 2.5,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
      children: [
        { type: 'path', props: { d: 'M5 12h14' } },
        { type: 'path', props: { d: 'M13 6l6 6-6 6' } },
      ],
    },
  };
}

interface CardBuildInput {
  logoDataUri: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  topBadge: string;
  chips: string[];
  heroDataUri: string | null;
  heroCaption: string | null;
  swatchDataUris: string[];
  extraCount: number;
  mosaicTiles: Array<{ image: string; label: string }>;
  footerLeft: string;
  footerRight: string;
}

function buildOgTree(input: CardBuildInput): SatoriNode {
  const titleLen = input.title.length;
  const titleFontSize = titleLen > 28 ? 38 : titleLen > 18 ? 44 : 52;

  const rightShowcase = (): SatoriNode => {
    // 1. Index / Multi-tile Mosaic (strict 3:4 tiles: 168x224 in 2x2 centered inside studio showcase)
    if (!input.heroDataUri && input.mosaicTiles.length > 0) {
      const tiles = input.mosaicTiles.slice(0, 4);
      const topRow = tiles.slice(0, 2);
      const bottomRow = tiles.slice(2, 4);
      const tileH = 224; // 2*224 + 16 = 464
      const tileW = 168; // 168 / 224 = 3 / 4 exact
      const gridGap = 16;

      const renderTile = (tile: { image: string; label: string }) =>
        node(
          'div',
          {
            width: tileW,
            height: tileH,
            display: 'flex',
            position: 'relative',
            borderRadius: 14,
            overflow: 'hidden',
            border: '1px solid #E4E4DE',
            backgroundColor: '#FFFFFF',
            boxSizing: 'border-box',
          },
          [
            node(
              'img',
              { width: '100%', height: '100%', objectFit: 'cover' },
              undefined,
              { src: tile.image }
            ),
            ...(tile.label
              ? [
                  node(
                    'div',
                    {
                      position: 'absolute',
                      left: 8,
                      bottom: 8,
                      display: 'flex',
                      backgroundColor: 'rgba(17, 17, 17, 0.84)',
                      color: '#FFFFFF',
                      fontSize: 10.5,
                      fontWeight: 600,
                      padding: '4px 9px',
                      borderRadius: 7,
                    },
                    truncateText(tile.label, 24)
                  ),
                ]
              : []),
          ]
        );

      return node(
        'div',
        {
          width: RIGHT_W,
          height: STAGE_H,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          flexShrink: 0,
        },
        [
          node(
            'div',
            {
              display: 'flex',
              flexDirection: 'column',
              gap: gridGap,
            },
            [
              node('div', { display: 'flex', flexDirection: 'row', gap: gridGap }, topRow.map(renderTile)),
              ...(bottomRow.length > 0
                ? [node('div', { display: 'flex', flexDirection: 'row', gap: gridGap }, bottomRow.map(renderTile))]
                : []),
            ]
          ),
        ]
      );
    }

    // 2. Strict 3:4 Hero showcase (348x464) + vertical 3:4 Swatch rail (78x104 each)
    if (input.heroDataUri) {
      const hasStrip = input.swatchDataUris.length > 0;
      const maxPhotoSwatches = input.extraCount > 0 ? 3 : 4;
      const stripItems = input.swatchDataUris.slice(0, maxPhotoSwatches);
      const hiddenCount = Math.max(0, input.extraCount + Math.max(0, input.swatchDataUris.length - stripItems.length));

      const heroCard = node(
        'div',
        {
          width: HERO_3X4_W,
          height: STAGE_H,
          display: 'flex',
          position: 'relative',
          borderRadius: 18,
          overflow: 'hidden',
          border: '1px solid #E4E4DE',
          backgroundColor: '#FFFFFF',
          boxShadow: '0 16px 36px -12px rgba(15, 23, 42, 0.22)',
          boxSizing: 'border-box',
          flexShrink: 0,
        },
        [
          node(
            'img',
            { width: '100%', height: '100%', objectFit: 'cover' },
            undefined,
            { src: input.heroDataUri }
          ),
          ...(input.heroCaption
            ? [
                node(
                  'div',
                  {
                    position: 'absolute',
                    left: 14,
                    bottom: 14,
                    display: 'flex',
                    backgroundColor: 'rgba(17, 17, 17, 0.86)',
                    color: '#FFFFFF',
                    fontSize: 12,
                    fontWeight: 600,
                    letterSpacing: '0.06em',
                    padding: '6px 12px',
                    borderRadius: 8,
                  },
                  input.heroCaption
                ),
              ]
            : []),
        ]
      );

      if (!hasStrip) {
        // Match website Detail Sheet `.hero` studio container wrapping the exact 3:4 `.hero-frame`
        return node(
          'div',
          {
            width: RIGHT_W,
            height: STAGE_H,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 18,
            backgroundColor: '#F4F4F1',
            padding: 16,
            boxSizing: 'border-box',
            flexShrink: 0,
          },
          [
            node(
              'div',
              {
                width: 324,
                height: 432, // 324 / 432 = 3 / 4 exact
                display: 'flex',
                position: 'relative',
                borderRadius: 14,
                overflow: 'hidden',
                border: '1px solid #E4E4DE',
                backgroundColor: '#FFFFFF',
                boxShadow: '0 16px 36px -10px rgba(15, 23, 42, 0.22)',
                boxSizing: 'border-box',
              },
              [
                node(
                  'img',
                  { width: '100%', height: '100%', objectFit: 'cover' },
                  undefined,
                  { src: input.heroDataUri }
                ),
                ...(input.heroCaption
                  ? [
                      node(
                        'div',
                        {
                          position: 'absolute',
                          left: 12,
                          bottom: 12,
                          display: 'flex',
                          backgroundColor: 'rgba(17, 17, 17, 0.86)',
                          color: '#FFFFFF',
                          fontSize: 12,
                          fontWeight: 600,
                          letterSpacing: '0.06em',
                          padding: '6px 11px',
                          borderRadius: 8,
                        },
                        input.heroCaption
                      ),
                    ]
                  : []),
              ]
            ),
          ]
        );
      }

      return node(
        'div',
        {
          width: RIGHT_W,
          height: STAGE_H,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'flex-end',
          gap: SWATCH_COL_GAP,
          flexShrink: 0,
        },
        [
          heroCard,
          node(
            'div',
            {
              width: SWATCH_3X4_W,
              height: STAGE_H,
              display: 'flex',
              flexDirection: 'column',
              gap: SWATCH_ROW_GAP,
              flexShrink: 0,
            },
            [
              ...stripItems.map((imgUri) =>
                node(
                  'div',
                  {
                    width: SWATCH_3X4_W,
                    height: SWATCH_3X4_H,
                    display: 'flex',
                    borderRadius: 11,
                    overflow: 'hidden',
                    border: '1px solid #E4E4DE',
                    backgroundColor: '#FFFFFF',
                    boxSizing: 'border-box',
                  },
                  [
                    node(
                      'img',
                      { width: '100%', height: '100%', objectFit: 'cover' },
                      undefined,
                      { src: imgUri }
                    ),
                  ]
                )
              ),
              ...(hiddenCount > 0
                ? [
                    node(
                      'div',
                      {
                        width: SWATCH_3X4_W,
                        height: SWATCH_3X4_H,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 11,
                        backgroundColor: '#111111',
                        color: '#FFFFFF',
                        fontFamily: 'Plus Jakarta Sans',
                        fontSize: 18,
                        fontWeight: 700,
                      },
                      `+${hiddenCount}`
                    ),
                  ]
                : []),
            ]
          ),
        ]
      );
    }

    // 3. Architectural Fallback Card when no photography is available
    return node(
      'div',
      {
        width: RIGHT_W,
        height: STAGE_H,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 32,
        borderRadius: 18,
        border: '1px solid #E4E4DE',
        backgroundColor: '#F4F3EF',
        boxSizing: 'border-box',
        flexShrink: 0,
      },
      [
        node(
          'div',
          {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          },
          [
            node(
              'span',
              {
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.16em',
                color: '#71717A',
              },
              'A4 SPECIFICATION SHEET'
            ),
            node('div', {
              width: 10,
              height: 10,
              borderRadius: 999,
              backgroundColor: '#058DD0',
            }),
          ]
        ),
        node(
          'div',
          {
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
          },
          [
            node(
              'img',
              { width: 88, height: 88, objectFit: 'contain' },
              undefined,
              { src: input.logoDataUri }
            ),
            node(
              'span',
              {
                fontFamily: 'Plus Jakarta Sans',
                fontSize: 16,
                fontWeight: 700,
                color: '#18181B',
                letterSpacing: '0.08em',
              },
              'DECOR DRAPES INSTYLE'
            ),
          ]
        ),
        node(
          'div',
          { display: 'flex', gap: 8 },
          [
            node('div', { flex: 1, height: 6, borderRadius: 99, backgroundColor: '#058DD0' }),
            node('div', { flex: 1, height: 6, borderRadius: 99, backgroundColor: '#18181B' }),
            node('div', { flex: 1, height: 6, borderRadius: 99, backgroundColor: '#C78D2E' }),
          ]
        ),
      ]
    );
  };

  return node(
    'div',
    {
      width: IMAGE_W,
      height: IMAGE_H,
      display: 'flex',
      padding: OUTER_PAD,
      backgroundColor: '#F3F2EE',
      fontFamily: 'Inter',
      boxSizing: 'border-box',
    },
    [
      node(
        'div',
        {
          width: CARD_W,
          height: CARD_H,
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          borderRadius: 24,
          border: '1px solid #E4E4DE',
          paddingTop: CARD_PAD_Y,
          paddingBottom: CARD_PAD_Y,
          paddingLeft: CARD_PAD_X,
          paddingRight: CARD_PAD_X,
          boxSizing: 'border-box',
        },
        [
          // Top Header Strip
          node(
            'div',
            {
              width: INNER_W,
              height: HEADER_H,
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            },
            [
              node(
                'div',
                {
                  display: 'flex',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                },
                [
                  node(
                    'img',
                    { width: 36, height: 36, objectFit: 'contain' },
                    undefined,
                    { src: input.logoDataUri }
                  ),
                  node('div', {
                    width: 1,
                    height: 26,
                    backgroundColor: '#E4E4DE',
                  }),
                  node(
                    'div',
                    { display: 'flex', flexDirection: 'column' },
                    [
                      node(
                        'span',
                        {
                          fontFamily: 'Plus Jakarta Sans',
                          fontSize: 13,
                          fontWeight: 800,
                          letterSpacing: '0.16em',
                          color: '#111111',
                        },
                        'DECOR DRAPES INSTYLE'
                      ),
                      node(
                        'span',
                        {
                          fontSize: 11,
                          fontWeight: 500,
                          letterSpacing: '0.08em',
                          color: '#71717A',
                          marginTop: 2,
                        },
                        'BENGALURU · BESPOKE WINDOW SOLUTIONS'
                      ),
                    ]
                  ),
                ]
              ),
              node(
                'div',
                {
                  display: 'flex',
                  alignItems: 'center',
                  backgroundColor: '#111111',
                  color: '#FFFFFF',
                  padding: '8px 16px',
                  borderRadius: 999,
                  fontFamily: 'Plus Jakarta Sans',
                  fontSize: 12,
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                },
                input.topBadge
              ),
            ]
          ),

          // Main Content Row
          node(
            'div',
            {
              width: INNER_W,
              height: STAGE_H,
              display: 'flex',
              flexDirection: 'row',
              gap: STAGE_COL_GAP,
              marginTop: STAGE_TOP_GAP,
            },
            [
              // Left Info Column
              node(
                'div',
                {
                  width: LEFT_W,
                  height: STAGE_H,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                },
                [
                  node(
                    'div',
                    { display: 'flex', flexDirection: 'column' },
                    [
                      node(
                        'span',
                        {
                          fontSize: 13,
                          fontWeight: 700,
                          letterSpacing: '0.15em',
                          color: '#B47B2B',
                        },
                        input.eyebrow
                      ),
                      node(
                        'div',
                        {
                          fontFamily: 'Plus Jakarta Sans',
                          fontSize: titleFontSize,
                          fontWeight: 800,
                          color: '#0F172A',
                          lineHeight: 1.08,
                          letterSpacing: '-0.03em',
                          marginTop: 10,
                        },
                        input.title
                      ),
                      ...(input.subtitle
                        ? [
                            node(
                              'div',
                              {
                                fontSize: 19,
                                fontWeight: 400,
                                color: '#52525B',
                                lineHeight: 1.45,
                                marginTop: 14,
                              },
                              input.subtitle
                            ),
                          ]
                        : []),
                    ]
                  ),

                  node(
                    'div',
                    { display: 'flex', flexDirection: 'column', gap: 16 },
                    [
                      ...(input.chips.length > 0
                        ? [
                            node(
                              'div',
                              {
                                display: 'flex',
                                flexDirection: 'row',
                                flexWrap: 'wrap',
                                gap: 8,
                              },
                              input.chips.map((chip) =>
                                node(
                                  'div',
                                  {
                                    display: 'flex',
                                    backgroundColor: '#F4F3EF',
                                    border: '1px solid #E4E4DE',
                                    borderRadius: 10,
                                    padding: '8px 13px',
                                    fontSize: 13,
                                    fontWeight: 600,
                                    color: '#27272A',
                                  },
                                  chip
                                )
                              )
                            ),
                          ]
                        : []),

                      node(
                        'div',
                        {
                          display: 'flex',
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderTop: '1px solid #ECECE7',
                          paddingTop: 14,
                        },
                        [
                          node(
                            'span',
                            {
                              fontSize: 14,
                              fontWeight: 500,
                              color: '#71717A',
                            },
                            truncateText(input.footerLeft, 54)
                          ),
                          node(
                            'div',
                            {
                              display: 'flex',
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 6,
                            },
                            [
                              node(
                                'span',
                                {
                                  fontFamily: 'Plus Jakarta Sans',
                                  fontSize: 14,
                                  fontWeight: 700,
                                  color: '#058DD0',
                                },
                                input.footerRight
                              ),
                              arrowRightIcon('#058DD0'),
                            ]
                          ),
                        ]
                      ),
                    ]
                  ),
                ]
              ),

              // Right Showcase Column
              rightShowcase(),
            ]
          ),
        ]
      ),
    ]
  );
}

export async function generateCatalogueOgPng(options: {
  slug?: string;
  code?: string;
  origin?: string;
}): Promise<Uint8Array> {
  const origin = (options.origin || 'https://www.decordrapesinstyle.com').replace(/\/$/, '');
  const slug = (options.slug || '').trim();
  const code = (options.code || '').trim();

  const [{ fonts, logoDataUri }, dataset] = await Promise.all([
    ensureBoot(),
    loadCatalogueDataset(),
  ]);

  const { catalogues, products } = dataset;

  const matchedCatalogue = slug
    ? catalogues.find((c) => (c.slug || '').toLowerCase() === slug.toLowerCase()) ||
      catalogues.find((c) => (c.id || '').toLowerCase() === slug.toLowerCase())
    : undefined;

  const categoryProducts = matchedCatalogue
    ? products.filter((p) => p.catalogueId === matchedCatalogue.id)
    : [];

  let matchedProduct: ProductItem | undefined;
  let matchedVariant: VariantItem | undefined;

  if (code) {
    const lc = code.toLowerCase();
    const searchPool = categoryProducts.length > 0 ? categoryProducts : products;
    matchedProduct = searchPool.find((p) => {
      if ((p.primaryCode || '').toLowerCase() === lc) return true;
      if ((p.id || '').toLowerCase() === lc) return true;
      const vHit = p.variants?.find((v) => (v.code || '').toLowerCase() === lc);
      if (vHit) {
        matchedVariant = vHit;
        return true;
      }
      return false;
    });
  }

  let cardInput: CardBuildInput;

  if (matchedProduct && (matchedCatalogue || matchedProduct.catalogueId)) {
    const parentCat =
      matchedCatalogue ||
      catalogues.find((c) => c.id === matchedProduct?.catalogueId);
    const variantImages = (matchedProduct.variants || [])
      .map((v) => v.images?.[0])
      .filter((u): u is string => Boolean(u) && !isPlaceholderSvg(u));
    const productPhotos = pickProductPhotos(matchedProduct);

    const rawHero =
      matchedVariant?.images?.[0] ||
      productPhotos[0] ||
      (!isPlaceholderSvg(parentCat?.coverImage) ? parentCat?.coverImage : undefined) ||
      parentCat?.coverImage;

    const allSwatches = Array.from(
      new Set([...variantImages, ...productPhotos].filter((u) => u && u !== rawHero))
    );

    const [heroDataUri, ...resolvedSwatches] = await Promise.all([
      resolveImageDataUri(rawHero, origin, 640),
      ...allSwatches.slice(0, 4).map((u) => resolveImageDataUri(u, origin, 180)),
    ]);

    const swatchDataUris = resolvedSwatches.filter((u): u is string => Boolean(u));
    const totalCount = matchedProduct.variants?.length || allSwatches.length;
    const extraCount = Math.max(0, totalCount - swatchDataUris.length);

    const codeDisplay =
      matchedVariant?.code ||
      matchedProduct.seriesCodeRange ||
      matchedProduct.primaryCode ||
      'SERIES SHEET';

    const title = truncateText(
      matchedVariant?.name && matchedProduct.name && !matchedProduct.isSeries
        ? `${matchedProduct.name} · ${matchedVariant.name}`
        : matchedProduct.name || matchedProduct.primaryCode || 'Product Series',
      50
    );

    const subtitle = truncateText(
      matchedProduct.summary ||
        matchedProduct.description ||
        `${matchedProduct.type || 'Architectural collection'}${parentCat?.title ? ` in ${parentCat.title}` : ''}`,
      115
    );

    const chips = extractCleanSpecChips(matchedProduct, 3);
    if (chips.length === 0 && matchedProduct.type) {
      chips.push(truncateText(matchedProduct.type, 34));
    }

    const catSlug = matchedCatalogue?.slug || parentCat?.slug || slug;
    const prodCode = matchedVariant?.code || matchedProduct.primaryCode || code;

    cardInput = {
      logoDataUri,
      eyebrow: truncateText((parentCat?.title || matchedProduct.type || 'SERIES SHEET').toUpperCase(), 38),
      title,
      subtitle,
      topBadge: truncateText(codeDisplay.toUpperCase(), 26),
      chips,
      heroDataUri,
      heroCaption: truncateText(
        matchedVariant?.code || matchedProduct.primaryCode || '',
        22
      ) || null,
      swatchDataUris,
      extraCount,
      mosaicTiles: [],
      footerLeft: `decordrapesinstyle.com/catalogue/${catSlug}/${prodCode}`,
      footerRight: 'Inspect Swatches & PDF',
    };
  } else if (matchedCatalogue) {
    const productPhotos = categoryProducts.flatMap((p) => pickProductPhotos(p));
    const cover = matchedCatalogue.coverImage;
    const primaryRaw =
      (cover && !isPlaceholderSvg(cover) ? cover : undefined) ||
      productPhotos[0] ||
      cover;

    const uniqueThumbs = Array.from(
      new Set(productPhotos.filter((u) => u && u !== primaryRaw))
    ).slice(0, 4);

    const [heroDataUri, ...resolvedThumbs] = await Promise.all([
      resolveImageDataUri(primaryRaw, origin, 640),
      ...uniqueThumbs.map((u) => resolveImageDataUri(u, origin, 180)),
    ]);

    const swatchDataUris = resolvedThumbs.filter((u): u is string => Boolean(u));
    const totalVariants = categoryProducts.reduce(
      (sum, p) => sum + (p.variants?.length || p.images?.length || 1),
      0
    );
    const extraCount = Math.max(0, categoryProducts.length - swatchDataUris.length);

    const chips = [
      `${categoryProducts.length} Series`,
      ...(totalVariants > categoryProducts.length ? [`${totalVariants} Swatches`] : []),
      'A4 Lookbook',
    ];

    cardInput = {
      logoDataUri,
      eyebrow: 'COLLECTION LOOKBOOK',
      title: truncateText(matchedCatalogue.title || 'Catalogue', 48),
      subtitle: truncateText(
        matchedCatalogue.subtitle || 'Curated blinds, fabrics & architectural specifications.',
        115
      ),
      topBadge: `${categoryProducts.length} SERIES`,
      chips,
      heroDataUri,
      heroCaption: truncateText((matchedCatalogue.brand || 'DECOR DRAPES').toUpperCase(), 26),
      swatchDataUris,
      extraCount,
      mosaicTiles: [],
      footerLeft: `decordrapesinstyle.com/catalogue/${matchedCatalogue.slug || ''}`,
      footerRight: 'Browse Series & A4 PDF',
    };
  } else {
    // Catalogue Index Showcase — prefer real product photography over SVG placeholders
    const candidates = catalogues.slice(0, 4).map((cat) => {
      const catProds = products.filter((p) => p.catalogueId === cat.id);
      const firstRealProdImg = catProds.flatMap((p) => pickProductPhotos(p))[0];
      const cover = cat.coverImage;
      const bestImg =
        (cover && !isPlaceholderSvg(cover) ? cover : undefined) ||
        firstRealProdImg ||
        cover;
      return {
        label: cat.title || 'Collection',
        rawImg: bestImg,
      };
    });

    const resolvedMosaic = await Promise.all(
      candidates.map(async (item) => ({
        label: item.label,
        image: await resolveImageDataUri(item.rawImg, origin, 420),
      }))
    );

    const mosaicTiles = resolvedMosaic.filter(
      (t): t is { label: string; image: string } => Boolean(t.image)
    );

    cardInput = {
      logoDataUri,
      eyebrow: 'ARCHITECTURAL CATALOGUE',
      title: 'Custom Blinds, Drapes & Fabrics',
      subtitle: 'Explore curated collections, shade swatches & printable A4 specification sheets.',
      topBadge: `${catalogues.length || 5} COLLECTIONS`,
      chips: [
        `${catalogues.length || 5} Categories`,
        `${products.length || 20}+ Series`,
        'Download A4 PDF',
      ],
      heroDataUri: null,
      heroCaption: null,
      swatchDataUris: [],
      extraCount: 0,
      mosaicTiles,
      footerLeft: 'decordrapesinstyle.com/catalogue',
      footerRight: 'Explore Collections',
    };
  }

  const svg = await satori(buildOgTree(cardInput) as unknown as Parameters<typeof satori>[0], {
    width: IMAGE_W,
    height: IMAGE_H,
    fonts,
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: IMAGE_W },
    font: { loadSystemFonts: false },
  });

  try {
    const rendered = resvg.render();
    try {
      return rendered.asPng();
    } finally {
      rendered.free();
    }
  } finally {
    resvg.free();
  }
}

export default async function handler(request: Request): Promise<Response> {
  try {
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug') || undefined;
    const code = url.searchParams.get('code') || undefined;

    const pngBytes = await generateCatalogueOgPng({
      slug,
      code,
      origin: url.origin,
    });

    return new Response(Buffer.from(pngBytes), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=1800, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (error) {
    console.error('Dynamic catalogue OG generation failed:', error);
    return Response.redirect('https://www.decordrapesinstyle.com/assets/image/og-image.png', 302);
  }
}
