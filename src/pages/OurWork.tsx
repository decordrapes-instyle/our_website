import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import Spinner from '../components/common/Spinner';
import { ref, onValue, database as db } from '../config/firebase';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails';
import { ArrowRight, ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/thumbnails.css';
import PageDoodleBackdrop from '../components/common/PageDoodleBackdrop';

interface WorkItem {
  id: string;
  url?: string;
  imageUrl?: string;
  caption?: string;
  type?: string;
  category?: string;
  title?: string;
  createdAt?: string | number;
}

interface OurWorkPublicProps {
  horizontalPreview?: boolean;
  animatedReel?: boolean;
  previewCount?: number;
  items?: WorkItem[];
  showTitle?: boolean;
  isEmbedded?: boolean;
}

// Optimize Cloudinary image delivery cleanly without modifying already-transformed URLs
function optimizeImageUrl(rawUrl: string): string {
  if (!rawUrl) return '';
  if (rawUrl.includes('res.cloudinary.com') && rawUrl.includes('/image/upload/') && !rawUrl.includes('/f_auto')) {
    return rawUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_900/');
  }
  return rawUrl;
}

const OurWorkPublic: React.FC<OurWorkPublicProps> = ({
  horizontalPreview = false,
  animatedReel = false,
  previewCount,
  items: propItems,
  showTitle = true,
  isEmbedded = false,
}) => {
  const [items, setItems] = useState<WorkItem[]>(propItems || []);
  const [loading, setLoading] = useState(propItems ? false : true);
  const [index, setIndex] = useState<number | null>(null);
  const [columns, setColumns] = useState(2);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (horizontalPreview || animatedReel || isEmbedded) return;

    const updateColumns = () => {
      const width = window.innerWidth;
      if (width < 640) setColumns(2);
      else if (width < 768) setColumns(3);
      else if (width < 1024) setColumns(4);
      else setColumns(5);
    };

    updateColumns();
    window.addEventListener('resize', updateColumns);
    return () => window.removeEventListener('resize', updateColumns);
  }, [horizontalPreview, animatedReel, isEmbedded]);

  // Fetch images ONLY from Firebase ourWork (skipping video entries and duplicate URLs)
  useEffect(() => {
    if (!propItems) {
      const unsubscribe = onValue(
        ref(db, 'ourWork'),
        (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.val();
            const seenUrls = new Set<string>();
            const imageOnly: WorkItem[] = Object.keys(data)
              .map((key) => {
                const raw = data[key] || {};
                const imgUrl = (raw.url || raw.imageUrl || '').trim();
                return {
                  id: key,
                  ...raw,
                  url: imgUrl,
                  title: raw.caption || raw.title || 'Installation Work',
                } as WorkItem;
              })
              .reverse()
              .filter((item) => {
                if ((item.type || 'image').toLowerCase() === 'video' || !item.url) {
                  return false;
                }
                const normalized = item.url.split('?')[0];
                if (seenUrls.has(normalized)) return false;
                seenUrls.add(normalized);
                return true;
              });

            setItems(previewCount ? imageOnly.slice(0, previewCount) : imageOnly);
          } else {
            setItems([]);
          }
          setLoading(false);
        },
        () => setLoading(false)
      );

      return () => unsubscribe();
    }
  }, [previewCount, propItems]);

  // Deduplicated unique display items strictly from Firebase / propItems (never demo images)
  const displayItems = useMemo(() => {
    const seen = new Set<string>();
    return items.filter((item) => {
      const url = (item.url || item.imageUrl || '').trim();
      if (!url || (item.type || 'image').toLowerCase() === 'video') return false;
      if (seen.has(url)) return false;
      seen.add(url);
      return true;
    });
  }, [items]);

  const useEmbeddedShowcase = isEmbedded || animatedReel;

  const columnsArray = useMemo(() => {
    if (horizontalPreview || useEmbeddedShowcase) return [];

    const columnsArr: WorkItem[][] = Array.from({ length: columns }, () => []);
    displayItems.forEach((item, idx) => {
      columnsArr[idx % columns].push(item);
    });
    return columnsArr;
  }, [displayItems, columns, horizontalPreview, useEmbeddedShowcase]);

  const openLightboxForItem = (itemId: string) => {
    const idx = displayItems.findIndex((img) => img.id === itemId);
    if (idx !== -1) setIndex(idx);
  };

  const scrollStrip = (dir: -1 | 1) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  const renderCard = (item: WorkItem, showcaseMode = false) => {
    const src = optimizeImageUrl(item.url || item.imageUrl || '');
    return (
      <div
        key={item.id}
        onClick={() => openLightboxForItem(item.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openLightboxForItem(item.id);
          }
        }}
        className={`group relative overflow-hidden rounded-2xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800/80 cursor-pointer transition-all hover:shadow-md ${
          showcaseMode
            ? displayItems.length <= 4
              ? 'w-full'
              : 'w-72 sm:w-80 shrink-0 snap-start'
            : horizontalPreview
            ? 'flex-shrink-0 w-72 mx-2 mb-4'
            : 'w-full mb-4'
        }`}
      >
        <div className={`relative overflow-hidden ${showcaseMode ? 'aspect-[4/3]' : ''}`}>
          <img
            src={src}
            alt={item.caption || item.title || 'Decor Drapes Instyle installation'}
            className={`w-full ${
              showcaseMode ? 'h-full object-cover' : 'h-auto'
            } group-hover:scale-[1.03] transition-transform duration-500`}
            loading={showcaseMode ? 'eager' : 'lazy'}
            decoding="async"
          />
          {(item.category || item.caption) && (
            <>
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                {item.category && (
                  <span className="inline-block text-[10px] font-mono uppercase tracking-wider text-amber-300 mb-1">
                    {item.category}
                  </span>
                )}
                {item.caption && (
                  <p className="text-xs sm:text-sm text-white/95 leading-snug line-clamp-2">
                    {item.caption}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className={
        horizontalPreview || useEmbeddedShowcase
          ? 'w-full'
          : 'relative overflow-hidden bg-neutral-50 dark:bg-neutral-950 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 text-neutral-900 dark:text-neutral-100 transition-colors duration-300'
      }
    >
      {/* Doodle backdrop for standalone /our-work page */}
      {!horizontalPreview && !useEmbeddedShowcase && (
        <PageDoodleBackdrop className="absolute inset-x-0 top-0 z-0 h-[360px]" />
      )}

      {/* Header */}
      {!horizontalPreview && showTitle && (
        <div
          className={
            isEmbedded
              ? 'mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4'
              : 'relative z-10 text-center mb-12'
          }
        >
          <div className={isEmbedded ? 'max-w-xl' : 'max-w-2xl mx-auto'}>
            <span className="text-xs font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
              Recent Installations
            </span>
            <h2
              className={
                isEmbedded
                  ? 'hm-display mt-1.5 text-3xl sm:text-4xl lg:text-5xl font-semibold text-neutral-900 dark:text-white'
                  : 'text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-neutral-950 dark:text-white mt-2 mb-3'
              }
            >
              Our Work in Bengaluru
            </h2>
            <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
              Real residential and commercial installations photographed after fitting.
            </p>
          </div>

          {isEmbedded && (
            <div className="flex items-center gap-3 shrink-0">
              {displayItems.length > 4 && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollStrip(-1)}
                    aria-label="Scroll previous work"
                    className="p-2 rounded-full border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollStrip(1)}
                    aria-label="Scroll next work"
                    className="p-2 rounded-full border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
              <Link
                to="/our-work"
                className="group inline-flex items-center gap-2 font-medium text-sm sm:text-base text-[#0373ab] hover:text-[#058dd0] dark:text-[#4db8ee] dark:hover:text-white"
              >
                <span>Explore full gallery</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          )}
        </div>
      )}

      {loading ? (
        isEmbedded || horizontalPreview ? (
          <div className="w-full min-h-[240px] flex items-center justify-center py-12">
            <Spinner fullScreen={false} text="Loading installation photos..." />
          </div>
        ) : (
          <Spinner fullScreen text="Loading installation photos..." />
        )
      ) : displayItems.length === 0 ? (
        <div className="text-center py-14 px-4 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 bg-white/50 dark:bg-neutral-900/40">
          <ImageIcon className="w-9 h-9 mx-auto text-neutral-400 dark:text-neutral-500 mb-3" />
          <p className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            No installation photos available yet.
          </p>
          <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
            Photos of recent curtain, blind, and motorised installations will appear here soon.
          </p>
        </div>
      ) : useEmbeddedShowcase ? (
        /* Unique, non-repeating embedded gallery */
        displayItems.length <= 4 ? (
          <div
            className={`grid gap-5 ${
              displayItems.length === 1
                ? 'grid-cols-1 max-w-md'
                : displayItems.length === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : displayItems.length === 3
                ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {displayItems.map((item) => renderCard(item, true))}
          </div>
        ) : (
          <div
            ref={stripRef}
            className="flex gap-5 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-2"
          >
            {displayItems.map((item) => renderCard(item, true))}
          </div>
        )
      ) : horizontalPreview ? (
        <div className="flex gap-4 w-full overflow-x-auto pb-5 hide-scrollbar px-4 sm:px-6">
          {displayItems.map((item) => renderCard(item, false))}
        </div>
      ) : (
        <div
          className="masonry-grid"
          style={
            {
              '--columns': columns,
              '--gap': '1.25rem',
            } as React.CSSProperties
          }
        >
          {columnsArray.map((column, colIndex) => (
            <div key={`col-${colIndex}`} className="masonry-column">
              {column.map((item) => renderCard(item, false))}
            </div>
          ))}
        </div>
      )}

      {index !== null && (
        <Lightbox
          slides={displayItems.map((i) => ({ src: optimizeImageUrl(i.url || i.imageUrl || '') }))}
          open={index !== null}
          index={index}
          close={() => setIndex(null)}
          controller={{ closeOnBackdropClick: true }}
          plugins={[Zoom, Thumbnails]}
          styles={{
            container: { backgroundColor: 'rgba(0, 0, 0, 0.92)' },
          }}
        />
      )}

      <style>{`
        .masonry-grid {
          display: grid;
          grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
          gap: var(--gap);
        }
        .masonry-column {
          display: flex;
          flex-direction: column;
          gap: var(--gap);
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
};

export default OurWorkPublic;
