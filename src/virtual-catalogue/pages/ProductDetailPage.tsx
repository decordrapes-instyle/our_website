import React, { useMemo, useEffect, useState, useRef } from 'react';
import { Product, Catalogue } from '../types/catalogue';
import { getOptimizedImageUrl } from '../utils/image';
import { formatB2BPrice } from '../utils/price';
import { updateOgMetadata } from '../utils/seo';
import { buildCataloguePath, buildDynamicOgImageUrl } from '../utils/routing';
import { FileDown, Share2, Loader2, ArrowLeft } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { SheetHeaderBrand } from '../components/catalogue/SheetBrandWatermark';
import { useNavigate } from 'react-router-dom';
import PageDoodleBackdrop from '../../components/common/PageDoodleBackdrop';

interface FadeInDetailImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

const FadeInDetailImage: React.FC<FadeInDetailImageProps> = ({
  src,
  className = '',
  onLoad,
  onError,
  ...rest
}) => {
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
      return;
    }
    setLoaded(false);
    // Safety fallback so an image is never stuck invisible at opacity: 0
    const timer = window.setTimeout(() => setLoaded(true), 1200);
    return () => window.clearTimeout(timer);
  }, [src]);

  return (
    <img
      ref={imgRef}
      src={src}
      className={`detail-img ${loaded ? 'is-loaded' : ''} ${className}`.trim()}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoaded(true);
        onError?.(e);
      }}
      {...rest}
    />
  );
};

interface ProductDetailPageProps {
  product: Product;
  catalogue: Catalogue;
  onBack: () => void;
}

interface GalleryItem {
  code: string;
  name: string;
  image: string;
  price?: number;
  currency?: string;
  specs: Record<string, string>;
  features: string[];
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({
  product,
  catalogue,
  onBack,
}) => {
  const [isSavingPdf, setIsSavingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState('');
  const toast = useToast();
  const navigate = useNavigate();

  const openImageViewer = (src: string, name: string) => {
    const params = new URLSearchParams({ id: src, name });
    navigate(`/view?${params.toString()}`, { state: { fromCatalogueDetail: true } });
  };

  // Sheet 1 uses the product/catalogue hero image; series variants start cleanly from Sheet 2 onward
  const explicitHero =
    product.heroImage ||
    product.images?.[0] ||
    catalogue.coverImage ||
    '';
  const heroImage = explicitHero || product.variants?.[0]?.images?.[0] || '';

  const defaultCurrency = product.currency || catalogue.currency || '₹';

  const firstItem: GalleryItem = useMemo(
    () => ({
      code: product.primaryCode,
      name: product.name,
      image: heroImage,
      price: product.price,
      currency: defaultCurrency,
      specs: product.specs || {},
      features: product.features || [],
    }),
    [product, heroImage, defaultCurrency]
  );

  const secondaryItems: GalleryItem[] = useMemo(() => {
    if (product.variants && product.variants.length > 0) {
      const startIdx = explicitHero ? 0 : 1;
      return product.variants
        .slice(startIdx)
        .map((v, idx) => ({
          code: v.code,
          name: v.name || `${product.name} (${v.code})`,
          image: v.images?.[0] || product.images?.[idx + startIdx] || '',
          price: typeof v.price === 'number' && v.price > 0 ? v.price : undefined,
          currency: defaultCurrency,
          specs: v.specs || product.specs || {},
          features: product.features || [],
        }))
        .filter((item) => Boolean(item.image));
    }

    const extraImages = (product.images || []).filter(
      (img, idx) =>
        Boolean(img) &&
        !(idx === 0 && img === heroImage) &&
        !(product.heroImage && img === product.heroImage)
    );

    return extraImages.map((img, idx) => ({
      code: `${product.primaryCode}-${idx + 2}`,
      name: `${product.name} (View ${idx + 2})`,
      image: img,
      currency: defaultCurrency,
      specs: product.specs || {},
      features: product.features || [],
    }));
  }, [product, explicitHero, heroImage, defaultCurrency]);

  // Split secondary items into groups of 4 (2x2 quad grid) per subsequent A4 showcase sheet
  const galleryGroups: GalleryItem[][] = useMemo(() => {
    const groups: GalleryItem[][] = [];
    for (let i = 0; i < secondaryItems.length; i += 4) {
      groups.push(secondaryItems.slice(i, i + 4));
    }
    return groups;
  }, [secondaryItems]);

  const totalSheets = 1 + galleryGroups.length;

  useEffect(() => {
    const shareUrl = `${window.location.origin}${buildCataloguePath(catalogue.slug, product.primaryCode)}`;
    updateOgMetadata({
      title: `${product.name} (${product.primaryCode}) | ${catalogue.title} | ${catalogue.brand || 'Decor Drapes Instyle'}`,
      description: product.summary || `${product.name} specifications & swatch gallery.`,
      image: buildDynamicOgImageUrl(catalogue.slug, product.primaryCode),
      url: shareUrl,
    });
  }, [product, catalogue]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${buildCataloguePath(catalogue.slug, product.primaryCode)}`;
    const shareTitle = `${product.name} (${product.primaryCode}) | ${catalogue.title}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: shareTitle,
          text: product.summary || shareTitle,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Series link copied!');
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        try {
          await navigator.clipboard.writeText(shareUrl);
          toast.success('Series link copied!');
        } catch {
          toast.error('Could not copy link');
        }
      }
    }
  };

