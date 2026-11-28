import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  X,
  Star,
  ChevronLeft,
  ChevronRight,
  Zap,
  Columns3,
  ArrowRight,
  Play,
} from "lucide-react";
import {
  getProductUserId,
  ProductWithRating,
} from "../../utils/productUser";

interface ProductDetailsModalProps {
  product: ProductWithRating;
  onClose: () => void;
  onSubmitRating?: (rating: number, message: string) => Promise<void>;
}

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  product,
  onClose,
  onSubmitRating,
}) => {
  const [ratingValue, setRatingValue] = useState(0);
  const [ratingMessage, setRatingMessage] = useState("");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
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
    setRatingValue(0);
    setRatingMessage("");
    setRatingError(null);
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

  const handleSubmit = async () => {
    if (!onSubmitRating) return;
    if (ratingValue < 1 || ratingValue > 5) {
      setRatingError("Please select 1 to 5 stars.");
      return;
    }
    setRatingSubmitting(true);
    setRatingError(null);
    try {
      await onSubmitRating(ratingValue, ratingMessage.trim());
      setRatingValue(0);
      setRatingMessage("");
    } catch {
      setRatingError("Error submitting review. Please try again.");
    } finally {
      setRatingSubmitting(false);
    }
  };

  const nextMedia = () => {
    if (mediaItems.length === 0) return;
    setSelectedMediaIndex((prev) => (prev + 1) % mediaItems.length);
  };

  const prevMedia = () => {
    if (mediaItems.length === 0) return;
    setSelectedMediaIndex((prev) => (prev - 1 + mediaItems.length) % mediaItems.length);
  };

  const currentMedia = mediaItems[selectedMediaIndex];
  const avgRating =
    typeof product.averageRating === "number" ? product.averageRating : 0;
  const ratingCount =
    typeof product.ratingCount === "number" ? product.ratingCount : 0;
  const userId = getProductUserId();
  const hasReviewed = Boolean(product.ratings && product.ratings[userId]);

  const sortedRatings = useMemo(() => {
    if (!product.ratings) return [];
    return Object.values(product.ratings).sort((a, b) => b.timestamp - a.timestamp);
  }, [product.ratings]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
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
                      className={`flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden border-2 transition-all ${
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

              {/* Direct Consultation / Motorised Callout */}
              <div className="border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 bg-neutral-50/70 dark:bg-neutral-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Zap className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                    <strong className="text-neutral-900 dark:text-white">
                      Custom fit &amp; motorisation:
                    </strong>{" "}
                    Available with manual operation or Somfy, Dooya, Wistar, and Novo smart drives.
                  </p>
                </div>
                <Link
                  to="/contact"
                  onClick={onClose}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#062a3d] hover:bg-[#093b56] dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Ask for Estimate</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Details & Reviews Column */}
            <div className="space-y-6">
              {/* Rating Summary */}
              <div className="flex items-center justify-between gap-3 p-4 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl border border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl font-bold text-amber-500">
                    {avgRating.toFixed(1)}
                  </span>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        className={
                          star <= Math.round(avgRating)
                            ? "fill-amber-400 text-amber-400"
                            : "text-neutral-300 dark:text-neutral-600"
                        }
                      />
                    ))}
                  </div>
                </div>
                <span className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400">
                  {ratingCount} review{ratingCount !== 1 ? "s" : ""}
                </span>
              </div>

              {/* Description */}
              <div>
                <h3 className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2">
                  Product Overview
                </h3>
                <p className="text-sm sm:text-base text-neutral-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                  {product.description ||
                    "Custom sized to your exact window dimensions with doorstep measurement and installation across Bengaluru."}
                </p>
              </div>

              {/* Review Submission */}
              {onSubmitRating && (
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-5">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3">
                    {hasReviewed ? "Update Your Review" : "Leave a Review"}
                  </h3>
                  <div className="space-y-3 bg-neutral-50 dark:bg-neutral-800/50 rounded-xl p-4 border border-neutral-200/70 dark:border-neutral-800">
                    <div className="flex gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatingValue(star)}
                          aria-label={`Rate ${star} out of 5 stars`}
                          className="p-0.5 hover:scale-110 transition-transform"
                        >
                          <Star
                            size={24}
                            className={
                              star <= ratingValue
                                ? "fill-amber-400 text-amber-400"
                                : "text-neutral-300 dark:text-neutral-600 hover:text-amber-300"
                            }
                          />
                        </button>
                      ))}
                    </div>

                    <textarea
                      placeholder="Share your feedback (optional)..."
                      rows={2}
                      value={ratingMessage}
                      onChange={(e) => setRatingMessage(e.target.value)}
                      className="w-full text-sm border border-neutral-200 dark:border-neutral-700 rounded-lg p-2.5 resize-none bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#058dd0]"
                    />

                    {ratingError && (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {ratingError}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={handleSubmit}
                      disabled={ratingSubmitting || ratingValue === 0}
                      className="w-full bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 py-2.5 rounded-lg text-sm font-semibold transition-colors disabled:opacity-45"
                    >
                      {ratingSubmitting ? "Submitting..." : hasReviewed ? "Update Review" : "Submit Review"}
                    </button>
                  </div>
                </div>
              )}

              {/* Existing Reviews */}
              {sortedRatings.length > 0 && (
                <div className="border-t border-neutral-200 dark:border-neutral-800 pt-5">
                  <h3 className="text-sm font-semibold text-neutral-900 dark:text-white mb-3">
                    Customer Reviews ({sortedRatings.length})
                  </h3>
                  <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
                    {sortedRatings.map((rating, index) => (
                      <div
                        key={`${rating.userId}-${index}`}
                        className="bg-neutral-50 dark:bg-neutral-800/60 rounded-xl p-3.5 border border-neutral-100 dark:border-neutral-800"
                      >
                        <div className="flex items-center gap-2.5 mb-1.5">
                          <div className="w-7 h-7 rounded-full bg-[#062a3d] dark:bg-sky-500/20 text-white dark:text-sky-300 flex items-center justify-center text-xs font-semibold uppercase shrink-0">
                            {(rating.userId ?? "").startsWith("anon-") ? "A" : "U"}
                          </div>
                          <div className="flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                size={13}
                                className={
                                  star <= rating.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-neutral-300 dark:text-neutral-600"
                                }
                              />
                            ))}
                          </div>
                          <span className="text-xs text-neutral-400 dark:text-neutral-500 ml-auto">
                            {new Date(rating.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        {rating.message && (
                          <p className="text-neutral-700 dark:text-neutral-300 text-xs sm:text-sm leading-relaxed">
                            {rating.message}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailsModal;
