import React, { useState, useEffect, useRef } from 'react';
import { Catalogue, Product } from '../types/catalogue';
import { A4Sheet } from '../components/catalogue/A4Sheet';
import { updateOgMetadata } from '../utils/seo';
import { buildCataloguePath, buildDynamicOgImageUrl } from '../utils/routing';
import { useToast } from '../context/ToastContext';
import PageDoodleBackdrop from '../../components/common/PageDoodleBackdrop';
import {
  ArrowLeft,
  ArrowUpDown,
  ArrowLeftRight,
  ZoomIn,
  ZoomOut,
  FileDown,
  Share2,
  Loader2,
} from 'lucide-react';

interface CataloguePageProps {
  catalogue: Catalogue;
  products: Product[];
  onOpenDetail: (code: string) => void;
  onGoHome: () => void;
}

export const CataloguePage: React.FC<CataloguePageProps> = ({
  catalogue,
  products,
  onOpenDetail,
  onGoHome,
}) => {
  const [fitMode, setFitMode] = useState<'' | 'width' | 'height'>('');
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [isSavingPdf, setIsSavingPdf] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<string>('');
  const catalogueRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    const shareUrl = `${window.location.origin}${buildCataloguePath(catalogue.slug)}`;
    updateOgMetadata({
      title: `${catalogue.title} | ${catalogue.brand || 'Decor Drapes Instyle'}`,
      description: catalogue.subtitle || `Explore ${products.length} architectural series in ${catalogue.title}.`,
      image: buildDynamicOgImageUrl(catalogue.slug),
      url: shareUrl,
    });
  }, [catalogue, products]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${buildCataloguePath(catalogue.slug)}`;
    const shareTitle = `${catalogue.title} | ${catalogue.brand || 'Decor Drapes Instyle'}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: catalogue.subtitle || shareTitle,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Catalogue link copied!');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(shareUrl);
          toast.success('Catalogue link copied!');
        } catch {
          toast.error('Could not copy link');
        }
      }
    }
  };

  // Clean up body[data-fit] on unmount and reset fit/zoom on mobile viewports
  useEffect(() => {
    const mql = window.matchMedia('(max-width: 820px)');
    const syncViewport = () => {
      if (mql.matches) {
        setFitMode('');
        setZoomScale(1);
        document.body.removeAttribute('data-fit');
      }
    };
    syncViewport();
    mql.addEventListener('change', syncViewport);
    return () => {
      mql.removeEventListener('change', syncViewport);
      document.body.removeAttribute('data-fit');
    };
  }, []);

  const toggleFit = (mode: 'width' | 'height') => {
    const next = fitMode === mode ? '' : mode;
    setFitMode(next);
    setZoomScale(1);
    if (next) {
      document.body.setAttribute('data-fit', next);
    } else {
      document.body.removeAttribute('data-fit');
    }
  };

  const handleZoomIn = () => {
    setZoomScale((prev) => Math.min(2.5, Math.round((prev + 0.15) * 100) / 100));
  };

  const handleZoomOut = () => {
    setZoomScale((prev) => Math.max(0.5, Math.round((prev - 0.15) * 100) / 100));
  };

  const handleResetZoom = () => {
    setZoomScale(1);
    setFitMode('');
    document.body.removeAttribute('data-fit');
  };

  // Zoom catalogue pages on Ctrl+wheel or pinch without zooming the webpage
  useEffect(() => {
    const el = catalogueRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = -e.deltaY * 0.003;
        setZoomScale((prev) => {
          const next = Math.min(2.5, Math.max(0.5, prev + delta));
          return Math.round(next * 100) / 100;
        });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, []);

  // Save PDF logic with client-side compression & enlarged 1-series-per-A4 pages
  const handleSavePdf = async () => {
    if (isSavingPdf) return;

    setIsSavingPdf(true);
    setPdfProgress('Preparing...');

    try {
      const { exportCategoryCataloguePdf } = await import('../utils/pdfExport');
      await exportCategoryCataloguePdf(
        catalogue,
        products,
        (progress) => setPdfProgress(progress)
      );
      toast.success('Catalogue PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF generation error:', err);
      toast.error('Failed to generate PDF. Please try again.');
    } finally {
      setIsSavingPdf(false);
      setPdfProgress('');
    }
  };

  // Chunk products into groups of 2 per A4 sheet
  const sheets: Product[][] = [];
  for (let i = 0; i < products.length; i += 2) {
    sheets.push(products.slice(i, i + 2));
  }

  return (
    <>
      {/* Back button to return to Index */}
      <button
        type="button"
        className="back"
        onClick={onGoHome}
        data-tip="Back to index"
        aria-label="Back to index"
      >
        <ArrowLeft className="w-[18px] h-[18px] text-white" />
      </button>

      {/* Floating Action Bar (Fit/Zoom hidden cleanly on mobile viewports) */}
      <div className="fab" role="group" aria-label="Catalogue controls">
        {/* Fit to Height (Vertical Fit) */}
        <button
          type="button"
          className="fab-view-control"
          data-tip="Vertical fit (Height)"
          aria-label="Vertical fit to height"
          aria-pressed={fitMode === 'height'}
          onClick={() => toggleFit('height')}
        >
          <ArrowUpDown className="w-4 h-4" />
        </button>

        {/* Fit to Width (Horizontal Fit) */}
        <button
          type="button"
          className="fab-view-control"
          data-tip="Horizontal fit (Width)"
          aria-label="Horizontal fit to width"
          aria-pressed={fitMode === 'width'}
          onClick={() => toggleFit('width')}
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>

        <span className="fab-sep fab-view-control" aria-hidden="true" />

        {/* Zoom Out */}
        <button
          type="button"
          className="fab-view-control"
          data-tip="Zoom out (-)"
          aria-label="Zoom out page"
          onClick={handleZoomOut}
          disabled={zoomScale <= 0.5}
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        {/* Zoom Reset Badge */}
        <button
          type="button"
          className="fab-zoom-badge fab-view-control"
          data-tip="Reset zoom (100%)"
          aria-label={`Reset zoom, currently ${Math.round(zoomScale * 100)}%`}
          onClick={handleResetZoom}
        >
          {Math.round(zoomScale * 100)}%
        </button>

        {/* Zoom In */}
        <button
          type="button"
          className="fab-view-control"
          data-tip="Zoom in (+)"
          aria-label="Zoom in page"
          onClick={handleZoomIn}
          disabled={zoomScale >= 2.5}
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <span className="fab-sep fab-view-control" aria-hidden="true" />

        {/* Share dynamic link */}
        <button
          type="button"
          data-tip="Share catalogue link"
          aria-label="Share catalogue link"
          onClick={handleShare}
        >
          <Share2 className="w-4 h-4" />
        </button>

        {/* Save PDF */}
        <button
          type="button"
          className="fab-download-btn"
          data-tip={isSavingPdf ? `Generating PDF (${pdfProgress})...` : 'Download Light Mode PDF'}
          aria-label="Download Light Mode PDF"
          onClick={handleSavePdf}
          disabled={isSavingPdf}
        >
          {isSavingPdf ? (
            <Loader2 className="w-[17px] h-[17px] animate-spin shrink-0" />
          ) : (
            <FileDown className="w-[17px] h-[17px] shrink-0" />
          )}
          <span className="fab-download-label">
            {isSavingPdf ? (pdfProgress || 'Saving...') : 'Save PDF'}
          </span>
        </button>
      </div>

      {/* Monochrome doodles across the desk background outside A4 sheets */}
      <PageDoodleBackdrop
        fade="none"
        softCenter={false}
        intensity="soft"
        className="fixed inset-0 z-0"
      />

      {/* Catalogue Sheets Container */}
      <div
        id="catalogue"
        ref={catalogueRef}
        className="relative z-10"
        style={{ '--sheet-zoom': zoomScale } as React.CSSProperties}
      >
        {sheets.length > 0 ? (
          sheets.map((pageProducts, index) => (
            <A4Sheet
              key={index}
              pageNumber={index + 1}
              brandTitle={catalogue.brand}
              catalogueTitle={catalogue.title}
              products={pageProducts}
              currency={catalogue.currency || '₹'}
              onOpenDetail={onOpenDetail}
            />
          ))
        ) : (
          <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6 py-16">
            <p className="text-base font-semibold text-neutral-800 dark:text-neutral-200">
              No series published in {catalogue.title} yet.
            </p>
            <button
              type="button"
              onClick={onGoHome}
              className="mt-4 px-5 py-2 rounded-full text-xs font-semibold bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
            >
              Back to collections
            </button>
          </div>
        )}
      </div>
    </>
  );
};
