import React, { useEffect, useState, useCallback } from "react";
import TestimonialForm from "./testimonials/TestimonialForm";
import Spinner from "./common/Spinner";
import { Review, ReviewsProps } from "../types";
import { BadgeCheckIcon } from "lucide-react";

interface GoogleWidgetReview extends Omit<Review, "id" | "source"> {
  reviewId: string;
}

const Reviews: React.FC<ReviewsProps> = ({ localReviews, isEmbedded = false }) => {
  const [googleReviews, setGoogleReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedReplies, setExpandedReplies] = useState<{
    [key: string]: boolean;
  }>({});
  const [expandedReviews, setExpandedReviews] = useState<{
    [key: string]: boolean;
  }>({});
  const [averageRating, setAverageRating] = useState<number>(0);
  const [displayCount, setDisplayCount] = useState(6);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [showReviewOptions, setShowReviewOptions] = useState(false);
  const [showTestimonialForm, setShowTestimonialForm] = useState(false);
  const businessAuthor = {
    name: "Aditya Shah",
    image:
      "https://lh3.googleusercontent.com/a/ACg8ocJYuOB--Gmc-R1OuACVtr6cHQ_ggylyhoKEAkECBub9t1t5KUOUow=s96-c",
  };

  useEffect(() => {
    const fetchGoogleReviews = async () => {
      try {
        const res = await fetch(
          `https://featurable.com/api/v1/widgets/82cc168d-94d6-442f-8cd1-ef333bd410f6`
        );
        const data = await res.json();
        const googleReviewsData: Review[] = (data.reviews || []).map(
          (review: GoogleWidgetReview) => ({
            ...review,
            id: review.reviewId,
            source: "google" as const,
          })
        );
        setGoogleReviews(googleReviewsData);
        const allReviews = [
          ...googleReviewsData,
          ...formatLocalReviews(localReviews),
        ];
        if (allReviews.length) {
          const avg =
            allReviews.reduce((sum, r) => sum + r.starRating, 0) /
            allReviews.length;
          setAverageRating(Number(avg.toFixed(1)));
        }
      } catch (err) {
        console.error("Error fetching Google reviews:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchGoogleReviews();
  }, [localReviews]);

  const formatLocalReviews = (
    reviews: ReviewsProps["localReviews"]
  ): Review[] => {
    return reviews.map((review) => ({
      id: review.id,
      starRating: review.rating,
      comment: review.content,
      createTime: review.createdAt,
      source: "website" as const,
      title: review.title,
      userName: review.userName,
      userImage: review.userImage,
      reviewer: {
        displayName: review.userName,
        profilePhotoUrl: review.userImage,
      },
    }));
  };

  const allReviews = [
    ...googleReviews,
    ...formatLocalReviews(localReviews),
  ].sort(
    (a, b) =>
      new Date(b.createTime).getTime() - new Date(a.createTime).getTime()
  );

  const toggleReply = useCallback((id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedReplies((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const toggleReviewExpansion = useCallback(
    (id: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setExpandedReviews((prev) => ({ ...prev, [id]: !prev[id] }));
    },
    []
  );

  const loadMore = useCallback(() => {
    setIsLoadingMore(true);
    setTimeout(() => {
      setDisplayCount((prev) => prev + 6);
      setIsLoadingMore(false);
    }, 600);
  }, []);

  const loadLess = useCallback(() => {
    setDisplayCount(6);
    document
      .getElementById("reviews-section")
      ?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const shouldTruncate = (text: string) => text.length > 120;

  if (loading) {
    return isEmbedded ? (
      <div className="w-full min-h-[220px] flex items-center justify-center py-12">
        <Spinner fullScreen={false} text="Loading reviews..." />
      </div>
    ) : (
      <Spinner fullScreen text="Loading reviews..." />
    );
  }

  const displayedReviews = allReviews.slice(0, displayCount);
  const hasMore = displayCount < allReviews.length;
  const showLoadLess = displayCount > 6;

  return (
    <div className={isEmbedded ? "w-full" : "max-w-7xl mx-auto py-12 px-4"} id="reviews-section">
      {/* Google Badge with Stats */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-neutral-50 dark:bg-neutral-900 p-4 sm:p-6 rounded-2xl shadow-sm mb-8 sm:mb-10 border border-neutral-200/70 dark:border-neutral-800">
        {/* Left: Rating */}
        <div className="flex flex-row items-center gap-3.5 sm:gap-4 w-full sm:w-auto">
          <div className="flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 bg-neutral-100 dark:bg-neutral-800 rounded-xl shadow-sm shrink-0">
            <svg className="w-7 h-7 sm:w-10 sm:h-10" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-2xl sm:text-3xl font-bold text-neutral-800 dark:text-neutral-100">
              {averageRating} out of 5
            </div>

            <div className="flex gap-1 mt-1">
              {Array.from({ length: 5 }, (_, i) => (
                <svg
                  key={i}
                  className={`w-4 h-4 sm:w-6 sm:h-6 ${
                    i < Math.floor(averageRating)
                      ? "text-yellow-400"
                      : "text-neutral-300 dark:text-neutral-600"
                  }`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>

            <div className="text-neutral-600 dark:text-neutral-400 mt-1 text-xs sm:text-sm">
              Based on {allReviews.length} reviews
            </div>
          </div>
        </div>

        {/* Right: Buttons */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 w-full sm:w-auto items-center">
          <div className="flex flex-row gap-2.5 sm:gap-3 w-full sm:w-auto justify-stretch sm:justify-center">
            {/* Google Review */}
            <a
              href="https://search.google.com/local/writereview?placeid=ChIJ81gT5P0VrjsRin99GBddcFE"
              target="_blank"
              rel="noopener noreferrer"
              className="
                flex-1 sm:flex-initial flex items-center justify-center gap-2
                px-4 sm:px-5 py-2.5 sm:py-3
                rounded-full
                text-xs sm:text-sm font-medium
                whitespace-nowrap
                bg-neutral-100 dark:bg-neutral-800
                text-neutral-800 dark:text-neutral-100
                border border-neutral-300 dark:border-neutral-600
                transition-all duration-300
                hover:shadow-md
              "
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 16l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-8 8z"
                />
              </svg>

              <span className="hidden sm:inline">Write on Google</span>
              <span className="sm:hidden">Google Review</span>
            </a>

            {/* Website Review */}
            <button
              onClick={() => setShowReviewOptions(true)}
              className="
                flex-1 sm:flex-initial flex items-center justify-center gap-2
                px-4 sm:px-5 py-2.5 sm:py-3
                rounded-full
                text-xs sm:text-sm font-medium
                whitespace-nowrap
                bg-neutral-800 dark:bg-neutral-200
                text-neutral-100 dark:text-neutral-900
                transition-all duration-300
                hover:bg-neutral-700 dark:hover:bg-neutral-300
              "
            >
              <svg
                className="w-4 h-4 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.0 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                />
              </svg>

              <span className="hidden sm:inline">Write a Review</span>
              <span className="sm:hidden">Review Here</span>
            </button>
          </div>
        </div>
      </div>

      {showReviewOptions && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn"
          onClick={() => setShowReviewOptions(false)}
        >
          <div
            className="bg-neutral-50 dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full shadow-2xl transition-all animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-bold text-neutral-800 dark:text-neutral-100 mb-4">
              How would you like to review?
            </h3>

            <div className="space-y-4">
              {/* Google Review Link */}
              <a
                href="https://search.google.com/local/writereview?placeid=ChIJ81gT5P0VrjsRin99GBddcFE"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-4 p-4 border border-neutral-300 dark:border-neutral-700 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-700 rounded-lg flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-neutral-800 dark:text-neutral-200"
                    viewBox="0 0 24 24"
                  >
                    <path
                      fill="currentColor"
                      d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 16l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-8 8z"
                    />
                  </svg>
                </div>
                <div>
                  <div className="font-medium text-neutral-900 dark:text-neutral-100">
                    Write on Google
                  </div>
                  <div className="text-sm text-neutral-600 dark:text-neutral-400">
                    Share your experience publicly on Google
                  </div>
                </div>
              </a>

              {/* Website Review Button */}
              <button
                onClick={() => {
                  setShowReviewOptions(false);
                  setShowTestimonialForm(true);
                }}
                className="flex items-center gap-4 p-4 border border-neutral-300 dark:border-neutral-700 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors w-full text-left"
              >
                <div className="w-10 h-10 bg-neutral-100 dark:bg-neutral-700 rounded-lg flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-neutral-800 dark:text-neutral-200"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                    />
                  </svg>
                </div>
                <div>
                  <div className="font-medium text-neutral-900 dark:text-neutral-100">
                    Submit on our website
                  </div>
                  <div className="text-sm text-neutral-600 dark:text-neutral-400">
                    Share your feedback directly with us
                  </div>
                </div>
              </button>
            </div>

            {/* Cancel Button */}
            <button
              onClick={() => setShowReviewOptions(false)}
              className="mt-6 text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {showTestimonialForm && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fadeIn"
          onClick={() => setShowTestimonialForm(false)}
        >
          <div
            className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-md w-full shadow-2xl transition-all animate-pop-in"
            onClick={(e) => e.stopPropagation()}
          >
            <TestimonialForm
              isOpen={showTestimonialForm}
              onClose={() => setShowTestimonialForm(false)}
            />
          </div>
        </div>
      )}

      {/* Multi-column Masonry Grid: Always 2 columns on mobile, scaling up on tablet/desktop */}
      <div className="columns-2 md:columns-3 xl:columns-4 gap-3 sm:gap-5 lg:gap-6">
        {displayedReviews.map((review) => (
          <div
            key={review.id}
            className="break-inside-avoid bg-neutral-50 dark:bg-neutral-900 rounded-xl sm:rounded-2xl shadow-sm p-3.5 sm:p-5 lg:p-6 mb-3 sm:mb-5 lg:mb-6 border border-neutral-200 dark:border-neutral-700 hover:shadow-md transition-all duration-300 overflow-hidden"
          >
            {/* Review Source Badge */}
            <div className="flex justify-between items-start mb-2.5 sm:mb-4">
              <div
                className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs font-medium px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700"
              >
                {review.source === "google" ? (
                  <>
                    <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      />
                    </svg>
                    <span>Google</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                      />
                    </svg>
                    <span>Website</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3.5 mb-2.5 sm:mb-4 min-w-0">
              <div className="relative shrink-0">
                {review.reviewer.profilePhotoUrl ? (
                  <img
                    src={review.reviewer.profilePhotoUrl}
                    alt={review.reviewer.displayName}
                    className="w-8 h-8 sm:w-11 sm:h-11 rounded-full object-cover shadow-sm"
                  />
                ) : (
                  <div className="w-8 h-8 sm:w-11 sm:h-11 rounded-full bg-gradient-to-r from-blue-400 to-indigo-500 flex items-center justify-center shadow-sm">
                    <span className="text-white text-xs sm:text-base font-semibold">
                      {review.reviewer.displayName.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                {review.source === "google" && (
                  <div className="absolute -bottom-0.5 -right-0.5 sm:-bottom-1 sm:-right-1 bg-white dark:bg-blue-600 rounded-full p-0.5 shadow-sm">
                    <BadgeCheckIcon className="w-3 h-3 sm:w-4 sm:h-4 text-blue-600 dark:text-white" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-xs sm:text-sm lg:text-base text-gray-800 dark:text-white truncate">
                  {review.reviewer.displayName}
                </p>
                <p className="text-gray-500 dark:text-gray-400 text-[11px] sm:text-xs lg:text-sm truncate">
                  {new Date(review.createTime).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>
            </div>

            <div className="flex gap-0.5 sm:gap-1 mb-2 sm:mb-4">
              {Array.from({ length: 5 }, (_, i) => (
                <svg
                  key={i}
                  className={`w-3.5 h-3.5 sm:w-5 sm:h-5 ${
                    i < review.starRating
                      ? "text-yellow-400"
                      : "text-gray-300 dark:text-gray-600"
                  }`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>

            {review.title && (
              <h4 className="font-semibold text-sm sm:text-base lg:text-lg mb-1.5 sm:mb-2 text-gray-900 dark:text-white leading-snug">
                {review.title}
              </h4>
            )}

            <div className="mb-2 sm:mb-4">
              <p className="text-xs sm:text-sm lg:text-base text-gray-700 dark:text-gray-300 leading-relaxed break-words">
                {expandedReviews[review.id]
                  ? review.comment
                  : shouldTruncate(review.comment)
                  ? `${review.comment.substring(0, 120)}...`
                  : review.comment}
              </p>
              {shouldTruncate(review.comment) && (
                <button
                  onClick={(e) => toggleReviewExpansion(review.id, e)}
                  className="mt-1 text-blue-600 dark:text-blue-400 text-xs sm:text-sm font-semibold inline-flex items-center gap-1 hover:text-blue-800 dark:hover:text-blue-300 hover:underline underline-offset-4 transition-colors duration-200"
                >
                  {expandedReviews[review.id] ? "Show less" : "Read more"}
                </button>
              )}
            </div>

            {review.reviewReply?.comment && (
              <div className="pt-2.5 sm:pt-3 border-t border-gray-100 dark:border-gray-700">
                <button
                  onClick={(e) => toggleReply(review.id, e)}
                  className="flex items-center text-xs sm:text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium transition-colors"
                >
                  {expandedReplies[review.id]
                    ? "Hide response"
                    : "View response"}
                  <svg
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ml-1 transition-transform duration-300 ${
                      expandedReplies[review.id] ? "rotate-180" : "rotate-0"
                    }`}
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </button>
              </div>
            )}

            {review.reviewReply?.comment && expandedReplies[review.id] && (
              <div className="bg-neutral-100 dark:bg-neutral-800 p-2.5 sm:p-4 rounded-lg sm:rounded-xl mt-2.5 sm:mt-4 border border-neutral-200 dark:border-neutral-700 animate-fadeIn">
                <div className="flex items-start gap-2 sm:gap-3">
                  <img
                    src={businessAuthor.image}
                    alt={businessAuthor.name}
                    className="w-6 h-6 sm:w-8 sm:h-8 rounded-full object-cover mt-0.5 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <p className="text-neutral-900 dark:text-neutral-100 font-medium text-xs sm:text-sm truncate">
                        {businessAuthor.name}
                      </p>
                      <span className="text-[10px] sm:text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-200 dark:bg-neutral-700 px-1.5 sm:px-2 py-0.5 rounded-full">
                        Owner
                      </span>
                    </div>
                    <p className="text-neutral-800 dark:text-neutral-200 text-xs sm:text-sm mt-1 leading-relaxed break-words">
                      {review.reviewReply.comment}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-center mt-8 gap-4">
        {hasMore && (
          <button
            onClick={loadMore}
            className="
              bg-neutral-50 dark:bg-neutral-800
              text-neutral-900 dark:text-neutral-100
              border border-neutral-200 dark:border-neutral-700
              px-6 py-3
              rounded-full
              font-medium
              whitespace-nowrap
              flex items-center gap-2
              hover:bg-neutral-100 dark:hover:bg-neutral-700
              hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200
            "
            disabled={isLoadingMore}
          >
            {isLoadingMore ? (
              <>
                <svg
                  className="animate-spin h-5 w-5 text-neutral-900 dark:text-neutral-100"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                    fill="none"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Loading...
              </>
            ) : (
              <>
                More
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </>
            )}
          </button>
        )}

        {showLoadLess && (
          <button
            onClick={loadLess}
            className="
              bg-neutral-100 dark:bg-neutral-700
              text-neutral-800 dark:text-neutral-200
              px-6 py-3
              rounded-full
              font-medium
              whitespace-nowrap
              flex items-center gap-2
              hover:bg-neutral-200 dark:hover:bg-neutral-600
              hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200
            "
          >
            Less
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 15l7-7 7 7"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

export default Reviews;
