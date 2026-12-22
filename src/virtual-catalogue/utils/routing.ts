export interface ParsedCatalogueRoute {
  slug: string;
  code: string | null;
  isLegacyHash: boolean;
}

/**
 * Parses clean path-based `/catalogue/:slug/:code` URLs as well as legacy
 * `/catalogue/c/:slug/p/:code` and `#/c/:slug/p/:code` formats.
 */
export function parseCatalogueRoute(pathname: string, hash = ''): ParsedCatalogueRoute {
  const cleanHash = (hash || '').trim();
  if (cleanHash.startsWith('#/')) {
    const hashDetail = cleanHash.match(/^#\/c\/([^/]+)\/p\/(.+)$/i);
    if (hashDetail) {
      return {
        slug: decodeURIComponent(hashDetail[1]),
        code: decodeURIComponent(hashDetail[2]),
        isLegacyHash: true,
      };
    }

    const hashCat = cleanHash.match(/^#\/c\/([^/]+)$/i);
    if (hashCat) {
      return {
        slug: decodeURIComponent(hashCat[1]),
        code: null,
        isLegacyHash: true,
      };
    }
  }

  const cleanPath = (pathname || '').replace(/\/+$/, '');

  const legacyPathDetail = cleanPath.match(/^\/catalogue\/c\/([^/]+)\/p\/(.+)$/i);
  if (legacyPathDetail) {
    return {
      slug: decodeURIComponent(legacyPathDetail[1]),
      code: decodeURIComponent(legacyPathDetail[2]),
      isLegacyHash: false,
    };
  }

  const legacyPathCat = cleanPath.match(/^\/catalogue\/c\/([^/]+)$/i);
  if (legacyPathCat) {
    return {
      slug: decodeURIComponent(legacyPathCat[1]),
      code: null,
      isLegacyHash: false,
    };
  }

  const detailMatch = cleanPath.match(/^\/catalogue\/([^/]+)\/(.+)$/i);
  if (detailMatch) {
    return {
      slug: decodeURIComponent(detailMatch[1]),
      code: decodeURIComponent(detailMatch[2]),
      isLegacyHash: false,
    };
  }

  const catMatch = cleanPath.match(/^\/catalogue\/([^/]+)$/i);
  if (catMatch) {
    return {
      slug: decodeURIComponent(catMatch[1]),
      code: null,
      isLegacyHash: false,
    };
  }

  return { slug: 'home', code: null, isLegacyHash: false };
}

export function buildCataloguePath(slug?: string | null, code?: string | null): string {
  const cleanSlug = (slug || '').trim();
  if (!cleanSlug || cleanSlug === 'home') {
    return '/catalogue';
  }
  const cleanCode = (code || '').trim();
  if (cleanCode) {
    return `/catalogue/${encodeURIComponent(cleanSlug)}/${encodeURIComponent(cleanCode)}`;
  }
  return `/catalogue/${encodeURIComponent(cleanSlug)}`;
}

export function buildDynamicOgImageUrl(slug?: string | null, code?: string | null): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://www.decordrapesinstyle.com';

  const params = new URLSearchParams();
  if (slug && slug !== 'home') {
    params.set('slug', slug);
  }
  if (code) {
    params.set('code', code);
  }
  const qs = params.toString();
  return `${origin}/og/catalogue${qs ? `?${qs}` : ''}`;
}
