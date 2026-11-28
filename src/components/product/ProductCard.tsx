import React, { useState, useEffect, useMemo } from "react";
import { ChevronLeft, ChevronRight, Columns3, Star } from "lucide-react";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    description?: string;
    category?: string;
    imageUrl?: string;
    images?: string[];
    averageRating?: number;
    ratingCount?: number;
  };
  onViewDetails: () => void;
  className?: string;
  showDescription?: boolean;
  actionLabel?: string;
}

export default function ProductCard({
  product,
  onViewDetails,
  className = "w-64 sm:w-72",
  showDescription = true,
  actionLabel = "View details",
}: ProductCardProps) {
  const allImages = useMemo(() => {
    const raw = [product.imageUrl, ...(product.images || [])].filter(
      (u): u is string => Boolean(u && u.trim())
    );
    return Array.from(new Set(raw));
  }, [product.imageUrl, product.images]);

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setCurrentImageIndex(0);
  }, [product.id]);

  useEffect(() => {
    if (allImages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [allImages.length]);

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev + 1) % allImages.length);
  };

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentImageIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
  };

  const activeUrl = allImages[currentImageIndex];
  const isImageBroken = !activeUrl || failedImages.has(activeUrl);
  const avgRating =
    typeof product.averageRating === "number" ? product.averageRating : 0;
  const ratingCount =
    typeof product.ratingCount === "number" ? product.ratingCount : 0;

  return (
    <article
      className={`group cursor-pointer bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col overflow-hidden ${className}`}
      onClick={onViewDetails}
      role="button"
      tabIndex={0}
      aria-label={`Open details for ${product.name}`}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onViewDetails();
        }
      }}
    >
      {/* Image Frame */}
      <div className="w-full aspect-[4/3] overflow-hidden relative bg-neutral-100 dark:bg-neutral-800">
        {isImageBroken ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-neutral-400 dark:text-neutral-500 bg-gradient-to-br from-neutral-100 to-neutral-200/70 dark:from-neutral-800 dark:to-neutral-900 px-3 text-center">
            <Columns3 className="w-7 h-7 opacity-60" />
            <span className="text-[11px] font-medium truncate max-w-full">
              {product.name}
            </span>
          </div>
        ) : (
          <img
            src={activeUrl}
            alt={product.name}
            className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
            decoding="async"
            onError={() => {
              setFailedImages((prev) => {
                const next = new Set(prev);
                next.add(activeUrl);
                return next;
              });
            }}
          />
        )}

        {product.category && (
          <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider bg-white/90 dark:bg-neutral-900/90 text-neutral-800 dark:text-neutral-200 backdrop-blur-sm border border-neutral-200/60 dark:border-neutral-700/60">
            {product.category}
          </span>
        )}

        {/* Dots Indicator */}
        {allImages.length > 1 && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex gap-1.5 z-10 px-2 py-1 rounded-full bg-black/35 backdrop-blur-xs">
            {allImages.map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === currentImageIndex
                    ? "w-4 bg-white"
                    : "w-1.5 bg-white/50"
                }`}
              />
            ))}
          </div>
        )}

        {/* Navigation Chevrons */}
        {allImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevImage}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-neutral-900/90 hover:bg-white dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 rounded-full p-1.5 shadow-sm z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextImage}
              aria-label="Next image"
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 dark:bg-neutral-900/90 hover:bg-white dark:hover:bg-neutral-800 text-neutral-800 dark:text-neutral-100 rounded-full p-1.5 shadow-sm z-10 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Content */}
      <div className="p-3.5 sm:p-4 flex flex-col flex-1">
        <h3 className="font-semibold text-sm sm:text-base text-neutral-900 dark:text-white line-clamp-2 leading-snug">
          {product.name}
        </h3>

        {showDescription && product.description && (
          <p className="mt-1.5 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 line-clamp-2 leading-relaxed">
            {product.description}
          </p>
        )}

        <div className="mt-auto pt-3 mt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 text-xs text-neutral-600 dark:text-neutral-400">
            <Star
              className={`w-3.5 h-3.5 ${
                ratingCount > 0
                  ? "fill-amber-400 text-amber-400"
                  : "text-neutral-300 dark:text-neutral-600"
              }`}
            />
            <span className="font-medium text-neutral-800 dark:text-neutral-200">
              {ratingCount > 0 ? avgRating.toFixed(1) : "New"}
            </span>
            {ratingCount > 0 && <span>({ratingCount})</span>}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails();
            }}
            className="text-xs font-semibold text-[#0373ab] dark:text-[#4db8ee] hover:underline whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        </div>
      </div>
    </article>
  );
}
