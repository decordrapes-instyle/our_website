import React, { useState, useEffect, useMemo } from 'react';
import { Catalogue, Product } from './types/catalogue';
import { getCachedCatalogueSnapshot, getCatalogues, getAllProducts } from './services/rtdb';
import { IndexPage } from './pages/IndexPage';
import { CataloguePage } from './pages/CataloguePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import Spinner from '../components/common/Spinner';

export const App: React.FC = () => {
  const initialSnap = useMemo(() => getCachedCatalogueSnapshot(), []);
  const [catalogues, setCatalogues] = useState<Catalogue[]>(() => initialSnap?.catalogues || []);
  const [activeCatalogueSlug, setActiveCatalogueSlug] = useState<string>('home');
  const [activeProductCode, setActiveProductCode] = useState<string | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>(() => initialSnap?.products || []);
  const [loading, setLoading] = useState<boolean>(() => !initialSnap);

  // Hydrate catalogues + products once (cached loads render immediately with zero network wait)
  useEffect(() => {
    if (initialSnap?.isFresh) {
      return;
    }

    let cancelled = false;
    const syncData = async () => {
      try {
        const [cats, allProds] = await Promise.all([
          getCatalogues(true),
          getAllProducts(true),
        ]);
        if (cancelled) return;
        setCatalogues(cats);
        setAllProducts(allProds);
      } catch (err) {
        console.error('Error loading catalogues:', err);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void syncData();
    return () => {
      cancelled = true;
    };
  }, [initialSnap]);

  useEffect(() => {
    if (activeCatalogueSlug !== 'home') {
      document.body.classList.add('catalogue-active');
    } else {
      document.body.classList.remove('catalogue-active');
    }
    return () => {
      document.body.classList.remove('catalogue-active');
    };
  }, [activeCatalogueSlug]);

  // Derive active category's products synchronously from cached allProducts (no re-fetch on switch)
  const currentCatalogue = useMemo(
    () => catalogues.find((c) => c.slug === activeCatalogueSlug),
    [catalogues, activeCatalogueSlug]
  );

  const products = useMemo(() => {
    if (!currentCatalogue || activeCatalogueSlug === 'home') return [];
    return allProducts
      .filter((p) => p.catalogueId === currentCatalogue.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }, [allProducts, currentCatalogue, activeCatalogueSlug]);

  // URL hash sync (#/ or #/c/slug or #/c/slug/p/code)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;

      const detailMatch = hash.match(/^#\/c\/([^/]+)\/p\/(.+)$/);
      if (detailMatch) {
        setActiveCatalogueSlug(detailMatch[1]);
        setActiveProductCode(decodeURIComponent(detailMatch[2]));
        return;
      }

      const catMatch = hash.match(/^#\/c\/([^/]+)$/);
      if (catMatch) {
        setActiveCatalogueSlug(catMatch[1]);
        setActiveProductCode(null);
        return;
      }

      // Default to index
      setActiveCatalogueSlug('home');
      setActiveProductCode(null);
    };

    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('popstate', handleHashChange);

    if (window.location.hash) {
      handleHashChange();
    }

    return () => {
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, []);

  // Navigate using View Transitions API
  const navigateTo = (slug: string, code?: string | null) => {
    const run = () => {
      setActiveCatalogueSlug(slug);
      setActiveProductCode(code || null);
      if (code) {
        window.location.hash = `#/c/${slug}/p/${encodeURIComponent(code)}`;
      } else if (slug !== 'home') {
        window.location.hash = `#/c/${slug}`;
      } else {
        window.location.hash = '#/';
      }
      window.scrollTo(0, 0);
    };

    const doc = document as unknown as { startViewTransition?: (cb: () => void) => void };
    if (doc.startViewTransition) {
      doc.startViewTransition(run);
    } else {
      run();
    }
  };

  // Keyboard navigation (Escape to navigate back/home)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeProductCode) navigateTo(activeCatalogueSlug, null);
        else if (activeCatalogueSlug !== 'home') navigateTo('home');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeProductCode, activeCatalogueSlug]);

  const activeProduct = activeProductCode
    ? allProducts.find(
        (p) =>
          p.primaryCode === activeProductCode ||
          p.variants?.some((v) => v.code === activeProductCode)
      ) || products.find((p) => p.primaryCode === activeProductCode)
    : null;

  return (
    <div id="virtual-catalogue-root" className="min-h-screen">
      <ThemeProvider>
        <ToastProvider>
        {loading ? (
          <Spinner fullScreen text="Loading catalogue..." />
        ) : activeProductCode && activeProduct && currentCatalogue ? (
          /* Route 3: A4 Detail View strictly from inspire.html */
          <ProductDetailPage
            product={activeProduct}
            catalogue={currentCatalogue}
            onBack={() => navigateTo(activeCatalogueSlug, null)}
          />
        ) : activeCatalogueSlug !== 'home' && currentCatalogue ? (
          /* Route 2: Category A4 Virtual Sheets strictly from inspire.html */
          <CataloguePage
            catalogue={currentCatalogue}
            products={products}
            onOpenDetail={(code) => navigateTo(activeCatalogueSlug, code)}
            onGoHome={() => navigateTo('home')}
          />
        ) : (
          /* Route 1: Clean Minimal Index Page (Brand + Category Cards) */
          <div className="flex flex-col min-h-screen bg-gray-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors">
            <IndexPage
              catalogues={catalogues}
              allProducts={allProducts}
              onSelectCatalogue={(slug) => navigateTo(slug)}
              brandName="Decor Drapes Instyle"
            />
          </div>
        )}
      </ToastProvider>
    </ThemeProvider>
    </div>
  );
};

export default App;
