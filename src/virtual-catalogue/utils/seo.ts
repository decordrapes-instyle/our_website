/**
 * Dynamic OpenGraph (OG) and Social Meta Tags Manager
 * Updates page title, OG image, description, canonical URL, and Twitter card on every route transition.
 */

interface SeoMetadata {
  title: string;
  description?: string;
  image?: string;
  url?: string;
}

function setOrCreateMetaTag(property: string, content: string, isName = false) {
  const attr = isName ? 'name' : 'property';
  let el = document.querySelector(`meta[${attr}="${property}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, property);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(url: string) {
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function updateOgMetadata({ title, description, image, url }: SeoMetadata): void {
  document.title = title;

  if (description) {
    setOrCreateMetaTag('description', description, true);
    setOrCreateMetaTag('og:description', description);
    setOrCreateMetaTag('twitter:description', description, true);
  }

  setOrCreateMetaTag('title', title, true);
  setOrCreateMetaTag('og:title', title);
  setOrCreateMetaTag('twitter:title', title, true);
  setOrCreateMetaTag('og:type', 'website');
  setOrCreateMetaTag('twitter:card', 'summary_large_image', true);

  if (image) {
    const absoluteImageUrl =
      image.startsWith('http') || image.startsWith('data:')
        ? image
        : `${window.location.origin}${image.startsWith('/') ? '' : '/'}${image}`;

    setOrCreateMetaTag('og:image', absoluteImageUrl);
    setOrCreateMetaTag('og:image:secure_url', absoluteImageUrl);
    setOrCreateMetaTag('og:image:type', 'image/png');
    setOrCreateMetaTag('og:image:width', '1200');
    setOrCreateMetaTag('og:image:height', '630');
    setOrCreateMetaTag('twitter:image', absoluteImageUrl, true);
  }

  const currentUrl = url || window.location.href;
  setOrCreateMetaTag('og:url', currentUrl);
  setOrCreateMetaTag('twitter:url', currentUrl, true);
  setCanonicalLink(currentUrl);
}
