import React, { useEffect, useState } from 'react';
import Spinner from '../components/common/Spinner';
import { Link, useLocation } from 'react-router-dom';
import { ref, onValue, database } from '../config/firebase';
import { BookOpen, ArrowRight } from 'lucide-react';
import MotorizedShowcase from '../components/MotorizedShowcase';
import ProductCard from '../components/product/ProductCard';
import ProductDetailsModal from '../components/product/ProductModal';
import { ProductWithRating } from '../utils/productUser';
import { getStudioProductImage } from '../utils/studioProductImages';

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

  // Fetch products from Firebase RTDB for now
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
          return {
            ...prod,
            id: key,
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

  if (loading) {
    return <Spinner fullScreen text="Loading products..." />;
  }

  return (
    <div className="min-h-screen bg-white dark:bg-neutral-950 py-8 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto transition-colors space-y-12">
      <header className="max-w-2xl space-y-2">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
          Manufactured in Bengaluru
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-neutral-900 dark:text-white font-display tracking-tight">
          Our Products
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Explore custom blinds, Venetian slats, curtains, mosquito mesh, and motorised systems crafted for homes and commercial spaces.
        </p>
      </header>

      {/* Still Product Cards Grid */}
      <section>
        {sortedProducts.length === 0 ? (
          <div className="text-center py-14 rounded-2xl border border-dashed border-neutral-300 dark:border-neutral-800">
            <p className="text-neutral-600 dark:text-neutral-400 text-base">
              No products found.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 sm:gap-6">
            {sortedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={{
                  ...product,
                  imageUrl: getStudioProductImage(product),
                  images: [],
                }}
                onViewDetails={() => setSelectedProduct(product)}
                className="w-full"
                actionLabel="View Details"
              />
            ))}
          </div>
        )}
      </section>

      {/* Dedicated Motorised Solutions & Motor Brands Section */}
      <MotorizedShowcase />

      {/* Virtual Catalogue Banner CTA */}
      <section className="rounded-2xl bg-neutral-900 dark:bg-neutral-900 text-white p-6 sm:p-8 border border-neutral-800">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/10 text-[11px] font-mono uppercase tracking-wider text-amber-300 border border-white/15">
              Virtual Catalogue
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white font-display">
              Explore Digital A4 Series Sheets
            </h2>
            <p className="text-neutral-300 text-sm sm:text-base leading-relaxed">
              Browse curated blinds and drapery collections in clean A4 presentation sheets with series codes, technical specifications, and instant PDF download.
            </p>
          </div>

          <div className="flex items-center w-full sm:w-auto flex-shrink-0">
            <Link
              to="/catalogue"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-neutral-900 font-semibold hover:bg-neutral-100 transition-colors text-sm"
            >
              <BookOpen className="w-4 h-4 text-neutral-900" />
              <span>Open Virtual Catalogue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Product Details Modal */}
      {selectedProduct && (
        <ProductDetailsModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
};

export default Products;
