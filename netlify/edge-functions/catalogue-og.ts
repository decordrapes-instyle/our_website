const DEFAULT_RTDB_URL = 'https://decor-drapes-default-rtdb.asia-southeast1.firebasedatabase.app';

interface VariantItem {
  code?: string;
  name?: string;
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
  sortOrder?: number;
  variants?: VariantItem[];
}

interface CatalogueItem {
  id?: string;
  slug?: string;
  title?: string;
  brand?: string;
  subtitle?: string;
  order?: number;
  active?: boolean;
}

const STATIC_ROUTE_META: Record<string, { title: string; description: string; image: string }> = {
  '/products': {
    title: 'Offerings | Curtains, Blinds, Mesh & Automation | Decor Drapes Instyle',
    description:
      'Custom curtains, zebra & roller blinds, PVC & wooden Venetians, monsoon blinds, zip screens, mosquito mesh, and motorised tracks in Bengaluru.',
    image: '/assets/og/products.png',
  },
  '/about': {
    title: 'About Decor Drapes Instyle & Bangalore Curtains | Mission Road, Bengaluru',
    description:
      'Learn about Decor Drapes Instyle in Bengaluru: crafting custom curtains, monsoon blinds, zebra shades, mosquito mesh, and motorised window automation.',
    image: '/assets/og/about.png',
  },
  '/contact': {
    title: 'Contact & Showroom Map | Mission Road, Bangalore | Decor Drapes Instyle',
    description:
      'Visit our Mission Road showroom in Bengaluru or book a free home measurement visit for curtains, monsoon blinds, zip screens, and window blinds.',
    image: '/assets/og/contact.png',
  },
  '/our-work': {
    title: 'Completed Curtain & Blind Installations in Bangalore | Decor Drapes Instyle',
    description:
      'Browse real residential and commercial installations across Bengaluru: balcony monsoon blinds, zebra blinds, sheer curtains, and motorised tracks.',
    image: '/assets/og/our-work.png',
  },
  '/warranty': {
    title: 'Warranty Verification | Decor Drapes Instyle',
    description:
      'Verify official product and motor warranty coverage for your Decor Drapes Instyle blinds, curtains, and hardware installations.',
    image: '/assets/og/warranty.png',
  },
  '/terms': {
    title: 'Terms & Conditions | Decor Drapes Instyle',
    description: 'Terms and conditions for custom orders, measurement visits, and warranty coverage at Decor Drapes Instyle.',
    image: '/assets/og/terms.png',
  },
  '/privacy': {
    title: 'Privacy Policy | Decor Drapes Instyle',
    description: 'Privacy policy explaining how Decor Drapes Instyle handles customer inquiries and portal data.',
    image: '/assets/og/privacy.png',
  },
};

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseCataloguePath(pathname: string, searchParams: URLSearchParams): {
  slug?: string;
  code?: string;
} {
  const cleanPath = pathname.replace(/\/+$/, '');
  const querySlug = searchParams.get('slug') || undefined;
  const queryCode = searchParams.get('code') || undefined;

  const legacyDetail = cleanPath.match(/^\/catalogue\/c\/([^/]+)\/p\/(.+)$/i);
  if (legacyDetail) {
    return {
      slug: decodeURIComponent(legacyDetail[1]),
      code: decodeURIComponent(legacyDetail[2]),
    };
  }

  const legacyCat = cleanPath.match(/^\/catalogue\/c\/([^/]+)$/i);
  if (legacyCat) {
    return {
      slug: decodeURIComponent(legacyCat[1]),
      code: queryCode,
    };
  }

  const modernDetail = cleanPath.match(/^\/catalogue\/([^/]+)\/(.+)$/i);
  if (modernDetail) {
    return {
      slug: decodeURIComponent(modernDetail[1]),
      code: decodeURIComponent(modernDetail[2]),
    };
  }

  const modernCat = cleanPath.match(/^\/catalogue\/([^/]+)$/i);
  if (modernCat) {
    return {
      slug: decodeURIComponent(modernCat[1]),
      code: queryCode,
    };
  }

  return { slug: querySlug, code: queryCode };
}

function getRtdbBaseUrl(): string {
  try {
    const denoEnv = (globalThis as { Deno?: { env?: { get: (k: string) => string | undefined } } }).Deno?.env;
    const raw =
      denoEnv?.get('VITE_FIREBASE_DATABASE_URL') ||
      denoEnv?.get('VITE_CATALOGUE_RTDB_URL') ||
      DEFAULT_RTDB_URL;
    return raw.replace(/\/$/, '');
  } catch {
    return DEFAULT_RTDB_URL;
  }
}

