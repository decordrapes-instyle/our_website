import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Catalogue, Product } from '../types/catalogue';
import { updateOgMetadata } from '../utils/seo';
import { getOptimizedImageUrl } from '../utils/image';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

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
    updateOgMetadata({
      title: `${brandName} | Product Catalogue`,
      description: 'Precision architectural catalogue. Browse series and collections in printable A4 format.',
      image: catalogues[0]?.coverImage || '/logo.svg',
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

      {/* Subtle dot pattern matching website Hero */}
      <div className="pointer-events-none absolute inset-0 z-0 opacity-5 dark:opacity-[0.03]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(0,0,0,0.1)_1px,transparent_0)] bg-[size:40px_40px]" />
      </div>

      {/* Hero / Header Section matching website Hero & Navbar aesthetic */}
      <header className="pt-6 sm:pt-10 pb-5 sm:pb-7 px-4 text-center select-none flex flex-col items-center relative z-10">
        {/* Heading with rotating micro-interaction phrase */}
        <h1 className="text-[2rem] sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.03em] text-neutral-900 dark:text-white max-w-2xl leading-[1.14]">
          <span className="block font-display">Architectural Series.</span>
          <span
            key={useCaseIdx}
            className="inline-block font-serif font-normal italic tracking-[-0.015em] leading-[1.22] pb-1.5 text-transparent bg-clip-text bg-gradient-to-r from-[#058dd0] via-neutral-800 to-[#c78d2e] dark:from-[#4db8ee] dark:via-neutral-200 dark:to-[#f59e0b] vc-word-swap"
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
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 md:px-8 pb-12 sm:pb-20 relative z-10">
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

          {/* More Adding Soon / Fast-Track Request Card */}
          <Link
            to="/contact"
            className="relative flex flex-col justify-between p-4 sm:p-5 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-900/50 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
            aria-label="Send a request for upcoming catalogues"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
                  <span className="font-bold text-neutral-800 dark:text-neutral-300">
                    {String(catalogueGroups.length + 1).padStart(2, '0')}
                  </span>
                  <span>/</span>
                  <span>Upcoming</span>
                </span>

                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-500/30 whitespace-nowrap">
                  Adding Soon
                </span>
              </div>

              <h2 className="text-base sm:text-xl font-bold tracking-tight text-neutral-900 dark:text-white leading-snug">
                More Adding Soon
              </h2>

              <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
                Want something faster? Send a request and we&apos;ll prepare a custom A4 series PDF or swatch sheet for you.
              </p>
            </div>

            <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-neutral-200/70 dark:border-neutral-800">
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-400 truncate">
                  Priority catalogue request
                </span>

                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shrink-0">
                  <span>Send Request</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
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
    <div
      className="relative flex flex-col justify-between p-4 sm:p-5 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xs cursor-pointer text-left"
      onClick={() => onSelectCatalogue(cat.slug)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onSelectCatalogue(cat.slug)}
      aria-label={`Open ${cat.title} catalogue`}
    >
      {/* Top Header */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider text-neutral-400 dark:text-neutral-500">
            <span className="font-bold text-neutral-800 dark:text-neutral-300">
              {String(index + 1).padStart(2, '0')}
            </span>
            <span>/</span>
            <span className="truncate max-w-[110px] sm:max-w-[160px]">
              {cat.brand || 'Series'}
            </span>
          </span>

          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-mono font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200/60 dark:border-neutral-700/60 whitespace-nowrap">
            {totalCount}&thinsp;{totalCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        {/* Title */}
        <h2 className="text-base sm:text-xl font-bold tracking-tight text-neutral-900 dark:text-white leading-snug line-clamp-2">
          {cat.title}
        </h2>

        {/* Subtitle */}
        <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed line-clamp-2">
          {cat.subtitle}
        </p>
      </div>

      {/* Bottom section: Avatars & Explore */}
      <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-neutral-100 dark:border-neutral-800/80">
        <div className="flex items-center justify-between gap-2.5">
          {/* Avatar Stack */}
          <div className="flex items-center gap-2 min-w-0">
            {previewAvatars.length > 0 && (
              <div className="flex -space-x-2 overflow-hidden py-0.5 flex-shrink-0">
                {previewAvatars.slice(0, 3).map((av, i) => (
                  <div
                    key={av.id || i}
                    title={`${av.name} (${av.code})`}
                    className="relative inline-block w-8 h-8 rounded-full ring-2 ring-white dark:ring-neutral-900 bg-neutral-100 dark:bg-neutral-800 shadow-xs overflow-hidden flex-shrink-0"
                    style={{ zIndex: 10 - i }}
                  >
                    <img
                      src={getOptimizedImageUrl(av.image, 'thumb')}
                      alt={av.name}
                      className="w-full h-full object-contain p-1"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                ))}
                {previewAvatars.length > 3 && (
                  <div
                    className="relative inline-flex items-center justify-center w-8 h-8 rounded-full ring-2 ring-white dark:ring-neutral-900 bg-neutral-100 dark:bg-neutral-800 text-[10px] font-mono font-semibold text-neutral-600 dark:text-neutral-400 shadow-xs flex-shrink-0"
                    style={{ zIndex: 5 }}
                    title={`${previewAvatars.length - 3} more models`}
                  >
                    +{previewAvatars.length - 3}
                  </div>
                )}
              </div>
            )}

            <div className="hidden sm:block lg:hidden xl:block text-left truncate">
              <span className="block text-xs font-medium text-neutral-800 dark:text-neutral-200 truncate">
                Subcategories
              </span>
              <span className="block text-[11px] text-neutral-400 dark:text-neutral-500 font-mono">
                {previewAvatars.length} preview{previewAvatars.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          {/* Action indicator */}
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-900 dark:text-white flex-shrink-0">
            <span>Explore A4</span>
            <ArrowRight className="w-3.5 h-3.5 inline-block" />
          </div>
        </div>
      </div>
    </div>
  );
};
