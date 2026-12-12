import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Zap,
  Columns3,
  ArrowRight,
  Play,
} from "lucide-react";
import { ProductWithRating } from "../../utils/productUser";

interface ProductDetailsModalProps {
  product: ProductWithRating;
  onClose: () => void;
}

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  product,
  onClose,
}) => {
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [failedMedia, setFailedMedia] = useState<Set<string>>(() => new Set());

  const mediaItems = useMemo(() => {
    const urls = [product.imageUrl, ...(product.images || [])].filter(
      (u): u is string => Boolean(u && u.trim())
    );
    const uniqueImages = Array.from(new Set(urls)).map((url) => ({
      kind: "image" as const,
      url,
    }));
    const list: Array<{ kind: "image" | "video" | "embed"; url: string }> = [
      ...uniqueImages,
    ];
    if (product.video && product.video.trim()) {
      const videoUrl = product.video.trim();
      list.push({
        kind: isDirectVideoFile(videoUrl) ? "video" : "embed",
        url: videoUrl,
      });
    }
    return list;
  }, [product.imageUrl, product.images, product.video]);

  useEffect(() => {
    setSelectedMediaIndex(0);
  }, [product.id]);

  // Escape key & body scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const nextMedia = () => {
    if (mediaItems.length === 0) return;
    setSelectedMediaIndex((prev) => (prev + 1) % mediaItems.length);
  };

  const prevMedia = () => {
    if (mediaItems.length === 0) return;
    setSelectedMediaIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length);
  };

  const currentMedia = mediaItems[selectedMediaIndex];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shrink-0">
          <div className="min-w-0">
            <h2
              id="product-modal-title"
              className="text-xl sm:text-2xl font-bold text-neutral-900 dark:text-white leading-snug"
            >
              {product.name}
            </h2>
            {product.category && (
              <span className="inline-flex items-center mt-1.5 px-2.5 py-0.5 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0373ab] dark:text-[#4db8ee] text-xs font-medium">
                {product.category}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product modal"
            className="p-2 -mr-1 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors shrink-0"
          >
            <X size={22} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-start">
            {/* Gallery Column */}
            <div className="space-y-3">
              <div className="relative bg-neutral-100 dark:bg-neutral-800 rounded-xl overflow-hidden aspect-[4/3] flex items-center justify-center">
                {!currentMedia ||
                (currentMedia.kind === "image" &&
                  failedMedia.has(currentMedia.url)) ? (
                  <div className="flex flex-col items-center justify-center gap-2 text-neutral-400 dark:text-neutral-500 p-6 text-center">
                    <Columns3 className="w-10 h-10 opacity-60" />
                    <span className="text-xs font-medium">
                      Product preview unavailable
                    </span>
                  </div>
                ) : currentMedia.kind === "video" ? (
                  <video
                    controls
                    className="w-full h-full object-contain bg-black"
                    key={currentMedia.url}
                  >
                    <source src={currentMedia.url} type="video/mp4" />
                    Your browser does not support video playback.
                  </video>
                ) : currentMedia.kind === "embed" ? (
                  <iframe
                    src={currentMedia.url}
                    title={`${product.name} video`}
                    className="w-full h-full"
                    allowFullScreen
                  />
                ) : (
                  <img
                    src={currentMedia.url}
                    alt={product.name}
                    className="w-full h-full object-contain"
                    onError={() => {
                      setFailedMedia((prev) => {
                        const next = new Set(prev);
                        next.add(currentMedia.url);
                        return next;
                      });
                    }}
                  />
                )}

                {mediaItems.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={prevMedia}
                      aria-label="Previous media"
                      className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white p-2 rounded-full transition-colors"
                    >
                      <ChevronLeft size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={nextMedia}
                      aria-label="Next media"
                      className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/55 hover:bg-black/75 text-white p-2 rounded-full transition-colors"
                    >
                      <ChevronRight size={18} />
                    </button>
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/60 text-white px-2.5 py-0.5 rounded-full text-xs">
                      {selectedMediaIndex + 1} / {mediaItems.length}
                    </div>
                  </>
                )}
              </div>

              {/* Thumbnail Strip */}
              {mediaItems.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {mediaItems.map((media, index) => (
                    <button
                      key={`${media.url}-${index}`}
                      type="button"
                      onClick={() => setSelectedMediaIndex(index)}
                      aria-label={`Select media ${index + 1}`}
                      className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-colors ${
                        index === selectedMediaIndex
                          ? "border-[#058dd0] dark:border-[#4db8ee]"
                          : "border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600"
                      }`}
                    >
                      {media.kind !== "image" ? (
                        <div className="w-full h-full bg-neutral-200 dark:bg-neutral-700 flex items-center justify-center text-neutral-700 dark:text-neutral-200">
                          <Play className="w-4 h-4 fill-current" />
                        </div>
                      ) : (
                        <img
                          src={media.url}
                          alt={`${product.name} thumbnail ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Product Details Column (no ratings or reviews) */}
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                  Product Overview
                </h3>
                <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                  {product.description ||
                    "Custom manufactured to your exact window dimensions with doorstep measurement and installation across Bengaluru."}
                </p>
              </div>

              {/* Direct Consultation / Motorised Callout */}
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 bg-neutral-50/70 dark:bg-neutral-800/40 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs sm:text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    <strong className="text-neutral-900 dark:text-white">
                      Custom fit &amp; motorisation:
                    </strong>{" "}
                    Available with manual operation or Somfy, Dooya, Wistar, and Novo smart drives.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <Link
                    to="/contact"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#062a3d] hover:bg-[#093b56] dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <span>Ask for Estimate</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    to="/catalogue"
                    onClick={onClose}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap"
                  >
                    <span>Open Virtual Catalogue</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsModal;