async function fetchRtdbMap<T>(path: string, timeoutMs = 2400): Promise<Record<string, T> | null> {
  const base = getRtdbBaseUrl();
  try {
    const res = await fetch(`${base}/${path}.json`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, T> | { error?: string } | null;
    if (!data || (typeof data === 'object' && 'error' in data && data.error)) {
      return null;
    }
    return data as Record<string, T>;
  } catch {
    return null;
  }
}

function upsertMetaTag(
  html: string,
  attrName: 'property' | 'name',
  attrValue: string,
  content: string
): string {
  const escapedContent = escapeHtmlAttr(content);
  const tagRegex = new RegExp(
    `<meta\\b[^>]*\\b${attrName}=["']${attrValue}["'][^>]*>`,
    'i'
  );
  const replacement = `<meta ${attrName}="${attrValue}" content="${escapedContent}" />`;

  if (tagRegex.test(html)) {
    return html.replace(tagRegex, replacement);
  }
  return html.replace(/<\/head>/i, `  ${replacement}\n</head>`);
}

function replaceTitleTag(html: string, title: string): string {
  const safe = escapeHtmlAttr(title);
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    return html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safe}</title>`);
  }
  return html.replace(/<\/head>/i, `  <title>${safe}</title>\n</head>`);
}

function replaceCanonicalTag(html: string, url: string): string {
  const safe = escapeHtmlAttr(url);
  const linkRegex = /<link\b[^>]*\brel=["']canonical["'][^>]*>/i;
  const replacement = `<link rel="canonical" href="${safe}" />`;
  if (linkRegex.test(html)) {
    return html.replace(linkRegex, replacement);
  }
  return html.replace(/<\/head>/i, `  ${replacement}\n</head>`);
}

export default async function handler(
  request: Request,
  context: { next: () => Promise<Response> }
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return context.next();
  }

  const url = new URL(request.url);
  const cleanPath = url.pathname.replace(/\/+$/, '') || '/';

  // Skip static assets, Netlify internals, and OG image generator endpoints
  if (
    /\.[a-z0-9]{2,5}$/i.test(url.pathname) ||
    cleanPath.startsWith('/assets/') ||
    cleanPath.startsWith('/images/') ||
    cleanPath.startsWith('/logos/') ||
    cleanPath.startsWith('/og/') ||
    cleanPath.startsWith('/.netlify/')
  ) {
    return context.next();
  }

  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) {
    return response;
  }

  // Homepage already uses exact canonical & metadata from index.html
  if (cleanPath === '/') {
    return response;
  }

  const origin = url.origin.startsWith('http://localhost')
    ? url.origin
    : 'https://www.decordrapesinstyle.com';

  // 1. Standard static SPA routes (/products, /about, /contact, /our-work, /warranty, /terms, /privacy)
  if (!cleanPath.startsWith('/catalogue')) {
    const routeMeta = STATIC_ROUTE_META[cleanPath.toLowerCase()];
    if (!routeMeta) {
      return response;
    }

    const canonicalUrl = `${origin}${cleanPath.toLowerCase()}`;
    const ogImageUrl = `${origin}${routeMeta.image}`;
    let html = await response.text();
    html = replaceTitleTag(html, routeMeta.title);
    html = replaceCanonicalTag(html, canonicalUrl);
    html = upsertMetaTag(html, 'name', 'title', routeMeta.title);
    html = upsertMetaTag(html, 'name', 'description', routeMeta.description);
    html = upsertMetaTag(html, 'property', 'og:url', canonicalUrl);
    html = upsertMetaTag(html, 'property', 'og:title', routeMeta.title);
    html = upsertMetaTag(html, 'property', 'og:description', routeMeta.description);
    html = upsertMetaTag(html, 'property', 'og:image', ogImageUrl);
    html = upsertMetaTag(html, 'property', 'og:image:secure_url', ogImageUrl);
    html = upsertMetaTag(html, 'property', 'og:image:type', 'image/png');
    html = upsertMetaTag(html, 'property', 'og:image:width', '1200');
    html = upsertMetaTag(html, 'property', 'og:image:height', '630');
    html = upsertMetaTag(html, 'name', 'twitter:url', canonicalUrl);
    html = upsertMetaTag(html, 'name', 'twitter:title', routeMeta.title);
    html = upsertMetaTag(html, 'name', 'twitter:description', routeMeta.description);
    html = upsertMetaTag(html, 'name', 'twitter:image', ogImageUrl);

    const headers = new Headers(response.headers);
    headers.delete('content-length');
    return new Response(html, {
      status: response.status,
      headers,
    });
  }

  // 2. Dynamic Virtual Catalogue routes (/catalogue, /catalogue/:slug, /catalogue/:slug/:code)
  const { slug, code } = parseCataloguePath(url.pathname, url.searchParams);

  const [catsPrimary, prodsPrimary] = await Promise.all([
    fetchRtdbMap<CatalogueItem>('legend-catalogue/catalogues'),
    fetchRtdbMap<ProductItem>('legend-catalogue/products'),
  ]);

  let catsMap = catsPrimary;
  let prodsMap = prodsPrimary;

  if (!catsMap || !prodsMap) {
    const [catsFallback, prodsFallback] = await Promise.all([
      catsMap ? Promise.resolve(null) : fetchRtdbMap<CatalogueItem>('virtual-catalogue/catalogues'),
      prodsMap ? Promise.resolve(null) : fetchRtdbMap<ProductItem>('virtual-catalogue/products'),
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

  const ogParams = new URLSearchParams();
  if (matchedCatalogue?.slug || slug) {
    ogParams.set('slug', matchedCatalogue?.slug || slug || '');
  }
  if (matchedVariant?.code || matchedProduct?.primaryCode || code) {
    ogParams.set('code', matchedVariant?.code || matchedProduct?.primaryCode || code || '');
  }
  const ogQuery = ogParams.toString();
  const ogImageUrl = `${origin}/og/catalogue${ogQuery ? `?${ogQuery}` : ''}`;

  let pageTitle = 'Product Catalogue | Decor Drapes Instyle';
  let pageDesc = `Precision architectural catalogue. Explore ${catalogues.length || ''} curated blind & drapery collections in printable A4 format.`
    .replace(/\s+/g, ' ')
    .trim();
  let canonicalUrl = `${origin}/catalogue`;
  let imageAlt = 'Decor Drapes Instyle Architectural Product Catalogue';

  if (matchedProduct) {
    const parentCat =
      matchedCatalogue ||
      catalogues.find((c) => c.id === matchedProduct?.catalogueId);
    const brandName = parentCat?.brand || 'Decor Drapes Instyle';
    const displayCode = matchedVariant?.code || matchedProduct.primaryCode || code || '';
    const displayName = matchedProduct.name || displayCode || 'Series';

    pageTitle = `${displayName}${displayCode ? ` (${displayCode})` : ''}${parentCat?.title ? ` | ${parentCat.title}` : ''} | ${brandName}`;
    pageDesc =
      matchedProduct.summary ||
      matchedProduct.description ||
      `${displayName}${displayCode ? ` (${displayCode})` : ''} architectural specifications and swatch gallery by ${brandName}.`;
    canonicalUrl = `${origin}/catalogue/${encodeURIComponent(parentCat?.slug || slug || '')}/${encodeURIComponent(displayCode || matchedProduct.id || '')}`;
    imageAlt = `${displayName}${displayCode ? ` (${displayCode})` : ''} swatches and specifications`;
  } else if (matchedCatalogue) {
    const brandName = matchedCatalogue.brand || 'Decor Drapes Instyle';
    pageTitle = `${matchedCatalogue.title || 'Collection'} | ${brandName}`;
    pageDesc = `${matchedCatalogue.subtitle || 'Curated architectural window solutions'} - Explore ${categoryProducts.length} series in printable A4 format.`;
    canonicalUrl = `${origin}/catalogue/${encodeURIComponent(matchedCatalogue.slug || slug || '')}`;
    imageAlt = `${matchedCatalogue.title || 'Collection'} series preview by ${brandName}`;
  } else if (slug) {
    pageTitle = `${slug} | Decor Drapes Instyle Catalogue`;
    canonicalUrl = `${origin}/catalogue/${encodeURIComponent(slug)}${code ? `/${encodeURIComponent(code)}` : ''}`;
  }

  let html = await response.text();
  html = replaceTitleTag(html, pageTitle);
  html = replaceCanonicalTag(html, canonicalUrl);

  html = upsertMetaTag(html, 'name', 'title', pageTitle);
  html = upsertMetaTag(html, 'name', 'description', pageDesc);

  html = upsertMetaTag(html, 'property', 'og:type', 'website');
  html = upsertMetaTag(html, 'property', 'og:url', canonicalUrl);
  html = upsertMetaTag(html, 'property', 'og:title', pageTitle);
  html = upsertMetaTag(html, 'property', 'og:description', pageDesc);
  html = upsertMetaTag(html, 'property', 'og:image', ogImageUrl);
  html = upsertMetaTag(html, 'property', 'og:image:secure_url', ogImageUrl);
  html = upsertMetaTag(html, 'property', 'og:image:type', 'image/png');
  html = upsertMetaTag(html, 'property', 'og:image:width', '1200');
  html = upsertMetaTag(html, 'property', 'og:image:height', '630');
  html = upsertMetaTag(html, 'property', 'og:image:alt', imageAlt);

  html = upsertMetaTag(html, 'name', 'twitter:card', 'summary_large_image');
  html = upsertMetaTag(html, 'name', 'twitter:url', canonicalUrl);
  html = upsertMetaTag(html, 'name', 'twitter:title', pageTitle);
  html = upsertMetaTag(html, 'name', 'twitter:description', pageDesc);
  html = upsertMetaTag(html, 'name', 'twitter:image', ogImageUrl);

  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');

  return new Response(html, {
    status: response.status,
    headers,
  });
}
