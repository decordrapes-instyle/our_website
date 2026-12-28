import React, { useId } from "react";

interface PageDoodleBackdropProps {
  /** Enable gentle breathing breeze motion (used on main Hero & Catalogue hero). */
  animate?: boolean;
  /** Keep a soft radial veil over the center so foreground text stays crisp. */
  softCenter?: boolean;
  /** Overall ink intensity. */
  intensity?: "normal" | "soft";
  /** Fade mode: "hero" dissolves down, "both" dissolves top & bottom, "none" fills edge-to-edge (e.g. behind A4 sheets). */
  fade?: "hero" | "both" | "none";
  className?: string;
}

/**
 * Dense, monochrome architectural line-art wallpaper featuring realistic window
 * treatments (ripple-fold drapes, pinch-pleat curtains, roller, zebra, wooden
 * Venetian, Roman, vertical, honeycomb, skylight & monsoon zip blinds,
 * pleated & sliding mosquito mesh, tubular motor, RF remote, curved track,
 * ceiling cove pelmet & interior sketches). Pure currentColor, zero gradients.
 */
export const PageDoodleBackdrop: React.FC<PageDoodleBackdropProps> = ({
  animate = false,
  softCenter = true,
  intensity = "normal",
  fade = "hero",
  className = "",
}) => {
  const rawId = useId();
  const patternId = `dd-arch-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const verticalMask =
    fade === "none"
      ? undefined
      : fade === "both"
      ? "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.68) 12%, rgba(0,0,0,1) 26%, rgba(0,0,0,1) 66%, rgba(0,0,0,0.52) 81%, rgba(0,0,0,0.16) 92%, transparent 100%)"
      : "linear-gradient(to bottom, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.98) 48%, rgba(0,0,0,0.68) 68%, rgba(0,0,0,0.26) 84%, rgba(0,0,0,0.06) 93%, transparent 100%)";

  const horizontalMask =
    fade === "none"
      ? undefined
      : "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.9) 4%, #000 10%, #000 90%, rgba(0,0,0,0.9) 96%, transparent 100%)";

  const inkClass =
    intensity === "soft"
      ? "text-neutral-900/[0.075] dark:text-white/[0.065]"
      : "text-neutral-900/[0.105] dark:text-white/[0.09]";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
      style={
        verticalMask
          ? { maskImage: verticalMask, WebkitMaskImage: verticalMask }
          : undefined
      }
    >
      <style>{`
        @keyframes dd-doodle-breeze {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(0, -7px, 0); }
        }
        .dd-doodle-breeze {
          animation: dd-doodle-breeze 22s ease-in-out infinite;
          will-change: transform;
        }
        @media (prefers-reduced-motion: reduce) {
          .dd-doodle-breeze { animation: none !important; }
        }
      `}</style>

      <div
        className="absolute inset-0"
        style={
          horizontalMask
            ? { maskImage: horizontalMask, WebkitMaskImage: horizontalMask }
            : undefined
        }
      >
        <div className={`absolute -inset-6 ${inkClass}`}>
          <svg
            className={`h-full w-full ${animate ? "dd-doodle-breeze" : ""}`}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern
                id={patternId}
                width="480"
                height="480"
                patternUnits="userSpaceOnUse"
              >
                <g
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  {/* 1. [XL] Floor-to-ceiling Ripple-Fold Sheer + Blackout Double Drape */}
                  <g transform="translate(8 6) rotate(-2 48 44) scale(1.06)">
                    {/* Recessed double track */}
                    <rect x="2" y="2" width="84" height="5" rx="1" strokeWidth="1.35" />
                    <line x1="2" y1="5" x2="86" y2="5" opacity="0.45" />
                    {/* Runner gliders */}
                    <path d="M10 7 V10 M20 7 V10 M30 7 V10 M40 7 V10 M50 7 V10 M60 7 V10 M70 7 V10 M80 7 V10" opacity="0.5" />
                    {/* Back sheer voile wave panel (center) */}
                    <path d="M27 10 Q32 7 37 10 Q42 13 47 10 Q52 7 57 10 L59 74 Q52 76 47 74 Q42 72 37 74 Q32 76 26 74 Z" opacity="0.45" />
                    <path d="M35 10 V74 M43 10 V74 M51 10 V74" opacity="0.28" />
                    {/* Left heavy blackout ripple-fold drape */}
                    <path d="M4 10 Q9 7 14 10 Q19 13 24 10 Q28 8 30 10 L31 76 Q25 78 20 76 Q14 73 9 76 Q6 77 3 75 Z" fill="currentColor" fillOpacity="0.045" />
                    <path d="M10 9 C11 30 9 54 10 75" opacity="0.52" />
                    <path d="M17 11 C18 32 16 54 17 75" opacity="0.34" />
                    <path d="M24 10 C25 30 23 54 24 76" opacity="0.52" />
                    {/* Right heavy blackout ripple-fold drape */}
                    <path d="M58 10 Q63 7 68 10 Q73 13 78 10 Q82 8 84 10 L85 75 Q80 77 75 76 Q69 73 64 76 Q59 78 57 76 Z" fill="currentColor" fillOpacity="0.045" />
                    <path d="M64 10 C65 30 63 54 64 76" opacity="0.52" />
                    <path d="M71 11 C72 32 70 54 71 75" opacity="0.34" />
                    <path d="M78 9 C79 30 77 54 78 75" opacity="0.52" />
                    {/* Floor baseboard shadow */}
                    <line x1="0" y1="77" x2="88" y2="77" strokeWidth="1.4" opacity="0.7" />
                  </g>

                  {/* 2. [SM] Somfy-style Tubular Smart Motor w/ Crown & Drive Wheel */}
                  <g transform="translate(116 20) rotate(11 36 16) scale(0.9)">
                    {/* Mounting head w/ limit pin screws */}
                    <rect x="2" y="10" width="9" height="16" rx="1.5" strokeWidth="1.35" />
                    <circle cx="6.5" cy="14" r="1.1" fill="currentColor" opacity="0.6" />
                    <circle cx="6.5" cy="22" r="1.1" fill="currentColor" opacity="0.6" />
                    {/* Ribbed cylindrical motor body */}
                    <rect x="11" y="12" width="44" height="12" rx="1.5" />
                    <path d="M18 12 V24 M23 12 V24 M40 12 V24 M46 12 V24 M50 12 V24" opacity="0.45" />
                    <line x1="11" y1="18" x2="55" y2="18" opacity="0.24" />
                    {/* Crown adapter */}
                    <rect x="55" y="10.5" width="4.5" height="15" rx="1" />
                    {/* Knurled drive wheel */}
                    <rect x="61" y="11.5" width="6" height="13" rx="1" />
                    <path d="M62.5 11.5 V24.5 M65 11.5 V24.5" opacity="0.55" />
                    {/* Exit power cable + antenna */}
                    <path d="M4 26 C4 34 -4 34 2 40" strokeWidth="1.1" opacity="0.65" />
                    <path d="M9 10 C12 4 19 4 22 9" opacity="0.5" />
                    <path d="M7 6 C12 0 21 0 25 6" opacity="0.32" />
                  </g>

                  {/* 3. [MD] Real Wooden Venetian Blind (Valance + 50mm Slats + Cloth Ladder Tapes) */}
                  <g transform="translate(194 4) rotate(-3 38 36) scale(0.95)">
                    {/* Mitred wooden valance cornice */}
                    <rect x="2" y="2" width="72" height="9" rx="1" strokeWidth="1.4" />
                    <line x1="2" y1="5" x2="74" y2="5" opacity="0.42" />
                    <line x1="2" y1="8.5" x2="74" y2="8.5" opacity="0.25" />
                    {/* 7 angled 50mm slats showing thickness edge */}
                    {[15, 22, 29, 36, 43, 50, 57].map((sy, idx) => (
                      <g key={idx}>
                        <rect x="4" y={sy} width="68" height="3.6" rx="0.5" fill="currentColor" fillOpacity="0.055" />
                        <line x1="4" y1={sy + 3.6} x2="72" y2={sy + 3.6} strokeWidth="1.3" />
                        <path d={`M${12 + (idx % 3) * 14} ${sy + 1.8} h11`} opacity="0.25" strokeWidth="0.6" />
                      </g>
                    ))}
                    {/* Heavy bottom wooden rail */}
                    <rect x="4" y="64" width="68" height="5" rx="0.8" strokeWidth="1.4" fill="currentColor" fillOpacity="0.08" />
                    {/* Wide decorative cloth ladder tapes */}
                    <rect x="14" y="11" width="5.5" height="53" fill="currentColor" fillOpacity="0.09" strokeWidth="0.85" />
                    <rect x="56.5" y="11" width="5.5" height="53" fill="currentColor" fillOpacity="0.09" strokeWidth="0.85" />
                    {/* Pull cords with wooden acorn tassels */}
                    <path d="M77 11 V38 M80 11 V42" opacity="0.58" strokeWidth="0.9" />
                    <path d="M75.5 38 H78.5 L78 42 H76 Z" />
                    <path d="M78.5 42 H81.5 L81 46 H79 Z" />
                  </g>

                  {/* 4. [SM] Pull-Tape Steel Measuring Tool */}
                  <g transform="translate(290 22) rotate(-14 26 22) scale(0.88)">
                    <path d="M6 16 A12 12 0 1 1 28 24 V28 H6 Z" strokeWidth="1.35" />
                    <circle cx="17" cy="18" r="3.5" opacity="0.45" />
                    <rect x="20" y="9" width="5" height="3.5" rx="1" />
                    {/* Rigid pulled steel blade */}
                    <path d="M28 22 H54 V28 H28" strokeWidth="1.15" />
                    <path d="M54 21 V30 H56" strokeWidth="1.5" />
                    {/* mm/inch ticks */}
                    <path d="M32 22 V25 M36 22 V24 M40 22 V26 M44 22 V24 M48 22 V25 M51 22 V24" opacity="0.7" strokeWidth="0.85" />
                  </g>

                  {/* 5. [LG] Outdoor Balcony Monsoon / Zip Screen Blind */}
                  <g transform="translate(362 5) rotate(2 52 44) scale(1.01)">
                    {/* Heavy square extruded hood cassette */}
                    <rect x="4" y="2" width="84" height="11" rx="1.5" strokeWidth="1.5" fill="currentColor" fillOpacity="0.06" />
                    <line x1="4" y1="7" x2="88" y2="7" opacity="0.35" />
                    {/* Vertical deep side zip guide channels */}
                    <rect x="5" y="13" width="5.5" height="68" fill="currentColor" fillOpacity="0.08" strokeWidth="1.1" />
                    <rect x="81.5" y="13" width="5.5" height="68" fill="currentColor" fillOpacity="0.08" strokeWidth="1.1" />
                    {/* Zip seam guide ticks */}
                    <line x1="11.5" y1="15" x2="11.5" y2="78" strokeDasharray="1.5 2.5" opacity="0.45" />
                    <line x1="80.5" y1="15" x2="80.5" y2="78" strokeDasharray="1.5 2.5" opacity="0.45" />
                    {/* Canvas reinforced border around clear PVC panel */}
                    <rect x="10.5" y="13" width="71" height="62" fill="currentColor" fillOpacity="0.03" />
                    <rect x="18" y="20" width="56" height="46" rx="1" strokeWidth="1.05" />
                    {/* Diagonal crisp PVC sheen reflections */}
                    <path d="M24 44 L44 24 M30 56 L58 28 M46 58 L68 36" opacity="0.28" strokeWidth="0.95" />
                    {/* Welded brass eyelets along side canvas margin */}
                    <circle cx="14.2" cy="24" r="1.2" opacity="0.52" />
                    <circle cx="14.2" cy="42" r="1.2" opacity="0.52" />
                    <circle cx="14.2" cy="60" r="1.2" opacity="0.52" />
                    <circle cx="77.8" cy="24" r="1.2" opacity="0.52" />
                    <circle cx="77.8" cy="42" r="1.2" opacity="0.52" />
                    <circle cx="77.8" cy="60" r="1.2" opacity="0.52" />
                    {/* Heavy storm weighted bottom bar */}
                    <rect x="9" y="75" width="74" height="6" rx="1" strokeWidth="1.4" fill="currentColor" fillOpacity="0.09" />
                  </g>

                  {/* ================= BAND 2 ================= */}

                  {/* 6. [SM] Double Curtain Track Ceiling Cove Section (CAD detail) */}
                  <g transform="translate(8 104) rotate(-7 28 20) scale(0.88)">
                    {/* Gypsum ceiling drop L-profile */}
                    <path d="M2 8 H54 V26 H44 V14 H2 Z" fill="currentColor" fillOpacity="0.05" strokeWidth="1.3" />
                    {/* Recessed twin curtain tracks */}
                    <rect x="10" y="14" width="12" height="5" rx="0.8" />
                    <rect x="27" y="14" width="12" height="5" rx="0.8" />
                    {/* Glider stems dropping down */}
                    <path d="M16 19 V28 M33 19 V28" strokeWidth="1.1" />
                    <circle cx="16" cy="30" r="2.2" />
                    <circle cx="33" cy="30" r="2.2" />
                    {/* Subtle cove light wash rays */}
                    <path d="M40 24 L37 32 M43 26 L43 34" opacity="0.35" strokeDasharray="1.5 2" />
                    {/* Drapery start curve */}
                    <path d="M14 32 C12 38 18 40 16 44" opacity="0.45" />
                    <path d="M31 32 C29 38 35 40 33 44" opacity="0.45" />
                  </g>

                  {/* 7. [LG] Real Zebra / Combi Day-Night Roller Blind */}
                  <g transform="translate(74 96) rotate(4 38 36) scale(1.02)">
                    {/* Curved rounded aluminum cassette valance */}
                    <path d="M4 10 C4 3 10 2 14 2 H62 C66 2 72 3 72 10 V13 H4 Z" strokeWidth="1.4" fill="currentColor" fillOpacity="0.06" />
                    <line x1="6" y1="8.5" x2="70" y2="8.5" opacity="0.3" />
                    {/* Alternating realistic opaque weave bands & sheer voile mesh bands */}
                    <rect x="6" y="13" width="64" height="50" />
                    {[13, 25, 37, 49].map((by) => (
                      <g key={by}>
                        <rect x="6" y={by} width="64" height="6" fill="currentColor" fillOpacity="0.14" stroke="none" />
                        <line x1="6" y1={by + 6} x2="70" y2={by + 6} opacity="0.6" />
                        <line x1="6" y1={by + 12} x2="70" y2={by + 12} opacity="0.6" />
                        {/* Subtle sheer vertical voile threads */}
                        <path
                          d={`M12 ${by + 6} V${by + 12} M20 ${by + 6} V${by + 12} M28 ${by + 6} V${by + 12} M36 ${by + 6} V${by + 12} M44 ${by + 6} V${by + 12} M52 ${by + 6} V${by + 12} M60 ${by + 6} V${by + 12}`}
                          opacity="0.24"
                          strokeWidth="0.65"
                        />
                      </g>
                    ))}
                    {/* Curved double-layer weighted round bottom bar */}
                    <path d="M6 61 C6 67 10 68 14 68 H62 C66 68 70 67 70 61" strokeWidth="1.5" />
                    <line x1="9" y1="64.5" x2="67" y2="64.5" opacity="0.45" />
                    {/* Beaded loop chain + child safety tensioner */}
                    <path d="M74 12 V54 M76.5 12 V54" strokeDasharray="1.2 2.8" opacity="0.68" />
                    <rect x="73" y="53" width="4.5" height="6" rx="1.5" opacity="0.7" />
                  </g>

                  {/* 8. [SM] Sculpted RF Blind Remote (Somfy Situo style) */}
                  <g transform="translate(170 100) rotate(-13 16 30) scale(0.88)">
                    <path d="M9 10 C9 4 23 4 23 10 V48 C23 54 9 54 9 48 Z" strokeWidth="1.35" />
                    <rect x="11.5" y="13" width="9" height="26" rx="4.5" fill="currentColor" fillOpacity="0.045" opacity="0.75" />
                    {/* LED indicator */}
                    <circle cx="16" cy="17" r="1.2" fill="currentColor" opacity="0.65" />
                    {/* Tactile Up / MY / Down buttons */}
                    <path d="M13.5 23.5 L16 20.5 L18.5 23.5" strokeWidth="1.2" />
                    <line x1="13" y1="28" x2="19" y2="28" strokeWidth="1.5" />
                    <path d="M13.5 32.5 L16 35.5 L18.5 32.5" strokeWidth="1.2" />
                    {/* Channel selector dots */}
                    <circle cx="16" cy="43" r="1.4" fill="currentColor" opacity="0.55" />
                    {/* Wireless signal arcs */}
                    <path d="M12 2 C14.5 -0.5 17.5 -0.5 20 2" opacity="0.62" />
                    <path d="M9 -1.5 C13.5 -5 18.5 -5 23 -1.5" opacity="0.38" />
                  </g>

                  {/* 9. [MD] Real Honeycomb / Cellular Shade (Clean Axonometric 3D Hex Cells) */}
                  <g transform="translate(212 96) rotate(4 36 32) scale(0.96)">
                    {/* Sleek recessed top headrail */}
                    <polygon points="4,8 48,5 58,9 14,12" fill="currentColor" fillOpacity="0.08" strokeWidth="1.25" />
                    <line x1="4" y1="8" x2="4" y2="14" strokeWidth="1.25" />
                    <polygon points="4,8 48,5 48,11 4,14" fill="currentColor" fillOpacity="0.05" />
                    {/* Front pleated cellular face */}
                    <polygon points="4,14 48,11 48,52 4,55" fill="currentColor" fillOpacity="0.025" />
                    <path d="M4 21 L48 18 M4 28 L48 25 M4 35 L48 32 M4 42 L48 39 M4 49 L48 46" opacity="0.46" />
                    {/* Clean side honeycomb hexagonal pockets */}
                    {[11, 18, 25, 32, 39, 46].map((hy, idx) => (
                      <g key={hy} strokeWidth="1.05">
                        <polygon
                          points={`48,${hy} 55,${hy - 1.2} 58,${hy + 2.3} 55,${hy + 5.8} 48,${hy + 7}`}
                          fill="currentColor"
                          fillOpacity={idx % 2 === 0 ? "0.065" : "0.02"}
                        />
                        <line x1="51.5" y1={hy + 2.6} x2="55.5" y2={hy + 2.4} opacity="0.32" strokeWidth="0.7" />
                      </g>
                    ))}
                    {/* Cordless weighted bottom rail + center clear grip handle */}
                    <polygon points="4,55 48,52 55,51.8 11,59" fill="currentColor" fillOpacity="0.09" strokeWidth="1.35" />
                    <rect x="23" y="54.5" width="9" height="4.5" rx="1.2" opacity="0.75" />
                  </g>

                  {/* 10. [LG] Real Pleated Retractable Mosquito Mesh Door */}
                  <g transform="translate(290 98) rotate(-3 42 36) scale(1.01)">
                    {/* Slim outer powder-coated aluminium frame */}
                    <rect x="2" y="2" width="76" height="62" rx="1.5" strokeWidth="1.5" />
                    {/* Low threshold bottom rail */}
                    <line x1="2" y1="61" x2="78" y2="61" strokeWidth="1.8" />
                    {/* Pleated 3D accordion mesh folds */}
                    <path d="M5 5 L10 61 L15 5 L20 61 L25 5 L30 61 L35 5 L40 61 L45 5 L50 61" opacity="0.52" strokeWidth="1" />
                    {/* Alternate shadow pleat fills */}
                    <polygon points="10,61 15,5 20,61" fill="currentColor" fillOpacity="0.055" stroke="none" />
                    <polygon points="20,61 25,5 30,61" fill="currentColor" fillOpacity="0.055" stroke="none" />
                    <polygon points="30,61 35,5 40,61" fill="currentColor" fillOpacity="0.055" stroke="none" />
                    <polygon points="40,61 45,5 50,61" fill="currentColor" fillOpacity="0.055" stroke="none" />
                    {/* Horizontal Kevlar tension guide cords */}
                    <line x1="5" y1="16" x2="75" y2="16" strokeDasharray="2 2.5" opacity="0.48" />
                    <line x1="5" y1="31" x2="75" y2="31" strokeDasharray="2 2.5" opacity="0.48" />
                    <line x1="5" y1="46" x2="75" y2="46" strokeDasharray="2 2.5" opacity="0.48" />
                    {/* Magnetic moving pull stile + recessed D-handle */}
                    <rect x="50" y="3" width="6" height="58" fill="currentColor" fillOpacity="0.1" strokeWidth="1.35" />
                    <path d="M53 26 V36" strokeWidth="2.1" />
                    <path d="M60 31 H70 L66 27" opacity="0.55" strokeWidth="1.1" />
                  </g>

                  {/* 11. [SM] Designer Olive-Branch Ceramic Vase */}
                  <g transform="translate(384 102) rotate(6 22 30) scale(0.88)">
                    <path d="M16 30 H28 L25.5 34 C33 40 34 50 29 58 H15 C10 50 11 40 18.5 34 Z" strokeWidth="1.3" />
                    <path d="M15 47 C19 45 25 49 29 47" opacity="0.35" />
                    <path d="M22 30 C19 20 15 12 13 4" />
                    <path d="M22 30 C26 19 30 11 33 6" />
                    <path d="M19 21 C12 20 10 14 15 12 C18 13 19 17 19 21 Z" fill="currentColor" fillOpacity="0.06" />
                    <path d="M16 13 C10 11 10 5 14 4 C16 5 17 9 16 13 Z" fill="currentColor" fillOpacity="0.06" />
                    <path d="M26 21 C33 20 35 14 30 12 C27 13 26 17 26 21 Z" fill="currentColor" fillOpacity="0.06" />
                    <path d="M30 14 C36 12 36 6 32 5 C30 6 29 10 30 14 Z" fill="currentColor" fillOpacity="0.06" />
                  </g>

                  {/* 29. [SM] Smart Wall Blind Switch (Up / Stop / Down) */}
                  <g transform="translate(432 114) rotate(-5 18 22) scale(0.86)">
                    <rect x="2" y="2" width="32" height="38" rx="3" strokeWidth="1.35" fill="currentColor" fillOpacity="0.03" />
                    <rect x="7" y="7" width="22" height="28" rx="1.8" opacity="0.72" />
                    {/* Up / Pause / Down touch buttons */}
                    <path d="M14 15 L18 11.5 L22 15" strokeWidth="1.25" />
                    <line x1="14" y1="21" x2="22" y2="21" strokeWidth="1.4" />
                    <path d="M14 27 L18 30.5 L22 27" strokeWidth="1.25" />
                    <circle cx="18" cy="4.6" r="0.9" fill="currentColor" opacity="0.5" />
                  </g>

                  {/* ================= BAND 3 ================= */}

                  {/* 12. [MD] Real Half-Pulled Roller Blind w/ Spiral End-Roll & Clutch */}
                  <g transform="translate(8 184) rotate(-4 34 34) scale(0.96)">
                    {/* Mounting brackets left & right */}
                    <rect x="2" y="4" width="4" height="12" rx="0.8" />
                    <rect x="64" y="4" width="4" height="12" rx="0.8" />
                    {/* Exposed cylindrical rolled fabric tube + spiral end cap */}
                    <rect x="6" y="4" width="58" height="11" rx="5.5" strokeWidth="1.35" fill="currentColor" fillOpacity="0.05" />
                    <ellipse cx="10" cy="9.5" rx="3" ry="5" opacity="0.45" />
                    <path d="M9.5 9.5 C10 7.5 11.5 8 11 10" opacity="0.55" />
                    {/* Taut flat roller shade drop */}
                    <rect x="6" y="15" width="58" height="28" fill="currentColor" fillOpacity="0.04" />
                    {/* Minimal subtle linen weave hatching */}
                    <path d="M10 22 H60 M10 30 H60 M10 38 H60" opacity="0.24" strokeDasharray="3 5" />
                    {/* Weighted extruded aluminium teardrop bottom bar */}
                    <rect x="5" y="43" width="60" height="5" rx="2.5" strokeWidth="1.5" fill="currentColor" fillOpacity="0.09" />
                    {/* Exposed window glass beneath w/ crisp diagonal sheen */}
                    <rect x="6" y="48" width="58" height="16" opacity="0.55" />
                    <line x1="35" y1="48" x2="35" y2="64" opacity="0.38" />
                    <path d="M14 60 L23 51 M42 60 L51 51" opacity="0.32" strokeWidth="0.9" />
                    {/* Side clutch bead chain loop + tensioner */}
                    <path d="M67 12 V54 M70 12 V54" strokeDasharray="1.2 2.8" opacity="0.72" />
                    <path d="M67 54 C67 57 70 57 70 54" opacity="0.72" />
                  </g>

                  {/* 13. [LG] Real Vertical Blind (Carrier Track + Angled 127mm Louvres + Chain) */}
                  <g transform="translate(94 188) rotate(3 38 36) scale(1.02)">
                    {/* Anodized top carrier headrail */}
                    <rect x="2" y="2" width="68" height="7" rx="1" strokeWidth="1.4" fill="currentColor" fillOpacity="0.06" />
                    <line x1="2" y1="6" x2="70" y2="6" opacity="0.3" />
                    {/* Angled 3D perspective vertical louvres */}
                    {[7, 17, 27, 37, 47, 57].map((vx) => (
                      <g key={vx}>
                        <polygon points={`${vx},9 ${vx + 6},11.5 ${vx + 6},63 ${vx},60`} fill="currentColor" fillOpacity="0.05" strokeWidth="1.1" />
                        <line x1={vx + 6} y1="11.5" x2={vx + 6} y2="63" opacity="0.4" />
                        {/* Bottom internal vane weight seam */}
                        <line x1={vx + 0.8} y1="54.5" x2={vx + 5.2} y2="57" opacity="0.4" />
                      </g>
                    ))}
                    {/* Looped bead stabilizer chain connecting bottoms */}
                    <path d="M7 55 Q12 58 17 55 Q22 58 27 55 Q32 58 37 55 Q42 58 47 55 Q52 58 57 55 Q61 58 63 57" opacity="0.52" strokeWidth="0.95" />
                    {/* Side wand tilt rod */}
                    <line x1="74" y1="9" x2="74" y2="40" strokeWidth="1.3" opacity="0.7" />
                    <circle cx="74" cy="42" r="1.8" />
                  </g>

                  {/* 14. [SM] 90-Degree Curved Recessed Curtain Track */}
                  <g transform="translate(188 182) rotate(-9 26 24) scale(0.92)">
                    <path d="M4 10 H24 C36 10 44 18 44 30 V46" strokeWidth="3.5" opacity="0.18" />
                    <path d="M4 8 H24 C38 8 46 17 46 30 V46" strokeWidth="1.2" />
                    <path d="M4 12 H24 C34 12 42 19 42 30 V46" strokeWidth="1.2" />
                    {/* Ceiling clamp brackets & tiny runner hooks */}
                    <rect x="10" y="4" width="4" height="11" rx="0.8" />
                    <rect x="38" y="34" width="11" height="4" rx="0.8" />
                    <circle cx="18" cy="14.5" r="1.6" />
                    <circle cx="30" cy="15.5" r="1.6" />
                    <circle cx="39" cy="24" r="1.6" />
                  </g>

                  {/* 15. [XL] Grand Arched French Window with Sheer Billow & Sunlight Rays */}
                  <g transform="translate(250 176) rotate(-2 40 42) scale(1.04)">
                    <path d="M6 70 V34 A32 32 0 0 1 70 34 V70 Z" strokeWidth="1.5" />
                    <path d="M10 70 V34 A28 28 0 0 1 66 34 V70" opacity="0.38" />
                    {/* Arched glazing bars */}
                    <line x1="38" y1="2" x2="38" y2="70" opacity="0.3" />
                    <line x1="10" y1="42" x2="66" y2="42" opacity="0.28" />
                    <line x1="10" y1="56" x2="66" y2="56" opacity="0.22" />
                    {/* Flowing sheer curtains framing arch */}
                    <path d="M14 70 C10 50 22 32 16 14" opacity="0.65" strokeWidth="1.25" />
                    <path d="M22 70 C18 48 26 28 23 6" opacity="0.4" />
                    <path d="M62 70 C66 50 54 32 60 14" opacity="0.65" strokeWidth="1.25" />
                    <path d="M54 70 C58 48 50 28 53 6" opacity="0.4" />
                    {/* Subtle diagonal sunlight beam cast across sill */}
                    <path d="M38 30 L26 68 M44 34 L34 68" opacity="0.24" strokeDasharray="3 4" />
                    <line x1="0" y1="70" x2="76" y2="70" strokeWidth="1.6" />
                  </g>

                  {/* 16. [MD] Sculptural Lounge Armchair & Floor Cushion */}
                  <g transform="translate(346 192) rotate(5 34 32) scale(0.92)">
                    <path d="M12 36 C12 16 18 10 34 10 C50 10 56 16 56 36" strokeWidth="1.35" fill="currentColor" fillOpacity="0.04" />
                    {/* Channel tufting */}
                    <path d="M24 13 V31 M34 11 V31 M44 13 V31" opacity="0.34" />
                    {/* Curved armrests & deep seat cushion */}
                    <path d="M12 26 C5 26 5 44 12 44 H56 C63 44 63 26 56 26" strokeWidth="1.35" />
                    <path d="M14 34 C24 32 44 32 54 34" opacity="0.55" />
                    {/* Tapered solid timber legs */}
                    <line x1="16" y1="44" x2="11" y2="60" strokeWidth="1.6" />
                    <line x1="52" y1="44" x2="57" y2="60" strokeWidth="1.6" />
                    <line x1="18" y1="44" x2="21" y2="54" opacity="0.45" />
                    <line x1="50" y1="44" x2="47" y2="54" opacity="0.45" />
                  </g>

                  {/* 30. [SM] Rolled Drapery Linen Bolt / Fabric Tube */}
                  <g transform="translate(418 190) rotate(-14 24 20) scale(0.86)">
                    {/* Roll cylinder + spiral end */}
                    <rect x="4" y="6" width="42" height="16" rx="8" fill="currentColor" fillOpacity="0.045" strokeWidth="1.3" />
                    <ellipse cx="10" cy="14" rx="4.5" ry="7.5" />
                    <path d="M10 11 C12 11 12 16 9.5 16.5 C7.5 16.5 7.5 12.5 10 12.5" opacity="0.6" />
                    {/* Unrolled draped tail */}
                    <path d="M10 22 L44 22 L48 34 C34 36 20 32 6 35 Z" fill="currentColor" fillOpacity="0.035" />
                    <path d="M16 26 H41 M14 30 H38" opacity="0.28" strokeDasharray="2.5 3.5" />
                  </g>

                  {/* ================= BAND 4 ================= */}

                  {/* 17. [MD] Realistic Structured Roman Blind w/ Stitched Batten Folds */}
                  <g transform="translate(12 272) rotate(4 34 34) scale(0.96)">
                    <rect x="2" y="2" width="64" height="6" rx="1" strokeWidth="1.35" fill="currentColor" fillOpacity="0.06" />
                    <rect x="4" y="8" width="60" height="46" />
                    {/* Flat upper linen sections with stitched batten pockets */}
                    {[18, 28, 38, 46].map((ry) => (
                      <g key={ry}>
                        <line x1="4" y1={ry} x2="64" y2={ry} strokeWidth="1.15" />
                        <line x1="5" y1={ry - 2} x2="63" y2={ry - 2} opacity="0.26" strokeDasharray="2 3" />
                      </g>
                    ))}
                    {/* Cascade stacked lower fabric fold */}
                    <path d="M4 46 C4 54 64 54 64 46" fill="currentColor" fillOpacity="0.065" />
                    <path d="M4 50 C4 58 64 58 64 50" fill="currentColor" fillOpacity="0.065" />
                    {/* Rear Roman lift cord ring dots */}
                    {[18, 28, 38].map((ry) => (
                      <g key={`c-${ry}`} opacity="0.45">
                        <circle cx="18" cy={ry} r="1.2" />
                        <circle cx="50" cy={ry} r="1.2" />
                      </g>
                    ))}
                    <line x1="18" y1="8" x2="18" y2="48" opacity="0.25" strokeDasharray="2 3" />
                    <line x1="50" y1="8" x2="50" y2="48" opacity="0.25" strokeDasharray="2 3" />
                  </g>

                  {/* 18. [SM] Professional Offset Tailor Shears */}
                  <g transform="translate(102 288) rotate(-18 28 20) scale(0.9)">
                    <ellipse cx="11" cy="12" rx="6.5" ry="4.8" />
                    <ellipse cx="12" cy="27" rx="8" ry="5.5" />
                    <path d="M17.5 14 L52 24" strokeWidth="1.35" />
                    <path d="M19.5 24 L52 14" strokeWidth="1.35" />
                    <circle cx="31" cy="18.8" r="1.5" fill="currentColor" />
                    <line x1="34" y1="19.5" x2="50" y2="15" opacity="0.32" />
                  </g>

                  {/* 19. [LG] Sliding UPVC Window w/ Stainless Mosquito Mesh Screen */}
                  <g transform="translate(168 274) rotate(-3 42 32) scale(1.02)">
                    <rect x="2" y="2" width="76" height="54" rx="2" strokeWidth="1.5" />
                    <rect x="6" y="6" width="33" height="46" strokeWidth="1.15" />
                    <rect x="41" y="6" width="33" height="46" strokeWidth="1.15" />
                    {/* Left glass pane subtle reflection */}
                    <path d="M12 36 L30 18 M18 42 L34 26" opacity="0.28" />
                    {/* Right stainless mosquito mesh fine micro-grid */}
                    <g opacity="0.44" strokeWidth="0.68">
                      <path d="M41 12 H74 M41 18 H74 M41 24 H74 M41 30 H74 M41 36 H74 M41 42 H74 M41 48 H74" />
                      <path d="M47 6 V52 M53 6 V52 M59 6 V52 M65 6 V52 M71 6 V52" />
                    </g>
                    {/* Flush interlocking center sash & handles */}
                    <rect x="37" y="10" width="2.5" height="10" rx="0.8" fill="currentColor" opacity="0.55" />
                    <rect x="42" y="25" width="2.5" height="10" rx="0.8" fill="currentColor" opacity="0.55" />
                    {/* Directional slide arrows */}
                    <path d="M22 44 H14 L17 41 M56 44 H64 L61 41" opacity="0.55" />
                  </g>

                  {/* 20. [MD] Angled Roof Skylight Tension Blind (3D Perspective!) */}
                  <g transform="translate(268 276) rotate(4 38 30) scale(0.97)">
                    {/* Perspective trapezoid skylight well */}
                    <polygon points="16,4 62,4 74,50 4,50" strokeWidth="1.4" />
                    <polygon points="20,8 58,8 68,46 10,46" opacity="0.4" />
                    {/* Tensioned pleated skylight shade pulled halfway down */}
                    <polygon points="20,8 58,8 63,28 15,28" fill="currentColor" fillOpacity="0.065" strokeWidth="1.2" />
                    <path d="M18 14 H60 M16.5 21 H61.5" opacity="0.42" />
                    {/* Parallel steel tension guide cables */}
                    <line x1="20" y1="8" x2="10" y2="46" strokeWidth="1.2" opacity="0.6" />
                    <line x1="58" y1="8" x2="68" y2="46" strokeWidth="1.2" opacity="0.6" />
                    <line x1="15" y1="28" x2="63" y2="28" strokeWidth="1.8" />
                    {/* Sun rays entering open glass section */}
                    <path d="M30 34 L26 42 M40 34 L38 42 M50 34 L52 42" opacity="0.34" strokeDasharray="2 2.5" />
                  </g>

                  {/* 21. [SM] Minimal Pleated Shade Pendant Lamp */}
                  <g transform="translate(358 268) rotate(-6 26 30) scale(0.9)">
                    <line x1="26" y1="0" x2="26" y2="16" />
                    <rect x="22" y="15" width="8" height="4.5" rx="1.2" />
                    <path d="M20 19.5 L6 40 C16 45 36 45 46 40 L32 19.5 Z" fill="currentColor" fillOpacity="0.045" />
                    <path d="M23 19.5 L13 42 M26 19.5 V43.5 M29 19.5 L39 42" opacity="0.44" />
                    <path d="M21 43 C21 48 31 48 31 43" opacity="0.52" />
                  </g>

                  {/* 22. [SM] Curtain Rod Finial & Mounting Bracket */}
                  <g transform="translate(418 292) rotate(11 20 20) scale(0.88)">
                    <line x1="0" y1="18" x2="32" y2="18" strokeWidth="2.4" opacity="0.65" />
                    <line x1="14" y1="4" x2="14" y2="28" strokeWidth="1.3" />
                    <circle cx="34" cy="18" r="5" />
                    <circle cx="40.5" cy="18" r="2" />
                  </g>

                  {/* ================= BAND 5 ================= */}

                  {/* 23. [LG] Triple Pinch-Pleat Curtain on Finial Rod (Realistic Flutes) */}
                  <g transform="translate(8 356) rotate(-3 38 38) scale(1.02)">
                    {/* Finial rod & eyelets */}
                    <line x1="2" y1="6" x2="68" y2="6" strokeWidth="1.8" />
                    <circle cx="1.5" cy="6" r="2.4" />
                    <circle cx="68.5" cy="6" r="2.4" />
                    {[12, 24, 36, 48, 60].map((rx) => (
                      <circle key={rx} cx={rx} cy="6" r="2.3" opacity="0.65" />
                    ))}
                    {/* Draped fabric body */}
                    <path d="M9 10 L11 72 H61 L63 10 Z" fill="currentColor" fillOpacity="0.04" />
                    {/* 3-finger pinch pleats at top header */}
                    {[15, 29, 43, 55].map((px) => (
                      <g key={px}>
                        <path d={`M${px - 3} 10 L${px} 18 M${px} 10 V18 M${px + 3} 10 L${px} 18`} strokeWidth="1.15" opacity="0.72" />
                        <path d={`M${px} 18 C${px - 1.5} 36 ${px + 1.5} 54 ${px} 72`} opacity="0.48" />
                      </g>
                    ))}
                    <line x1="7" y1="72" x2="65" y2="72" strokeWidth="1.5" />
                  </g>

                  {/* 24. [SM] Fluted Travertine Side Table + Coffee Mug & Book */}
                  <g transform="translate(94 374) rotate(5 26 26) scale(0.9)">
                    <ellipse cx="26" cy="20" rx="22" ry="5" strokeWidth="1.35" />
                    <path d="M13 24 L11 50 H41 L39 24" fill="currentColor" fillOpacity="0.045" />
                    <path d="M17 24.5 L16 50 M22 25 L21.5 50 M26 25 V50 M30 25 L30.5 50 M35 24.5 L36 50" opacity="0.4" />
                    {/* Offset coffee mug on left */}
                    <path d="M14 11 H22 V17.5 C22 19 14 19 14 17.5 Z" />
                    <path d="M22 12.8 C24.5 12.8 24.5 15.8 22 15.8" />
                    <path d="M16.5 8 C16 6.5 17 5.5 16.5 4 M19.5 8 C19 6.5 20 5.5 19.5 4" opacity="0.45" />
                    {/* Flat stacked art book on right */}
                    <polygon points="27,18.5 39,16.5 42,18.5 30,20.5" fill="currentColor" fillOpacity="0.08" />
                  </g>

                  {/* 25. [MD] Swatch Binder Book (Real Fabric Swatch Stack!) */}
                  <g transform="translate(154 358) rotate(-6 36 32) scale(0.96)">
                    {/* Open spine binding */}
                    <path d="M4 12 H30 C33 12 35 14 35 17 V56 C35 53 33 52 30 52 H4 Z" fill="currentColor" fillOpacity="0.04" strokeWidth="1.3" />
                    <path d="M66 12 H40 C37 12 35 14 35 17 V56 C35 53 37 52 40 52 H66 Z" fill="currentColor" fillOpacity="0.04" strokeWidth="1.3" />
                    {/* Left fanned fabric chips */}
                    <rect x="10" y="18" width="18" height="10" rx="1" fill="currentColor" fillOpacity="0.1" />
                    <rect x="10" y="30" width="18" height="10" rx="1" fill="currentColor" fillOpacity="0.05" />
                    <line x1="10" y1="44" x2="26" y2="44" opacity="0.4" />
                    <line x1="10" y1="48" x2="22" y2="48" opacity="0.3" />
                    {/* Right woven texture card */}
                    <rect x="42" y="18" width="18" height="22" rx="1" />
                    <path d="M42 24 H60 M42 30 H60 M42 36 H60 M48 18 V40 M54 18 V40" opacity="0.3" strokeWidth="0.7" />
                    <line x1="42" y1="46" x2="58" y2="46" opacity="0.42" />
                    {/* Brass hanger hook at top */}
                    <path d="M35 12 V6 C35 2 39 2 39 5" strokeWidth="1.3" opacity="0.65" />
                  </g>

                  {/* 26. [SM] Braided Tieback Cord & Silk Tassel */}
                  <g transform="translate(244 366) rotate(12 18 28) scale(0.88)">
                    <path d="M18 2 C6 11 6 22 18 28 C30 22 30 11 18 2 Z" />
                    <path d="M18 2 C12 12 12 21 18 28" opacity="0.4" />
                    <rect x="12" y="28" width="12" height="5" rx="2" fill="currentColor" fillOpacity="0.08" />
                    <path d="M12 33 L7 54 H29 L24 33" />
                    <line x1="12.5" y1="38" x2="10.5" y2="53" opacity="0.58" />
                    <line x1="18" y1="38" x2="18" y2="53" opacity="0.58" />
                    <line x1="23.5" y1="38" x2="25.5" y2="53" opacity="0.58" />
                  </g>

                  {/* 27. [MD] Minimal Arched Wall Niche w/ Ceramic Vase & Mirror */}
                  <g transform="translate(296 354) rotate(-3 30 34) scale(0.92)">
                    <path d="M8 62 V28 A22 22 0 0 1 52 28 V62 Z" strokeWidth="1.35" />
                    <path d="M12 62 V29 A18 18 0 0 1 48 29 V62" opacity="0.36" />
                    <path d="M18 36 L36 18 M23 44 L44 23" opacity="0.3" />
                    <line x1="2" y1="62" x2="58" y2="62" strokeWidth="1.6" />
                    <path d="M16 62 L18 52 H26 L28 62" fill="currentColor" fillOpacity="0.06" />
                    <circle cx="40" cy="57" r="4.5" fill="currentColor" fillOpacity="0.05" />
                  </g>

                  {/* 28. [MD] Draped Festoon Valance Swag w/ Layered Cascading Jabots */}
                  <g transform="translate(376 362) rotate(4 42 26) scale(0.96)">
                    <line x1="2" y1="6" x2="78" y2="6" strokeWidth="1.5" />
                    <circle cx="2" cy="6" r="2.1" />
                    <circle cx="78" cy="6" r="2.1" />
                    <path d="M8 6 C15 34 33 34 40 6 C47 34 65 34 72 6" fill="currentColor" fillOpacity="0.05" />
                    <path d="M12 6 C18 27 30 27 36 6" opacity="0.52" />
                    <path d="M16 6 C21 19 28 19 32 6" opacity="0.35" />
                    <path d="M44 6 C50 27 62 27 68 6" opacity="0.52" />
                    <path d="M48 6 C53 19 60 19 64 6" opacity="0.35" />
                    <path d="M8 6 L3 42 L16 32 L14 6" fill="currentColor" fillOpacity="0.065" />
                    <path d="M72 6 L77 42 L64 32 L66 6" fill="currentColor" fillOpacity="0.065" />
                    <path d="M10 12 L8 35 M70 12 L72 35" opacity="0.36" />
                  </g>

                  {/* ================= BAND 6 (SEAM-BRIDGE ROW) ================= */}

                  {/* 31. [SM] Double-Channel Extruded Aluminium Track End Section */}
                  <g transform="translate(16 440) rotate(-4 26 12) scale(0.9)">
                    <path d="M2 6 H50 V18 H40 V12 H34 V18 H18 V12 H12 V18 H2 Z" fill="currentColor" fillOpacity="0.06" strokeWidth="1.25" />
                    <line x1="6" y1="6" x2="6" y2="3" strokeWidth="1.2" />
                    <line x1="46" y1="6" x2="46" y2="3" strokeWidth="1.2" />
                    <circle cx="15" cy="21" r="1.8" opacity="0.6" />
                    <circle cx="37" cy="21" r="1.8" opacity="0.6" />
                  </g>

                  {/* 32. [SM] Architectural Drapery Holdback U-Hook */}
                  <g transform="translate(106 436) rotate(7 20 14) scale(0.92)">
                    <rect x="2" y="6" width="5" height="16" rx="1" fill="currentColor" fillOpacity="0.08" />
                    <path d="M7 14 H22 C30 14 34 8 34 4 C34 10 38 14 38 20 C38 24 34 26 28 24" strokeWidth="1.35" />
                    <circle cx="38" cy="20" r="2.2" />
                  </g>

                  {/* 33. [SM] Smart Home Automation Bridge Hub Puck */}
                  <g transform="translate(182 430) rotate(-5 26 16) scale(0.88)">
                    <rect x="4" y="12" width="44" height="18" rx="9" fill="currentColor" fillOpacity="0.05" strokeWidth="1.35" />
                    <line x1="12" y1="21" x2="24" y2="21" opacity="0.4" />
                    <circle cx="36" cy="21" r="2" fill="currentColor" opacity="0.58" />
                    {/* Radio arcs */}
                    <path d="M21 8 C24 5 28 5 31 8" opacity="0.58" />
                    <path d="M17 4.5 C22 0 30 0 35 4.5" opacity="0.34" />
                  </g>

                  {/* 34. [SM] Brass Curtain Rings & Pleat Pin Clips */}
                  <g transform="translate(268 432) rotate(6 24 14) scale(0.9)">
                    <circle cx="12" cy="11" r="7.5" strokeWidth="1.4" />
                    <circle cx="12" cy="11" r="5" opacity="0.4" />
                    <path d="M12 18.5 V23 L9.5 27 H14.5 L12 23" opacity="0.72" />
                    <circle cx="34" cy="13" r="7.5" strokeWidth="1.4" />
                    <circle cx="34" cy="13" r="5" opacity="0.4" />
                    <path d="M34 20.5 V25 L31.5 29 H36.5 L34 25" opacity="0.72" />
                  </g>

                  {/* 35. [SM] Fanned Blind Fabric Swatch Color Chips */}
                  <g transform="translate(362 426) rotate(-5 28 18) scale(0.92)">
                    <g transform="rotate(-14 14 34)">
                      <rect x="8" y="8" width="16" height="28" rx="1.5" fill="currentColor" fillOpacity="0.04" />
                      <line x1="11" y1="14" x2="21" y2="14" opacity="0.35" />
                      <line x1="11" y1="18" x2="21" y2="18" opacity="0.35" />
                    </g>
                    <g transform="rotate(0 14 34)">
                      <rect x="14" y="6" width="16" height="30" rx="1.5" fill="currentColor" fillOpacity="0.075" />
                      <path d="M17 12 H27 M17 17 H27 M17 22 H27" opacity="0.35" strokeDasharray="2 2" />
                    </g>
                    <g transform="rotate(14 16 34)">
                      <rect x="20" y="8" width="16" height="28" rx="1.5" fill="currentColor" fillOpacity="0.11" />
                    </g>
                    <circle cx="19" cy="32" r="2" fill="currentColor" opacity="0.6" />
                  </g>

                  {/* 36. [SM] Blind Tilt Wand Handle & Tip */}
                  <g transform="translate(432 424) rotate(16 14 20) scale(0.88)">
                    <path d="M10 3 C10 1 14 1 14 3 V5" strokeWidth="1.2" />
                    <rect x="9.5" y="5" width="5" height="30" rx="2.5" fill="currentColor" fillOpacity="0.05" strokeWidth="1.25" />
                    <rect x="8" y="30" width="8" height="9" rx="3" fill="currentColor" fillOpacity="0.09" strokeWidth="1.25" />
                    <line x1="10" y1="12" x2="14" y2="12" opacity="0.35" />
                    <line x1="10" y1="20" x2="14" y2="20" opacity="0.35" />
                  </g>

                  {/* ================= SMALL TIGHT GAP-FILLERS (REAL SEWING & HARDWARE) ================= */}
                  <circle cx="104" cy="80" r="2.2" opacity="0.46" />
                  <circle cx="184" cy="76" r="1.9" fill="currentColor" opacity="0.32" />
                  <circle cx="276" cy="78" r="2.2" opacity="0.44" />
                  <circle cx="348" cy="70" r="2" fill="currentColor" opacity="0.3" />
                  <circle cx="62" cy="172" r="2.2" opacity="0.44" />
                  <circle cx="164" cy="168" r="2.2" opacity="0.42" />
                  <circle cx="242" cy="172" r="1.8" fill="currentColor" opacity="0.3" />
                  <circle cx="386" cy="172" r="2.2" opacity="0.42" />
                  <circle cx="88" cy="264" r="2" fill="currentColor" opacity="0.3" />
                  <circle cx="160" cy="266" r="2.2" opacity="0.44" />
                  <circle cx="260" cy="264" r="2.2" opacity="0.42" />
                  <circle cx="348" cy="260" r="1.9" fill="currentColor" opacity="0.3" />
                  <circle cx="76" cy="350" r="2.2" opacity="0.44" />
                  <circle cx="148" cy="348" r="1.9" fill="currentColor" opacity="0.3" />
                  <circle cx="238" cy="352" r="2.2" opacity="0.42" />
                  <circle cx="364" cy="348" r="2" fill="currentColor" opacity="0.3" />
                  <circle cx="458" cy="176" r="2" opacity="0.42" />
                  <circle cx="462" cy="34" r="2" fill="currentColor" opacity="0.3" />
                  <circle cx="462" cy="264" r="2" opacity="0.42" />
                  <circle cx="462" cy="348" r="1.9" fill="currentColor" opacity="0.32" />
                  <circle cx="88" cy="442" r="1.9" opacity="0.42" />
                  <circle cx="248" cy="444" r="1.9" fill="currentColor" opacity="0.3" />
                  <circle cx="342" cy="444" r="1.9" opacity="0.4" />

                  <path d="M128 76 C134 71 140 77 146 72" opacity="0.4" />
                  <path d="M312 78 C318 73 324 79 330 74" opacity="0.38" />
                  <path d="M18 166 C25 161 32 167 39 162" opacity="0.4" />
                  <path d="M210 166 C217 161 224 167 231 162" opacity="0.38" />
                  <path d="M408 170 C415 165 422 171 429 166" opacity="0.38" />
                  <path d="M112 262 C118 257 124 263 130 258" opacity="0.4" />
                  <path d="M342 342 C348 337 354 343 360 338" opacity="0.38" />

                  <path d="M14 96 L28 96" strokeDasharray="2 3.5" opacity="0.4" />
                  <path d="M446 244 L462 244" strokeDasharray="2 3.5" opacity="0.38" />
                  <path d="M446 346 L462 346" strokeDasharray="2 3.5" opacity="0.38" />
                </g>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${patternId})`} />
          </svg>
        </div>
      </div>

      {softCenter && (
        <div
          className="absolute inset-0 bg-[radial-gradient(ellipse_74%_68%_at_50%_42%,rgba(255,255,255,0.56)_0%,rgba(255,255,255,0.18)_66%,transparent_100%)] dark:bg-[radial-gradient(ellipse_74%_68%_at_50%_42%,rgba(10,10,10,0.52)_0%,rgba(10,10,10,0.18)_66%,transparent_100%)]"
        />
      )}
    </div>
  );
};

export default PageDoodleBackdrop;
