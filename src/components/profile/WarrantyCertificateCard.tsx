import React, { useContext } from "react";
import { ChevronRight } from "lucide-react";
import { ThemeContext } from "../../context/ThemeContext";
import type { WarrantyRecord } from "../../types/warranty";
import {
  formatWarrantyDate,
  getWarrantyStatusSummary,
} from "../../utils/warrantyLookup";

interface WarrantyCertificateCardProps {
  warranty: WarrantyRecord;
  onClick: () => void;
}

/**
 * Minimal, borderless luxury warranty certificate card:
 * displays only our brand name, the registered holder's name,
 * certificate ID, status, and validity date over a soft tactile background.
 */
export const WarrantyCertificateCard: React.FC<
  WarrantyCertificateCardProps
> = ({ warranty, onClick }) => {
  const { resolvedTheme } = useContext(ThemeContext);
  const isDark = resolvedTheme === "dark";
  const status = getWarrantyStatusSummary(warranty);

  const holderName = warranty.customer?.name?.trim() || "Valued Customer";
  const certNo = warranty.warrantyNumber || warranty.orderNumber || "—";
  const hasEnd =
    Boolean(warranty.warranty?.endDate) &&
    !Number.isNaN(new Date(warranty.warranty.endDate).getTime());

  const statusColor =
    status.tone === "active"
      ? isDark
        ? "#34d399"
        : "#059669"
      : status.tone === "soon"
      ? isDark
        ? "#fbbf24"
        : "#b45309"
      : isDark
      ? "#fb7185"
      : "#be123c";

  const statusText =
    status.tone === "expired"
      ? "Expired"
      : status.timeText
      ? `${status.label} · ${status.timeText}`
      : status.label;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex min-h-[196px] w-full flex-col justify-between overflow-hidden rounded-[22px] p-5 text-left transition-all duration-300 hover:-translate-y-0.5 active:scale-[0.99] sm:p-6"
      style={{
        background: isDark
          ? "radial-gradient(circle at 12% 10%, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0) 48%), radial-gradient(circle at 92% 90%, rgba(16,185,129,0.12) 0%, rgba(16,185,129,0) 50%), linear-gradient(140deg, #1d2026 0%, #14161a 55%, #0e1013 100%)"
          : "radial-gradient(circle at 10% 8%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0) 52%), radial-gradient(circle at 90% 92%, rgba(16,185,129,0.09) 0%, rgba(16,185,129,0) 52%), linear-gradient(140deg, #faf9f6 0%, #f1f0eb 56%, #e7eaef 100%)",
        boxShadow: isDark
          ? "0 18px 40px -20px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.08)"
          : "0 14px 34px -18px rgba(15,23,42,0.22), inset 0 1px 0 rgba(255,255,255,0.9)",
        color: isDark ? "#f8fafc" : "#0f172a",
      }}
    >
      {/* Subtle architectural concentric curves */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 200"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-100"
        preserveAspectRatio="xMaxYMax slice"
      >
        <circle
          cx="305"
          cy="190"
          r="120"
          fill="none"
          stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.045)"}
          strokeWidth="1"
        />
        <circle
          cx="305"
          cy="190"
          r="165"
          fill="none"
          stroke={isDark ? "rgba(255,255,255,0.035)" : "rgba(15,23,42,0.03)"}
          strokeWidth="1"
        />
      </svg>

      {/* Soft brand emblem watermark */}
      <img
        src="/logos/instyle-emblem.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 -right-4 h-28 w-28 select-none object-contain transition-transform duration-500 group-hover:scale-105"
        style={{
          opacity: isDark ? 0.065 : 0.05,
          filter: isDark ? "invert(1) grayscale(1)" : "grayscale(1)",
        }}
      />

      {/* Top row: Brand name + quiet status dot */}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src="/logos/instyle-emblem.png"
            alt="Decor Drapes Instyle"
            className="h-5 w-5 shrink-0 object-contain"
            style={{
              filter: isDark ? "invert(1) brightness(1.1)" : "none",
              opacity: isDark ? 0.92 : 0.88,
            }}
          />
          <span
            className="truncate text-[12px] font-semibold tracking-tight"
            style={{ color: isDark ? "#f1f5f9" : "#1e293b" }}
          >
            Decor Drapes Instyle
          </span>
        </div>

        <span
          className="shrink-0 text-[11px] font-semibold tracking-tight"
          style={{ color: statusColor }}
        >
          {statusText}
        </span>
      </div>

      {/* Center: Registered holder name */}
      <div className="relative my-5">
        <p
          className="text-[10px] font-medium uppercase tracking-[0.18em]"
          style={{ color: isDark ? "rgba(203,213,225,0.58)" : "rgba(71,85,105,0.68)" }}
        >
          Registered to
        </p>
        <h3
          className="mt-1 truncate text-xl font-semibold tracking-tight sm:text-[22px]"
          style={{ color: isDark ? "#ffffff" : "#0f172a" }}
        >
          {holderName}
        </h3>
      </div>

      {/* Bottom row: Certificate number + valid till */}
      <div className="relative flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p
            className="font-mono text-xs font-medium tracking-wider"
            style={{ color: isDark ? "rgba(226,232,240,0.78)" : "rgba(30,41,59,0.78)" }}
          >
            {certNo}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="text-right">
            <p
              className="text-[9px] font-medium uppercase tracking-[0.14em]"
              style={{ color: isDark ? "rgba(148,163,184,0.7)" : "rgba(100,116,139,0.8)" }}
            >
              {status.tone === "expired" ? "Ended" : "Valid till"}
            </p>
            <p
              className="text-xs font-semibold tabular-nums"
              style={{ color: isDark ? "#f8fafc" : "#0f172a" }}
            >
              {hasEnd ? formatWarrantyDate(warranty.warranty.endDate) : "Lifetime"}
            </p>
          </div>
          <ChevronRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
            style={{ color: isDark ? "rgba(203,213,225,0.5)" : "rgba(71,85,105,0.45)" }}
          />
        </div>
      </div>
    </button>
  );
};

export default WarrantyCertificateCard;