  // Clean technical specification rows for Sheet 1 (zero price/GST rows)
  const rows: [string, string][] = Object.entries(product.specs || {}).filter(
    ([k]) => {
      const lower = k.toLowerCase();
      if (
        lower.includes('series code') ||
        lower.includes('variant') ||
        lower.includes('serial slot') ||
        lower.includes('price') ||
        lower.includes('gst')
      ) {
        return false;
      }
      return true;
    }
  );

  const handleSavePdf = async () => {
    if (isSavingPdf) return;
    setIsSavingPdf(true);
    setPdfProgress('Preparing...');
    try {
      const { exportDetailCataloguePdf } = await import('../utils/pdfExport');
      await exportDetailCataloguePdf(
        product,
        catalogue,
        firstItem,
        galleryGroups,
        rows,
        (progress) => setPdfProgress(progress)
      );
      toast.success('Product sheet PDF downloaded successfully!');
    } catch (err) {
      console.error('PDF generation error:', err);
      toast.error('Failed to generate PDF. Please try again.');
    } finally {
      setIsSavingPdf(false);
      setPdfProgress('');
    }
  };

  return (
    <div id="detail" className="relative">
      {/* Monochrome doodles across the desk background outside A4 sheets */}
      <PageDoodleBackdrop
        fade="none"
        softCenter={false}
        intensity="soft"
        className="fixed inset-0 z-0"
      />

      {/* Back button */}
      <button
        type="button"
        className="back"
        onClick={onBack}
        data-tip="Back to catalogue"
        aria-label="Back to catalogue"
      >
        <ArrowLeft className="w-[18px] h-[18px] text-white" />
      </button>

      {/* Floating Action Bar (Share + Save PDF) */}
      <div className="fab" role="group" aria-label="Detail sheet actions">
        <button
          type="button"
          data-tip="Share series link"
          aria-label="Share series link"
          onClick={handleShare}
        >
          <Share2 className="w-4 h-4" />
        </button>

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

      <main className="pages relative z-10">
        {/* ===== SHEET 1: Overview, First Image & Specs ===== */}
        <section className="sheet dsheet">
          <div className="in">
            {/* Header */}
            <div className="hd">
              <SheetHeaderBrand />
              <span>{catalogue.title}</span>
            </div>

            {/* Title, Category & Code */}
            <div className="dh">
              <div>
                <p className="k">{product.type}</p>
                <h1>{product.name}</h1>
                <p className="k">
                  Code {product.primaryCode}
                  {product.seriesCodeRange && (
                    <span style={{ marginLeft: '0.6em', opacity: 0.85 }}>
                      (Series: {product.seriesCodeRange})
                    </span>
                  )}
                </p>
              </div>
            </div>

            {/* First Image: 3:4 portrait hero frame with shadow inside showcase whitespace */}
            <div className="hero">
              <div className="hero-frame">
                {firstItem.code && (
                  <div className="series-code-badge">{firstItem.code}</div>
                )}
                <FadeInDetailImage
                  src={getOptimizedImageUrl(firstItem.image, 'detail')}
                  loading="eager"
                  decoding="async"
                  alt={`${product.name} - ${firstItem.code}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`View full-size image of ${product.name}`}
                  className="cursor-zoom-in"
                  onClick={() => openImageViewer(firstItem.image, `${product.name} - ${firstItem.code}`)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openImageViewer(firstItem.image, `${product.name} - ${firstItem.code}`);
                    }
                  }}
                />
              </div>
            </div>

            {/* Summary, B2B Price, Chips & Specification List */}
            <div className="two">
              <div className="two-desc">
                <span className="overview-label">Product Overview</span>
                <p className="desc-body">{product.summary}</p>
                {(() => {
                  const b2bHero = formatB2BPrice(firstItem.price, firstItem.currency);
                  return b2bHero ? (
                    <div className="overview-b2b-row">
                      <span className="overview-b2b-k">B2B Price</span>
                      <strong className="overview-b2b-val">{b2bHero}</strong>
                    </div>
                  ) : null;
                })()}
                {product.features && product.features.length > 0 && (
                  <ul className="chips">
                    {product.features.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="two-specs">
                <span className="specs-label">Technical Specifications</span>
                <dl className="s">
                  {rows.length > 0 ? (
                    rows.slice(0, 10).map(([key, val], idx) => (
                      <div key={idx}>
                        <dt>{key}</dt>
                        <dd>{String(val)}</dd>
                      </div>
                    ))
                  ) : (
                    <div>
                      <dt>Category</dt>
                      <dd>{product.type}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            {/* Footer */}
            <div className="ft">
              <span>
                {product.primaryCode}
                {product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}
              </span>
              <span>1 / {totalSheets}</span>
            </div>
          </div>
        </section>

        {/* ===== SHEET 2+: 4-Image 2x2 Showcase Grid per A4 Sheet ===== */}
        {galleryGroups.map((group, n) => (
          <section key={n} className="sheet dsheet">
            <div className="in">
              {/* Header */}
              <div className="hd">
                <SheetHeaderBrand />
                <span>{catalogue.title}</span>
              </div>

              {/* 2x2 Grid Showcase (4 items per A4 page, clean left-aligned title without technical specs) */}
              <div className="gallery-spread">
                {group.map((item, cellIdx) => {
                  const variantPrice = formatB2BPrice(item.price, item.currency);

                  return (
                    <div key={cellIdx} className="gallery-card">
                      <div className="gallery-card-media">
                        {item.code && (
                          <div className="series-code-badge">{item.code}</div>
                        )}
                        <FadeInDetailImage
                          src={getOptimizedImageUrl(item.image, 'detail')}
                          width={1200}
                          height={900}
                          loading="eager"
                          decoding="async"
                          alt={`${item.name} - ${item.code}`}
                          role="button"
                          tabIndex={0}
                          aria-label={`View full-size image of ${item.name}`}
                          className="cursor-zoom-in"
                          onClick={() => openImageViewer(item.image, `${item.name} - ${item.code}`)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              openImageViewer(item.image, `${item.name} - ${item.code}`);
                            }
                          }}
                        />
                      </div>

                      <div className="gallery-card-info">
                        <h2>{item.name}</h2>

                        {variantPrice && (
                          <div className="gallery-card-b2b">
                            <span className="k">B2B Price</span>
                            <b>{variantPrice} / sq.ft</b>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="ft">
                <span>
                  {product.primaryCode}
                  {product.seriesCodeRange ? ` (${product.seriesCodeRange})` : ''}
                </span>
                <span>
                  {n + 2} / {totalSheets}
                </span>
              </div>
            </div>
          </section>
        ))}
      </main>
    </div>
  );
};
