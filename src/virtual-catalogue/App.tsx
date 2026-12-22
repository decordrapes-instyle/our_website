import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Catalogue, Product } from './types/catalogue';
import { getCachedCatalogueSnapshot, getCatalogues, getAllProducts } from './services/rtdb';
import { parseCatalogueRoute, buildCataloguePath } from './utils/routing';
import { IndexPage } from './pages/IndexPage';
import { CataloguePage } from './pages/CataloguePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import Spinner from '../components/common/Spinner';

export const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const initialSnap = useMemo(() => getCachedCatalogueSnapshot(), []);
  const [catalogues, setCatalogues] = useState<Catalogue[]>(() => initialSnap?.catalogues || []);
  const [allProducts, setAllProducts] = useState<Product[]>(() => initialSnap?.products || []);
  const [loading, setLoading] = useState<boolean>(() => !initialSnap);

  const parsedRoute = useMemo(
    () => parseCatalogueRoute(location.pathname, location.hash),
    [location.pathname, location.hash]
  );
  const activeCatalogueSlug = parsedRoute.slug;
  const activeProductCode = parsedRoute.code;

  // Automatically upgrade legacy hash URLs (`#/c/slug`) to clean path URLs (`/catalogue/slug`)
  useEffect(() => {
    if (parsedRoute.isLegacyHash) {
      navigate(buildCataloguePath(parsedRoute.slug, parsedRoute.code), { replace: true });
    }
  }, [parsedRoute.isLegacyHash, parsedRoute.slug, parsedRoute.code, navigate]);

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

  const currentCatalogue = useMemo(() => {
    if (activeCatalogueSlug === 'home') return undefined;
    const lowerSlug = activeCatalogueSlug.toLowerCase();
    return (
      catalogues.find((c) => (c.slug || '').toLowerCase() === lowerSlug) ||
      catalogues.find((c) => (c.id || '').toLowerCase() === lowerSlug)
    );
  }, [catalogues, activeCatalogueSlug]);

  const products = useMemo(() => {
    if (!currentCatalogue || activeCatalogueSlug === 'home') return [];
    return allProducts
      .filter((p) => p.catalogueId === currentCatalogue.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  }, [allProducts, currentCatalogue, activeCatalogueSlug]);

  const navigateTo = useCallback(
    (slug: string, code?: string | null) => {
      const targetPath = buildCataloguePath(slug, code);
      const run = () => {
        navigate(targetPath);
        window.scrollTo(0, 0);
      };

      const doc = document as unknown as { startViewTransition?: (cb: () => void) => void };
      if (doc.startViewTransition) {
        doc.startViewTransition(run);
      } else {
        run();
      }
    },
    [navigate]
  );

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
  }, [activeProductCode, activeCatalogueSlug, navigateTo]);

  const activeProduct = useMemo(() => {
    if (!activeProductCode) return null;
    const lc = activeProductCode.toLowerCase();
    const pool = products.length > 0 ? products : allProducts;
    return (
      pool.find(
        (p) =>
          (p.primaryCode || '').toLowerCase() === lc ||
          (p.id || '').toLowerCase() === lc ||
          p.variants?.some((v) => (v.code || '').toLowerCase() === lc)
      ) ||
      allProducts.find((p) => (p.primaryCode || '').toLowerCase() === lc) ||
      null
    );
  }, [activeProductCode, products, allProducts]);

  return (
    <div id="virtual-catalogue-root" className="min-h-screen">
      <ThemeProvider>
        <ToastProvider>
          {loading ? (
            <Spinner fullScreen text="Loading catalogue..." />
          ) : activeProductCode && activeProduct && currentCatalogue ? (
            <ProductDetailPage
              product={activeProduct}
              catalogue={currentCatalogue}
              onBack={() => navigateTo(currentCatalogue.slug || activeCatalogueSlug, null)}
            />
          ) : activeCatalogueSlug !== 'home' && currentCatalogue ? (
            <CataloguePage
              catalogue={currentCatalogue}
              products={products}
              onOpenDetail={(code) => navigateTo(currentCatalogue.slug || activeCatalogueSlug, code)}
              onGoHome={() => navigateTo('home')}
            />
          ) : (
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
