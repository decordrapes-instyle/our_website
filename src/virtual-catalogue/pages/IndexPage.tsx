import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Catalogue, Product } from '../types/catalogue';
import { updateOgMetadata } from '../utils/seo';
import { buildCataloguePath, buildDynamicOgImageUrl } from '../utils/routing';
import { getOptimizedImageUrl } from '../utils/image';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import PageDoodleBackdrop from '../../components/common/PageDoodleBackdrop';

const CATALOGUE_USE_CASES = [
  'View Catalogue.',
  'Download A4 PDF.',
  'Share Spec Sheets.',
  'Print-Ready Formats.',
];

interface IndexPageProps {
  catalogues: Catalogue[];
  allProducts: Product[];
  onSelectCatalogue: (slug: string) => void;
  brandName?: string;
}

export const IndexPage: React.FC<IndexPageProps> = ({
  catalogues,
  allProducts,
  onSelectCatalogue,
  brandName = 'Decor Drapes Instyle',
}) => {
  const [mounted, setMounted] = useState(false);
  const [useCaseIdx, setUseCaseIdx] = useState(0);

  useEffect(() => {
    setMounted(true);
    const origin = window.location.origin;
    updateOgMetadata({
      title: `Product Catalogue | ${brandName}`,
      description: 'Precision architectural catalogue. Browse series and collections in printable A4 format.',
      image: buildDynamicOgImageUrl(),
      url: `${origin}${buildCataloguePath()}`,
    });
  }, [brandName, catalogues]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUseCaseIdx((prev) => (prev + 1) % CATALOGUE_USE_CASES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  const catalogueGroups = useMemo(() => {
    return catalogues.map((cat) => {
      const prods = allProducts.filter((p) => p.catalogueId === cat.id);
      return { catalogue: cat, totalCount: prods.length };
    });
  }, [catalogues, allProducts]);

  return (
    <div
      className={`min-h-screen flex flex-col bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors relative overflow-hidden ${
        mounted ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ transition: 'opacity 0.3s ease' }}
    >
      <style>{`
        @keyframes vc-word-swap {
          0% { opacity: 0; transform: translate3d(0, 8px, 0); }
          100% { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .vc-word-swap {
          animation: vc-word-swap 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .vc-word-swap { animation: none !important; }
        }
      `}</style>

      {/* Smooth-fading WhatsApp-style curtains & blinds doodle backdrop */}
      <PageDoodleBackdrop
        animate
        intensity="normal"
        className="absolute inset-x-0 top-0 z-0 h-[420px] sm:h-[480px]"
      />

      {/* Hero / Header Section matching website Hero & Navbar aesthetic */}
      <header className="pt-10 sm:pt-14 pb-7 sm:pb-10 px-4 text-center select-none flex flex-col items-center relative z-10">
        {/* Heading with rotating micro-interaction phrase */}
        <h1 className="text-[2rem] sm:text-4xl lg:text-[2.75rem] font-semibold tracking-[-0.03em] text-neutral-900 dark:text-white max-w-2xl leading-[1.14]">
          <span className="block font-display">Architectural Series.</span>
          <span
            key={useCaseIdx}
            className="inline-block font-display font-semibold tracking-[-0.025em] leading-[1.18] pb-1.5 text-[#058dd0] dark:text-[#4db8ee] vc-word-swap"
          >
            {CATALOGUE_USE_CASES[useCaseIdx]}
          </span>
        </h1>

        {/* Subtitle with consistent line break */}
        <p className="mt-2 sm:mt-2.5 text-[13px] sm:text-[15px] text-neutral-600 dark:text-neutral-400 max-w-lg mx-auto leading-relaxed">
          Custom roller blinds, zebra shades, fabrics &amp; hardware
          <br />
          in printable A4 presentation sheets.
        </p>
      </header>

      {/* Main Content: Clean Mobile-Friendly Category Cards */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-20 relative z-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6">
          {catalogueGroups.map(({ catalogue: cat, totalCount }, idx) => (
            <CatalogueCard
              key={cat.id}
              cat={cat}
              totalCount={totalCount}
              allCategoryProducts={allProducts.filter((p) => p.catalogueId === cat.id)}
              index={idx}
              onSelectCatalogue={onSelectCatalogue}
            />
          ))}
        </div>

        {/* Distinct Upcoming Catalogue Request Strip (visually separate from category cards) */}
        <div className="mt-7 sm:mt-10 pt-5 sm:pt-6 border-t border-dashed border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5">
          <div className="text-left">
            <p className="text-sm sm:text-base font-semibold text-neutral-800 dark:text-neutral-200">
              More series adding soon
            </p>
            <p className="mt-0.5 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
              Need a specific blind, fabric, or swatch sheet sooner? Send us a priority request.
            </p>
          </div>

          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            aria-label="Send a request for upcoming catalogues"
          >
            <span>Send Request</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  );
};

/* ── Clean Category Card with Subcategory Avatars ── */
interface CatalogueCardProps {
  cat: Catalogue;
  totalCount: number;
  allCategoryProducts: Product[];
  index: number;
  onSelectCatalogue: (slug: string) => void;
}

interface SubcategoryAvatar {
  id: string;
  name: string;
  code: string;
  image: string;
}

const CatalogueCard: React.FC<CatalogueCardProps> = ({
  cat,
  totalCount,
  allCategoryProducts,
  index,
  onSelectCatalogue,
}) => {
  const { isDark } = useTheme();

  const previewAvatars = useMemo<SubcategoryAvatar[]>(() => {
    const items: SubcategoryAvatar[] = [];
    const seenImages = new Set<string>();

    for (const p of allCategoryProducts) {
      if (p.isSeries && p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          const img = v.images?.[0] || p.images?.[0];
          if (img && !seenImages.has(img)) {
            seenImages.add(img);
            items.push({
              id: v.code || `${p.id}_${v.name}`,
              name: v.name || v.code,
              code: v.code,
              image: img,
            });
          }
        }
      } else {
        const img = p.images?.[0];
        if (img && !seenImages.has(img)) {
          seenImages.add(img);
          items.push({
            id: p.id,
            name: p.name,
            code: p.primaryCode,
            image: img,
          });
        }
      }
    }

    if (items.length === 0 && cat.coverImage) {
      items.push({
        id: cat.id,
        name: cat.title,
        code: cat.slug,
        image: cat.coverImage,
      });
    }

    return items;
  }, [allCategoryProducts, cat]);

  return (
    <button
      type="button"
      onClick={() => onSelectCatalogue(cat.slug)}
      aria-label={`Open ${cat.title} catalogue`}
      className="group relative flex min-h-[228px] w-full flex-col justify-between overflow-hidden rounded-[22px] p-5 text-left transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.99] sm:p-6"
      style={{
        backgroundColor: isDark ? '#16181c' : '#f6f5f1',
        boxShadow: isDark
          ? '0 18px 40px -20px rgba(0,0,0,0.85)'
          : '0 14px 34px -18px rgba(15,23,42,0.18)',
        color: isDark ? '#f8fafc' : '#0f172a',
      }}
    >
      {/* Subtle architectural concentric curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 220"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="xMaxYMax slice"
      >
        <circle
          cx="306"
          cy="210"
          r="128"
          fill="none"
          stroke={isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.045)'}
          strokeWidth="1"
        />
        <circle
          cx="306"
          cy="210"
          r="176"
          fill="none"
          stroke={isDark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.03)'}
          strokeWidth="1"
        />
      </svg>

      {/* Soft brand emblem watermark (original logo colors preserved) */}
      <img
        src="/logos/instyle-emblem.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -right-4 h-28 w-28 select-none object-contain transition-transform duration-500 group-hover:scale-105"
        style={{
          opacity: isDark ? 0.08 : 0.055,
        }}
      />

      {/* Top row: series index / brand + item count */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <img
            src="/logos/instyle-emblem.png"
            alt=""
            aria-hidden="true"
            className="h-4 w-4 shrink-0 object-contain"
          />
          <span
            className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.14em]"
            style={{ color: isDark ? 'rgba(226,232,240,0.7)' : 'rgba(51,65,85,0.72)' }}
          >
            {String(index + 1).padStart(2, '0')} · {cat.brand || 'Series'}
          </span>
        </div>

        <span
          className="shrink-0 font-mono text-[11px] font-semibold tabular-nums"
          style={{ color: isDark ? 'rgba(203,213,225,0.75)' : 'rgba(51,65,85,0.75)' }}
        >
          {totalCount}&thinsp;{totalCount === 1 ? 'item' : 'items'}
        </span>
      </div>

      {/* Middle: Series title + short subtitle */}
      <div className="relative my-5">
        <h2
          className="line-clamp-2 text-xl font-semibold tracking-tight sm:text-[22px] leading-snug"
          style={{ color: isDark ? '#ffffff' : '#0f172a' }}
        >
          {cat.title}
        </h2>
        <p
          className="mt-1.5 line-clamp-2 text-xs leading-relaxed sm:text-[13px]"
          style={{ color: isDark ? 'rgba(203,213,225,0.68)' : 'rgba(71,85,105,0.82)' }}
        >
          {cat.subtitle}
        </p>
      </div>

      {/* Bottom row: Swatch previews + quiet Explore A4 action */}
      <div className="relative flex items-center justify-between gap-3 pt-1">
        <div className="flex min-w-0 items-center gap-2.5">
          {previewAvatars.length > 0 && (
            <div className="flex -space-x-2 overflow-hidden py-0.5 flex-shrink-0">
              {previewAvatars.slice(0, 3).map((av, i) => (
                <div
                  key={av.id || i}
                  title={`${av.name} (${av.code})`}
                  className="relative inline-block h-8 w-8 rounded-full overflow-hidden flex-shrink-0"
                  style={{
                    zIndex: 10 - i,
                    backgroundColor: isDark ? '#1e2128' : '#ffffff',
                    boxShadow: isDark
                      ? '0 0 0 2px #14161a'
                      : '0 0 0 2px #f2f1ec, 0 2px 6px rgba(15,23,42,0.08)',
                  }}
                >
                  <img
                    src={getOptimizedImageUrl(av.image, 'thumb')}
                    alt={av.name}
                    className="h-full w-full object-cover object-center"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              ))}
              {previewAvatars.length > 3 && (
                <div
                  className="relative inline-flex h-8 w-8 items-center justify-center rounded-full font-mono text-[10px] font-semibold flex-shrink-0"
                  style={{
                    zIndex: 5,
                    backgroundColor: isDark ? '#272b34' : '#e5e7eb',
                    color: isDark ? '#e2e8f0' : '#334155',
                    boxShadow: isDark ? '0 0 0 2px #14161a' : '0 0 0 2px #f2f1ec',
                  }}
                  title={`${previewAvatars.length - 3} more models`}
                >
                  +{previewAvatars.length - 3}
                </div>
              )}
            </div>
          )}
        </div>

        <div
          className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold tracking-tight"
          style={{
            color:
              index % 2 === 0
                ? isDark ? '#4db8ee' : '#0373ab'
                : isDark ? '#fbbf24' : '#b45309',
          }}
        >
          <span>Open A4</span>
          <ArrowRight
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </div>
      </div>
    </button>
  );
};
