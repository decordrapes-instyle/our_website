import React, { useEffect, useState } from 'react';
import Spinner from '../components/common/Spinner';
import { Link, useLocation } from 'react-router-dom';
import { ref, onValue, runTransaction, set, get, database } from '../config/firebase';
import { BookOpen, ArrowRight } from 'lucide-react';
import MotorizedShowcase from '../components/MotorizedShowcase';
import ProductCard from '../components/product/ProductCard';
import ProductDetailsModal from '../components/product/ProductModal';
import {
  ProductWithRating,
  RatingData,
  getProductUserId,
} from '../utils/productUser';

const Products: React.FC = () => {
  const location = useLocation();
  const [products, setProducts] = useState<ProductWithRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<ProductWithRating | null>(null);

  useEffect(() => {
    if (location.hash === '#motorised' || location.hash === '#motorized') {
      setTimeout(() => {
        document.getElementById('motorised')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [location.hash, loading]);

  // Load products from Firebase RTDB
  useEffect(() => {
    const productsRef = ref(database, 'products');
    const unsub = onValue(
      productsRef,
      (snapshot) => {
        const val = snapshot.val();
        if (!val) {
          setProducts([]);
          setLoading(false);
          return;
        }

        const list: ProductWithRating[] = Object.entries(val).map(([key, p]) => {
          const prod = p as Omit<ProductWithRating, 'id'>;
          const ratingSum = typeof prod.ratingSum === 'number' ? prod.ratingSum : 0;
          const ratingCount = typeof prod.ratingCount === 'number' ? prod.ratingCount : 0;
          const averageRating = ratingCount > 0 ? ratingSum / ratingCount : 0;
          const ratings = prod.ratings || {};

          return {
            ...prod,
            id: key,
            ratingSum,
            ratingCount,
            averageRating,
            ratings,
          };
        });

        setProducts(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const sortedProducts = [...products].sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );

  // Submit Rating via ProductDetailsModal
  const handleSubmitRating = async (ratingValue: number, message: string) => {
    if (!selectedProduct) return;

    const userId = getProductUserId();
    const productId = selectedProduct.id;
    const productRef = ref(database, `products/${productId}`);
    const userRatingRef = ref(database, `products/${productId}/ratings/${userId}`);

    const existingSnap = await get(userRatingRef);
    const prevRating = existingSnap.exists() ? (existingSnap.val().rating as number) : null;

    await runTransaction(productRef, (currentData) => {
      if (!currentData) return currentData;

      let ratingSum = currentData.ratingSum || 0;
      let ratingCount = currentData.ratingCount || 0;

      if (prevRating !== null) {
        ratingSum = ratingSum - prevRating + ratingValue;
      } else {
        ratingSum += ratingValue;
        ratingCount += 1;
      }

      return {
        ...currentData,
        ratingSum,
        ratingCount,
      };
    });

    const ratingData: RatingData = {
      rating: ratingValue,
      message,
      userId,
      timestamp: Date.now(),
    };
    await set(userRatingRef, ratingData);

    const updatedSnap = await get(productRef);
    if (updatedSnap.exists()) {
      const p = updatedSnap.val();
      setSelectedProduct({
        ...selectedProduct,
        ratingSum: p.ratingSum,
        ratingCount: p.ratingCount,
        averageRating: p.ratingCount > 0 ? p.ratingSum / p.ratingCount : 0,
        ratings: p.ratings || {},
      });
    }
  };

  if (loading) {
    return <Spinner fullScreen text="Loading products..." />;
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 py-6 sm:py-10 px-4 max-w-7xl mx-auto transition-colors space-y-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl sm:text-4xl font-bold text-neutral-900 dark:text-white font-display">
          Our Products
        </h1>
        <p className="text-sm sm:text-base text-neutral-500 dark:text-neutral-400">
          Browse our full collection of blinds, Venetian slats, curtains, mosquito mesh, and motorised systems.
        </p>
      </header>

      {/* Product Grid */}
      <section>
        {sortedProducts.length === 0 ? (
          <div className="text-center py-14 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800">
            <p className="text-neutral-600 dark:text-neutral-400 text-lg">No products found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
            {sortedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onViewDetails={() => setSelectedProduct(product)}
                className="w-full"
                actionLabel="View & Rate"
              />
            ))}
          </div>
        )}
      </section>

      {/* Dedicated Motorised Solutions & Motor Brands Section */}
      <MotorizedShowcase />

      {/* Virtual Catalogue Banner CTA */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-950 text-white p-6 sm:p-8 shadow-xl border border-neutral-700/60">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold tracking-wide text-neutral-200 border border-white/15">
              <span>UPCOMING</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-display">
              Our Virtual Digital Catalogue
            </h2>
            <p className="text-neutral-300 text-sm sm:text-base leading-relaxed">
              Experience our curated blinds and drapery collections in interactive A4 presentation sheets. View high-resolution swatches, exact technical specifications, series code ranges, and download instant PDFs.
            </p>
            <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-xs sm:text-sm text-neutral-300 pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                Virtual A4 Sheets
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                High-Res Swatches
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                One-Click PDF Export
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto flex-shrink-0">
            <Link
              to="/catalogue"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-white text-neutral-900 font-bold hover:bg-neutral-100 hover:shadow-lg hover:scale-105 active:scale-95 transition-all text-sm group"
            >
              <BookOpen className="w-4 h-4 text-neutral-900" />
              <span>Virtual Catalogue</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      {/* Unified Product Details & Reviews Modal */}
      {selectedProduct && (
        <ProductDetailsModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onSubmitRating={handleSubmitRating}
        />
      )}
    </div>
  );
};

export default Products;
