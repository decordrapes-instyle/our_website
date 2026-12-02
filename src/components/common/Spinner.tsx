import React from "react";

export interface SpinnerProps {
  fullScreen?: boolean;
  text?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const BRAND_LOGO_URL =
  "https://res.cloudinary.com/dmiwq3l2s/image/upload/w_96,h_96,c_fit,f_auto,q_auto/v1764768203/vfw82jmca7zl5p86czhy.png";

export const BrandLoader: React.FC<SpinnerProps> = ({
  fullScreen = true,
  text = "Loading...",
  size = "md",
  className = "",
}) => {
  const logoDimensions =
    size === "sm"
      ? "w-8 h-8"
      : size === "lg"
      ? "w-16 h-16"
      : "w-12 h-12";

  const textSize =
    size === "sm"
      ? "text-xs"
      : size === "lg"
      ? "text-base"
      : "text-sm";

  const content = (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <style>{`
        @keyframes dd-logo-draw {
          0% {
            clip-path: inset(0 100% 0 0);
            opacity: 0.7;
          }
          58% {
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
          82% {
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
          100% {
            clip-path: inset(0 0% 0 100%);
            opacity: 0.5;
          }
        }
        .dd-logo-draw {
          animation: dd-logo-draw 1.8s cubic-bezier(0.25, 0.8, 0.25, 1) infinite;
          will-change: clip-path, opacity;
        }
        @media (prefers-reduced-motion: reduce) {
          .dd-logo-draw {
            animation: none !important;
            clip-path: inset(0 0% 0 0) !important;
            opacity: 1 !important;
          }
        }
      `}</style>

      {/* Actual Navbar Brand Logo with smooth stroke-reveal (no ring, no zoom, ~2KB) */}
      <div className={`relative ${logoDimensions} select-none`}>
        <img
          src={BRAND_LOGO_URL}
          alt=""
          aria-hidden="true"
          decoding="async"
          className="w-full h-full object-contain opacity-15"
        />
        <img
          src={BRAND_LOGO_URL}
          alt="Decor Drapes Instyle"
          decoding="async"
          className="absolute inset-0 w-full h-full object-contain dd-logo-draw"
        />
      </div>

      {/* Loading Text */}
      {text && (
        <p className={`font-display font-medium tracking-wider ${textSize} text-neutral-600 dark:text-neutral-300 select-none`}>
          {text}
        </p>
      )}
    </div>
  );

  if (!fullScreen) {
    return content;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/95 dark:bg-neutral-950/95 transition-colors">
      {content}
    </div>
  );
};

export default BrandLoader;
