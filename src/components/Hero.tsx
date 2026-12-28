import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShoppingBag,
  BookOpen,
  CheckCircle,
  Shield,
  Ruler,
  Phone,
  Quote,
  Star,
  Clock,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Users,
  Zap,
  MailQuestion,
} from "lucide-react";
import { useSiteSettings } from "../hooks/useSiteSettings";
import { LucideIcon } from "lucide-react";
import PageDoodleBackdrop from "./common/PageDoodleBackdrop";

type Stat = {
  value: string;
  label: string;
  icon: LucideIcon;
};

/* ------------------------------------------------------------------ */
/*  Illustrated product scenes (float directly on the hero, no card)   */
/*  Every scene is a small SVG "window" with the product installed.    */
/* ------------------------------------------------------------------ */

type SceneKey =
  | "roman"
  | "roller"
  | "mesh"
  | "vertical"
  | "pvc"
  | "honeycomb"
  | "skylight"
  | "wooden"
  | "zebra"
  | "motor"
  | "measure";

// Glass area of the standard window (viewBox 0 0 400 270)
const GX = 120;
const GY = 32;
const GW = 160;
const GH = 186;

const SLIDE_MS = 6000; // autoplay delay, matches the 6s scene animations

const SCENE_CSS = `
.hs-a{transform-box:fill-box}
.hs-t0{transform-origin:50% 0}
.hs-tc{transform-origin:50% 50%}

.hs-roller{animation:hs-roller 6s ease-in-out infinite}
@keyframes hs-roller{0%,8%{transform:scaleY(.08)}40%,66%{transform:scaleY(1)}92%,100%{transform:scaleY(.08)}}
.hs-roman{animation:hs-roman 6s ease-in-out infinite}
@keyframes hs-roman{0%,8%{transform:scaleY(.34)}40%,66%{transform:scaleY(1)}92%,100%{transform:scaleY(.34)}}
.hs-honey{animation:hs-honey 6s ease-in-out infinite}
@keyframes hs-honey{0%,8%{transform:scaleY(.26)}40%,66%{transform:scaleY(1)}92%,100%{transform:scaleY(.26)}}

.hs-tilt{animation:hs-tilt 6s ease-in-out infinite}
@keyframes hs-tilt{0%,10%{transform:scaleY(1)}35%,60%{transform:scaleY(.16)}85%,100%{transform:scaleY(1)}}
.hs-vane{animation:hs-vane 6s ease-in-out infinite}
@keyframes hs-vane{0%,10%{transform:scaleX(1)}35%,60%{transform:scaleX(.2)}85%,100%{transform:scaleX(1)}}

.hs-zebra{animation:hs-zebra 6s ease-in-out infinite}
@keyframes hs-zebra{0%,12%{transform:translateY(0)}40%,64%{transform:translateY(15.5px)}92%,100%{transform:translateY(0)}}

.hs-skyshade{animation:hs-skyshade 6s ease-in-out infinite}
@keyframes hs-skyshade{0%,8%{transform:translateY(-150px)}42%,66%{transform:translateY(0)}94%,100%{transform:translateY(-150px)}}
.hs-beam{animation:hs-beam 6s ease-in-out infinite}
@keyframes hs-beam{0%,8%{opacity:.95}42%,66%{opacity:.12}94%,100%{opacity:.95}}

.hs-fly{animation:hs-fly 6s ease-in-out infinite}
@keyframes hs-fly{
  0%{transform:translate(-72px,42px)}14%{transform:translate(-50px,8px)}
  28%{transform:translate(-26px,30px)}40%{transform:translate(-6px,4px)}
  46%{transform:translate(0,0)}52%{transform:translate(-8px,-3px)}
  58%{transform:translate(0,0)}72%{transform:translate(-40px,-22px)}
  88%{transform:translate(-68px,26px)}100%{transform:translate(-72px,42px)}}
.hs-ring{transform-origin:50% 50%;opacity:0;animation:hs-ring 6s ease-out infinite}
@keyframes hs-ring{0%,44%{opacity:0;transform:scale(.2)}48%{opacity:.7;transform:scale(.45)}66%,100%{opacity:0;transform:scale(1.45)}}
.hs-flap{transform-origin:50% 100%;animation:hs-flap .14s linear infinite alternate}
@keyframes hs-flap{from{transform:scaleY(1)}to{transform:scaleY(.25)}}

.hs-drop{opacity:0;animation:hs-drop 2.6s ease-in infinite}
@keyframes hs-drop{0%{transform:translateY(0);opacity:0}12%{opacity:.85}86%{opacity:.7}100%{transform:translateY(164px);opacity:0}}

.hs-knob{animation:hs-knob 6s ease-in-out infinite}
@keyframes hs-knob{0%,8%{transform:translateY(0)}40%,66%{transform:translateY(56px)}92%,100%{transform:translateY(0)}}
.hs-say1{opacity:0;animation:hs-say1 6s ease-in-out infinite}
@keyframes hs-say1{0%{opacity:0}6%,30%{opacity:1}38%,100%{opacity:0}}
.hs-say2{opacity:0;animation:hs-say2 6s ease-in-out infinite}
@keyframes hs-say2{0%,56%{opacity:0}62%,88%{opacity:1}95%,100%{opacity:0}}
.hs-led{animation:hs-led 1.8s ease-in-out infinite}
@keyframes hs-led{0%,100%{opacity:1}50%{opacity:.28}}

.hs-draw{stroke-dasharray:100;animation:hs-draw 6s ease-in-out infinite}
@keyframes hs-draw{0%,4%{stroke-dashoffset:100;opacity:1}28%,88%{stroke-dashoffset:0;opacity:1}96%,100%{stroke-dashoffset:0;opacity:0}}
.hs-fade{animation:hs-fade 6s ease-in-out infinite}
@keyframes hs-fade{0%,24%{opacity:0}34%,88%{opacity:1}96%,100%{opacity:0}}

.hs-prog{transform-origin:0 50%;animation:hs-prog 6s linear forwards}
@keyframes hs-prog{from{transform:scaleX(0)}to{transform:scaleX(1)}}

@media (prefers-reduced-motion:reduce){
  [class*="hs-"]{animation:none!important}
  .hs-say1,.hs-say2,.hs-ring,.hs-drop{display:none}
}
`;

/* ---------- shared architectural window elevation ---------- */

const Sky: React.FC = () => (
  <>
    {/* Soft overcast morning daylight exterior */}
    <rect x={GX} y={GY} width={GW} height={GH} fill="url(#hs-sky)" />
    {/* Subtle distant skyline silhouettes (desaturated architectural tone) */}
    <path
      d="M120 176 H138 V162 H158 V172 H174 V148 H194 V168 H212 V156 H232 V170 H252 V144 H270 V164 H280 V218 H120 Z"
      fill="#c2ccd4"
      opacity={0.55}
    />
    <path
      d="M120 186 H148 V174 H172 V184 H196 V168 H222 V182 H248 V172 H280 V218 H120 Z"
      fill="#adb8c1"
      opacity={0.5}
    />
    {/* Quiet muted distant tree canopy line */}
    <path
      d="M120 202 Q138 190 156 198 Q174 188 194 196 Q216 186 236 198 Q258 189 280 197 V218 H120 Z"
      fill="#9aa9a0"
      opacity={0.62}
    />
    <rect x={120} y={208} width={160} height={10} fill="#8a9890" opacity={0.4} />
    {/* Architectural window mullion behind the blind (shows real 2-pane glass) */}
    <rect x={198.5} y={GY} width={3} height={GH} fill="#2d3338" opacity={0.55} />
    <rect x={199} y={GY} width={0.8} height={GH} fill="#ffffff" opacity={0.22} />
    {/* Crisp laminated glass daylight reflection */}
    <polygon points="134,32 162,32 120,164 120,118" fill="#ffffff" opacity={0.14} />
    <polygon points="212,32 230,32 168,218 150,218" fill="#ffffff" opacity={0.09} />
  </>
);

type FrameProps = {
  label: string;
  children?: React.ReactNode;
  overlay?: React.ReactNode;
  dx?: number;
  viewBox?: string;
};

const WindowFrame: React.FC<FrameProps> = ({
  label,
  children,
  overlay,
  dx = 0,
  viewBox = "60 0 290 270",
}) => (
  <svg
    viewBox={viewBox}
    role="img"
    aria-label={label}
    className="h-full w-full"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#c7d5e0" />
        <stop offset="0.58" stopColor="#e2e8ec" />
        <stop offset="1" stopColor="#ede8e0" />
      </linearGradient>
      <linearGradient id="hs-sill-shadow" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0f172a" stopOpacity="0.22" />
        <stop offset="1" stopColor="#0f172a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="hs-wall-grad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f5f3ef" />
        <stop offset="1" stopColor="#e7e3dc" />
      </linearGradient>
      <linearGradient id="hs-alum-rail" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#eef0f2" />
        <stop offset="0.45" stopColor="#cfd4d9" />
        <stop offset="1" stopColor="#9aa3ab" />
      </linearGradient>
      <pattern id="hs-linen" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0 3 H6 M3 0 V6" stroke="#8a7e6c" strokeWidth="0.3" opacity="0.09" />
      </pattern>
      <clipPath id="hs-glass">
        <rect x={GX} y={GY} width={GW} height={GH} />
      </clipPath>
    </defs>
    <g transform={`translate(${dx} 0)`}>
      {/* Soft architectural ambient shadow below window sill */}
      <polygon points="104,237 296,237 288,255 112,255" fill="url(#hs-sill-shadow)" />

      {/* Recessed matte plaster aperture surround */}
      <rect
        x={104}
        y={16}
        width={192}
        height={214}
        rx={2}
        fill="url(#hs-wall-grad)"
        stroke="#d5cfc6"
        strokeWidth={1}
      />

      {/* 3D recessed drywall reveal jambs (inner depth shadows) */}
      <polygon points="104,16 120,32 120,218 104,230" fill="#dcd7cf" />
      <polygon points="104,16 296,16 280,32 120,32" fill="#d3cdc4" />
      <polygon points="296,16 280,32 280,218 296,230" fill="#eae6df" />

      {/* Matte charcoal aluminum outer frame */}
      <rect x={GX - 3} y={GY - 3} width={GW + 6} height={GH + 6} fill="#2d3237" />

      {/* Glass + animated blind content */}
      <g clipPath="url(#hs-glass)">
        <Sky />
        {children}
        {/* Subtle inner reveal cast shadow from top headrail & left jamb */}
        <rect x={GX} y={GY} width={GW} height={7} fill="#000" opacity={0.14} />
        <rect x={GX} y={GY} width={4} height={GH} fill="#000" opacity={0.07} />
      </g>

      {/* Crisp thin glazing gasket */}
      <rect x={GX} y={GY} width={GW} height={GH} fill="none" stroke="#1f2328" strokeWidth={1.1} />

      {overlay}

      {/* Chamfered stone/timber window sill with subtle top light lip */}
      <rect x={96} y={224} width={208} height={6} rx={1} fill="#f7f4ef" stroke="#d1cbc1" strokeWidth={0.8} />
      <rect x={96} y={230} width={208} height={7} rx={1} fill="#dad3c8" stroke="#c7bfb3" strokeWidth={0.7} />
      <rect x={100} y={237} width={200} height={2.5} fill="#0f172a" opacity={0.14} />
    </g>
  </svg>
);

const Headrail: React.FC<{ fill: string; highlight?: string }> = ({
  fill,
  highlight = "#ffffff",
}) => (
  <g>
    <rect x={GX - 5} y={GY - 7} width={GW + 10} height={11} rx={1.5} fill={fill} />
    <rect x={GX - 5} y={GY - 7} width={GW + 10} height={2.2} rx={1} fill={highlight} opacity={0.28} />
    <rect x={GX - 5} y={GY + 2} width={GW + 10} height={2} fill="#000" opacity={0.22} />
    {/* Minimal anodized side end-caps */}
    <rect x={GX - 5.5} y={GY - 7} width={3} height={11} rx={0.8} fill="#1f2429" opacity={0.35} />
    <rect x={GX + GW + 2.5} y={GY - 7} width={3} height={11} rx={0.8} fill="#1f2429" opacity={0.35} />
  </g>
);

/* ---------- scenes ---------- */

const RomanScene: React.FC = () => (
  <WindowFrame label="Roman blind studio mockup" overlay={<Headrail fill="#d9d2c7" />}>
    <defs>
      <linearGradient id="hs-fold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#efe9de" />
        <stop offset="0.72" stopColor="#dfd5c4" />
        <stop offset="0.92" stopColor="#cbbca4" />
        <stop offset="1" stopColor="#b5a388" />
      </linearGradient>
    </defs>
    <g className="hs-a hs-t0 hs-roman">
      {Array.from({ length: 6 }, (_, i) => {
        const fy = GY + i * 31;
        return (
          <g key={i}>
            <rect x={GX} y={fy} width={GW} height={31} fill="url(#hs-fold)" />
            <rect x={GX} y={fy} width={GW} height={31} fill="url(#hs-linen)" />
            {/* Stitched fiberglass batten pocket seam */}
            <line x1={GX} y1={fy + 28.5} x2={GX + GW} y2={fy + 28.5} stroke="#9c8a6e" strokeWidth={0.7} strokeDasharray="3 2" opacity={0.55} />
            <line x1={GX} y1={fy + 30.8} x2={GX + GW} y2={fy + 30.8} stroke="#6b5c46" strokeWidth={0.8} opacity={0.35} />
          </g>
        );
      })}
      {/* Weighted tailored hem bar */}
      <rect x={GX} y={GY + GH - 6} width={GW} height={6} fill="#c2b39b" />
      <line x1={GX} y1={GY + GH - 6} x2={GX + GW} y2={GY + GH - 6} stroke="#8f7f65" strokeWidth={0.7} opacity={0.6} />
    </g>
  </WindowFrame>
);

const RollerScene: React.FC = () => (
  <WindowFrame
    label="Roller blind studio mockup"
    overlay={
      <>
        {/* Mounting brackets left & right */}
        <rect x={GX - 9} y={GY - 10} width={5} height={15} rx={1} fill="#3a4047" />
        <rect x={GX + GW + 4} y={GY - 10} width={5} height={15} rx={1} fill="#3a4047" />
        {/* Cylindrical fabric roll tube */}
        <rect x={GX - 4} y={GY - 9} width={GW + 8} height={14} rx={7} fill="url(#hs-alum-rail)" />
        <rect x={GX - 4} y={GY - 9} width={GW + 8} height={4.5} rx={2.2} fill="#fff" opacity={0.42} />
        {/* Fabric roll edge ring */}
        <ellipse cx={GX + 1} cy={GY - 2} rx={2.2} ry={5.5} fill="#88929b" opacity={0.5} />
        {/* Stainless beaded clutch chain + wall safety tensioner */}
        <line x1={GX + GW + 11} y1={GY + 2} x2={GX + GW + 11} y2={GY + 118} stroke="#64748b" strokeWidth={1.3} strokeDasharray="1.6 2.8" />
        <line x1={GX + GW + 14.5} y1={GY + 2} x2={GX + GW + 14.5} y2={GY + 118} stroke="#64748b" strokeWidth={1.3} strokeDasharray="1.6 2.8" />
        <rect x={GX + GW + 9.5} y={GY + 116} width={6.5} height={11} rx={2} fill="#d7dce0" stroke="#7c8791" strokeWidth={0.8} />
      </>
    }
  >
    <g className="hs-a hs-t0 hs-roller">
      <rect x={GX} y={GY} width={GW} height={GH} fill="#efece6" />
      <rect x={GX} y={GY} width={GW} height={GH} fill="url(#hs-linen)" />
      {/* Subtle vertical edge light leak gradient */}
      <rect x={GX} y={GY} width={4} height={GH} fill="#fff" opacity={0.28} />
      <rect x={GX + GW - 4} y={GY} width={4} height={GH} fill="#fff" opacity={0.28} />
      {/* Extruded teardrop aluminum weighted bottom rail */}
      <rect x={GX} y={GY + GH - 8} width={GW} height={8} fill="#cfd4d9" />
      <rect x={GX} y={GY + GH - 8} width={GW} height={1.8} fill="#ffffff" opacity={0.6} />
      <rect x={GX} y={GY + GH - 1.5} width={GW} height={1.5} fill="#5c6670" opacity={0.5} />
    </g>
  </WindowFrame>
);

const Mosquito: React.FC = () => (
  <g>
    <g className="hs-a hs-flap">
      <ellipse cx={-1} cy={-3.4} rx={4.2} ry={1.5} fill="#e2e8f0" opacity={0.75} />
    </g>
    <ellipse cx={0} cy={0} rx={5} ry={1.8} fill="#1f2937" />
    <circle cx={6} cy={0} r={1.6} fill="#1f2937" />
    <line x1={7.2} y1={0.2} x2={11} y2={1.7} stroke="#1f2937" strokeWidth={0.6} />
    <path d="M-2 1.6 L-4.5 4.8 M0 1.8 L0 5.4 M2 1.6 L4.5 4.8" stroke="#1f2937" strokeWidth={0.5} fill="none" />
  </g>
);

const MeshScene: React.FC = () => (
  <WindowFrame
    label="Pleated mosquito mesh studio mockup"
    overlay={
      <>
        <rect x={GX - 2} y={GY - 2} width={GW + 4} height={GH + 4} fill="none" stroke="#363c42" strokeWidth={4} />
        {/* Magnetic center meeting pull stile + recessed D-handle */}
        <rect x={GX + GW - 10} y={GY} width={8} height={GH} fill="#2d3237" />
        <line x1={GX + GW - 6} y1={GY + 80} x2={GX + GW - 6} y2={GY + 106} stroke="#cfd4d9" strokeWidth={2} strokeLinecap="round" />
      </>
    }
  >
    <defs>
      <pattern id="hs-mesh" width="3.5" height="3.5" patternUnits="userSpaceOnUse">
        <path d="M3.5 0H0V3.5" fill="none" stroke="#1f2937" strokeWidth="0.48" opacity="0.44" />
      </pattern>
    </defs>
    <g className="hs-fly">
      <g transform="translate(208 108) scale(1.65)">
        <Mosquito />
      </g>
    </g>
    {/* Fine micro-grid mesh + delicate pleat crease lines */}
    <rect x={GX} y={GY} width={GW} height={GH} fill="url(#hs-mesh)" />
    {Array.from({ length: 10 }, (_, i) => (
      <rect
        key={i}
        x={GX + i * 15}
        y={GY}
        width={7.5}
        height={GH}
        fill="#0f172a"
        opacity={0.04}
      />
    ))}
    {/* Kevlar horizontal tension guide cords */}
    <line x1={GX} y1={GY + 46} x2={GX + GW} y2={GY + 46} stroke="#1f2937" strokeWidth={0.5} opacity={0.4} strokeDasharray="3 2" />
    <line x1={GX} y1={GY + 93} x2={GX + GW} y2={GY + 93} stroke="#1f2937" strokeWidth={0.5} opacity={0.4} strokeDasharray="3 2" />
    <line x1={GX} y1={GY + 140} x2={GX + GW} y2={GY + 140} stroke="#1f2937" strokeWidth={0.5} opacity={0.4} strokeDasharray="3 2" />
    <circle className="hs-a hs-ring" cx={208} cy={108} r={14} fill="none" stroke="#475569" strokeWidth={1.3} />
  </WindowFrame>
);

const VerticalScene: React.FC = () => (
  <WindowFrame
    label="Vertical blind studio mockup"
    overlay={
      <>
        <Headrail fill="url(#hs-alum-rail)" />
        {/* Acrylic tilt control wand on right */}
        <line x1={GX + GW + 8} y1={GY + 2} x2={GX + GW + 8} y2={GY + 112} stroke="#cbd5e1" strokeWidth={2.2} />
        <line x1={GX + GW + 7.5} y1={GY + 2} x2={GX + GW + 7.5} y2={GY + 112} stroke="#ffffff" strokeWidth={0.8} opacity={0.7} />
        <rect x={GX + GW + 6} y={GY + 110} width={4} height={9} rx={1.5} fill="#94a3b8" />
      </>
    }
  >
    <defs>
      <linearGradient id="hs-vanefill" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#d3d0c8" />
        <stop offset="0.22" stopColor="#eeece7" />
        <stop offset="0.82" stopColor="#e2dfd8" />
        <stop offset="1" stopColor="#b8b4ab" />
      </linearGradient>
    </defs>
    {Array.from({ length: 8 }, (_, i) => (
      <g
        key={i}
        className="hs-a hs-t0 hs-vane"
        style={{ animationDelay: `${i * 0.06}s` }}
      >
        <rect
          x={GX + i * 20 + 0.8}
          y={GY}
          width={18.2}
          height={GH - 3}
          rx={0.5}
          fill="url(#hs-vanefill)"
          stroke="#aba69c"
          strokeWidth={0.45}
        />
        {/* Sealed internal bottom pocket weight seam */}
        <line
          x1={GX + i * 20 + 1.5}
          y1={GY + GH - 15}
          x2={GX + i * 20 + 18.2}
          y2={GY + GH - 15}
          stroke="#9c968b"
          strokeWidth={0.6}
          opacity={0.55}
        />
      </g>
    ))}
    {/* Stabilizer bead chain linking vane bottoms */}
    <path
      d={`M${GX + 6} ${GY + GH - 11} Q${GX + 20} ${GY + GH - 7} ${GX + 32} ${GY + GH - 11} Q${GX + 48} ${GY + GH - 7} ${GX + 64} ${GY + GH - 11} Q${GX + 80} ${GY + GH - 7} ${GX + 96} ${GY + GH - 11} Q${GX + 112} ${GY + GH - 7} ${GX + 128} ${GY + GH - 11} Q${GX + 144} ${GY + GH - 7} ${GX + 154} ${GY + GH - 11}`}
      fill="none"
      stroke="#64748b"
      strokeWidth={0.9}
      strokeDasharray="1.5 2"
      opacity={0.75}
    />
  </WindowFrame>
);

const PvcScene: React.FC = () => {
  const N = 14;
  const P = GH / N;
  return (
    <WindowFrame label="Waterproof PVC blind studio mockup" overlay={<Headrail fill="#c9d0d6" />}>
      <defs>
        <linearGradient id="hs-pvc" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#eff3f6" />
          <stop offset="1" stopColor="#cbd5de" />
        </linearGradient>
      </defs>
      {Array.from({ length: N }, (_, i) => (
        <g key={i} className="hs-a hs-tc hs-tilt">
          <rect
            x={GX}
            y={GY + i * P + 0.9}
            width={GW}
            height={P - 1.8}
            rx={0.8}
            fill="url(#hs-pvc)"
            stroke="#b5c2cc"
            strokeWidth={0.5}
          />
          <line
            x1={GX}
            y1={GY + i * P + 1.9}
            x2={GX + GW}
            y2={GY + i * P + 1.9}
            stroke="#ffffff"
            strokeWidth={0.9}
            opacity={0.85}
          />
        </g>
      ))}
      {/* Twin woven ladder cords */}
      <line x1={GX + 26} y1={GY} x2={GX + 26} y2={GY + GH} stroke="#94a3b8" strokeWidth={1.3} />
      <line x1={GX + GW - 26} y1={GY} x2={GX + GW - 26} y2={GY + GH} stroke="#94a3b8" strokeWidth={1.3} />
      {/* Subtle clear moisture droplets */}
      {[
        { x: GX + 36, d: 0 },
        { x: GX + 96, d: 1.0 },
        { x: GX + 128, d: 1.85 },
      ].map((drop) => (
        <ellipse
          key={drop.x}
          className="hs-a hs-drop"
          style={{ animationDelay: `${drop.d}s` }}
          cx={drop.x}
          cy={GY + 8}
          rx={1.8}
          ry={2.8}
          fill="#bae6fd"
          stroke="#7dd3fc"
          strokeWidth={0.6}
        />
      ))}
    </WindowFrame>
  );
};

const HoneycombScene: React.FC = () => (
  <WindowFrame
    label="Honeycomb cellular blind studio mockup"
    overlay={
      <>
        <Headrail fill="#b5aca0" />
        {/* Clean architectural technical callout inset showing true hex cells */}
        <defs>
          <clipPath id="hs-loupe">
            <circle cx={302} cy={172} r={29} />
          </clipPath>
        </defs>
        <line x1={274} y1={148} x2={284} y2={156} stroke="#64748b" strokeWidth={1} strokeDasharray="2 2" />
        <circle cx={302} cy={172} r={29} fill="#f4f1ec" />
        <g clipPath="url(#hs-loupe)">
          {[-2, -1, 0, 1, 2].map((k) => (
            <polygon
              key={k}
              transform={`translate(302 ${172 + 21 * k})`}
              points="-21,0 -10.5,-10.5 10.5,-10.5 21,0 10.5,10.5 -10.5,10.5"
              fill="#eae3d6"
              stroke="#9a8d79"
              strokeWidth={1.6}
            />
          ))}
        </g>
        <circle cx={302} cy={172} r={29} fill="none" stroke="#475569" strokeWidth={1.4} />
        <text x={302} y={211} textAnchor="middle" fontSize={7} fontWeight={600} fill="#64748b" letterSpacing="0.06em">
          CELL SECTION
        </text>
      </>
    }
  >
    <defs>
      <linearGradient id="hs-cell" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f3eee4" />
        <stop offset="0.55" stopColor="#e5dccb" />
        <stop offset="1" stopColor="#d1c4ae" />
      </linearGradient>
    </defs>
    <g className="hs-a hs-t0 hs-honey">
      {Array.from({ length: 10 }, (_, i) => (
        <rect
          key={i}
          x={GX}
          y={GY + i * 18.6}
          width={GW}
          height={18.6}
          fill="url(#hs-cell)"
          stroke="#b8ab95"
          strokeWidth={0.55}
        />
      ))}
      <rect x={GX} y={GY + GH - 6} width={GW} height={6} fill="#a89b87" />
      {/* Translucent cordless grip handle */}
      <rect x={GX + GW / 2 - 9} y={GY + GH - 5} width={18} height={3.5} rx={1.5} fill="#ffffff" opacity={0.72} />
    </g>
  </WindowFrame>
);

const SkylightScene: React.FC = () => (
  <svg
    viewBox="30 0 340 270"
    role="img"
    aria-label="Skylight tension blind studio mockup"
    className="h-full w-full"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#bccbd8" />
        <stop offset="1" stopColor="#e8edf0" />
      </linearGradient>
      <linearGradient id="hs-beamg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fef3c7" stopOpacity="0.34" />
        <stop offset="1" stopColor="#fef3c7" stopOpacity="0" />
      </linearGradient>
      <pattern id="hs-pleat" width="4" height="8" patternUnits="userSpaceOnUse">
        <rect width="4" height="8" fill="#eee9df" />
        <rect y="6" width="4" height="2" fill="#d3cab9" />
      </pattern>
      <clipPath id="hs-skyglass">
        <polygon points="132,44 268,44 300,200 100,200" />
      </clipPath>
    </defs>
    {/* Soft natural daylight beam wash */}
    <polygon className="hs-beam" points="78,214 322,214 388,268 12,268" fill="url(#hs-beamg)" />
    {/* Recessed plaster skylight shaft well */}
    <polygon points="116,28 284,28 324,214 76,214" fill="#ece8e1" stroke="#cec8be" strokeWidth={1.1} />
    <polygon points="116,28 132,44 100,200 76,214" fill="#dcd6cc" />
    <polygon points="284,28 268,44 300,200 324,214" fill="#f3f0ea" />
    <g clipPath="url(#hs-skyglass)">
      <rect x={90} y={40} width={220} height={170} fill="url(#hs-sky)" />
      {/* Subtle cross skylight glazing bar */}
      <line x1={200} y1={40} x2={200} y2={205} stroke="#363c42" strokeWidth={2.5} opacity={0.45} />
      <g className="hs-skyshade">
        <rect x={90} y={44} width={220} height={156} fill="url(#hs-pleat)" />
        <rect x={90} y={196} width={220} height={7} fill="#a89e8e" />
      </g>
    </g>
    <polygon points="132,44 268,44 300,200 100,200" fill="none" stroke="#2d3237" strokeWidth={2.4} />
    {/* Parallel braided steel tension guide cables */}
    <polyline points="136,44 106,200" fill="none" stroke="#64748b" strokeWidth={1.6} />
    <polyline points="264,44 294,200" fill="none" stroke="#64748b" strokeWidth={1.6} />
  </svg>
);

const WoodenScene: React.FC = () => {
  const N = 12;
  const P = GH / N;
  return (
    <WindowFrame
      label="Wooden Venetian blind studio mockup"
      overlay={
        <>
          <Headrail fill="#5a3b24" highlight="#c89468" />
          {/* Right-side braided cords + timber acorn tassels */}
          <line x1={GX + GW + 9} y1={GY + 2} x2={GX + GW + 9} y2={GY + 62} stroke="#8f7254" strokeWidth={0.9} />
          <line x1={GX + GW + 13} y1={GY + 2} x2={GX + GW + 13} y2={GY + 70} stroke="#8f7254" strokeWidth={0.9} />
          <path d={`M${GX + GW + 7} ${GY + 62} h4 l-0.6 7 h-2.8 z`} fill="#6b4428" />
          <path d={`M${GX + GW + 11} ${GY + 70} h4 l-0.6 7 h-2.8 z`} fill="#6b4428" />
        </>
      }
    >
      <defs>
        <linearGradient id="hs-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a66f41" />
          <stop offset="0.45" stopColor="#85532c" />
          <stop offset="1" stopColor="#5e3a1e" />
        </linearGradient>
      </defs>
      {Array.from({ length: N }, (_, i) => {
        const y = GY + i * P + 1;
        return (
          <g
            key={i}
            className="hs-a hs-tc hs-tilt"
            style={{ animationDelay: `${i * 0.045}s` }}
          >
            <rect x={GX} y={y} width={GW} height={P - 2} rx={0.6} fill="url(#hs-wood)" />
            <rect x={GX} y={y} width={GW} height={1.4} fill="#d7a77c" opacity={0.7} />
            <path
              d={`M${GX + 8 + ((i * 37) % 68)} ${y + 5.5} h${32 + ((i * 13) % 36)} M${GX + 22 + ((i * 53) % 74)} ${y + 9.2} h${26 + ((i * 7) % 28)}`}
              stroke="#3f2511"
              strokeOpacity={0.38}
              strokeWidth={0.7}
              fill="none"
            />
          </g>
        );
      })}
      {/* Iconic wide woven linen cloth ladder tapes */}
      <rect x={GX + 26} y={GY} width={7} height={GH} fill="#ece4d6" opacity={0.94} stroke="#cfc2ae" strokeWidth={0.5} />
      <rect x={GX + GW - 33} y={GY} width={7} height={GH} fill="#ece4d6" opacity={0.94} stroke="#cfc2ae" strokeWidth={0.5} />
    </WindowFrame>
  );
};

const ZebraScene: React.FC = () => (
  <WindowFrame
    label="Zebra day-night blind studio mockup"
    overlay={
      <>
        {/* Curved brushed aluminum rounded cassette */}
        <path
          d={`M${GX - 5} ${GY + 3} Q${GX - 5} ${GY - 8} ${GX + 6} ${GY - 8} H${GX + GW - 6} Q${GX + GW + 5} ${GY - 8} ${GX + GW + 5} ${GY + 3} V${GY + 5} H${GX - 5} Z`}
          fill="url(#hs-alum-rail)"
          stroke="#9aa3ab"
          strokeWidth={0.6}
        />
        <line x1={GX + 2} y1={GY - 4} x2={GX + GW - 2} y2={GY - 4} stroke="#ffffff" strokeWidth={1} opacity={0.55} />
        {/* Beaded loop chain */}
        <line x1={GX + GW + 11} y1={GY + 4} x2={GX + GW + 11} y2={GY + 118} stroke="#64748b" strokeWidth={1.3} strokeDasharray="1.6 2.8" />
        <line x1={GX + GW + 14.5} y1={GY + 4} x2={GX + GW + 14.5} y2={GY + 118} stroke="#64748b" strokeWidth={1.3} strokeDasharray="1.6 2.8" />
      </>
    }
  >
    <defs>
      <pattern id="hs-voile" width="3" height="10" patternUnits="userSpaceOnUse">
        <line x1="1.5" y1="0" x2="1.5" y2="10" stroke="#9ca3af" strokeWidth="0.4" opacity="0.4" />
      </pattern>
    </defs>
    {/* Rear sliding opaque woven bands */}
    <g className="hs-zebra">
      {[0, 2, 4, 6, 8, 10].map((i) => (
        <g key={i}>
          <rect x={GX} y={GY + i * 15.5} width={GW} height={15.5} fill="#d7d1c6" />
          <rect x={GX} y={GY + i * 15.5} width={GW} height={15.5} fill="url(#hs-linen)" />
        </g>
      ))}
    </g>
    {/* Front alternating opaque weave + sheer voile bands */}
    {Array.from({ length: 12 }, (_, i) => (
      <g key={i}>
        <rect
          x={GX}
          y={GY + i * 15.5}
          width={GW}
          height={15.5}
          fill={i % 2 === 0 ? "#ede8df" : "url(#hs-voile)"}
          fillOpacity={i % 2 === 0 ? 1 : 0.72}
        />
        {i % 2 === 0 && (
          <line x1={GX} y1={GY + (i + 1) * 15.5} x2={GX + GW} y2={GY + (i + 1) * 15.5} stroke="#a39b8e" strokeWidth={0.5} opacity={0.6} />
        )}
      </g>
    ))}
    {/* Curved double-layer weighted bottom bar */}
    <path
      d={`M${GX} ${GY + GH - 9} H${GX + GW} V${GY + GH - 3} Q${GX + GW} ${GY + GH} ${GX + GW - 5} ${GY + GH} H${GX + 5} Q${GX} ${GY + GH} ${GX} ${GY + GH - 3} Z`}
      fill="url(#hs-alum-rail)"
    />
  </WindowFrame>
);

const MotorScene: React.FC = () => (
  <WindowFrame
    dx={-42}
    viewBox="46 0 306 270"
    label="Motorised smart blind studio mockup"
    overlay={
      <>
        {/* Brushed aluminum tubular motor cassette */}
        <rect x={GX - 5} y={GY - 8} width={GW + 10} height={13} rx={6.5} fill="url(#hs-alum-rail)" />
        <rect x={GX + GW + 3} y={GY - 8} width={12} height={13} rx={3} fill="#1f2429" />
        <circle className="hs-led" cx={GX + GW + 9} cy={GY - 1.5} r={1.6} fill="#38bdf8" />

        {/* Clean minimal status chip (centered neatly over phone) */}
        <g className="hs-say1">
          <rect x={304} y={34} width={80} height={20} rx={10} fill="#18181b" />
          <circle cx={315} cy={44} r={2.2} fill="#38bdf8" />
          <text x={349} y={47} fontSize={7.4} fontWeight={600} fill="#fafafa" textAnchor="middle">
            Closing…
          </text>
        </g>
        <g className="hs-say2">
          <rect x={304} y={34} width={80} height={20} rx={10} fill="#18181b" />
          <circle cx={315} cy={44} r={2.2} fill="#22c55e" />
          <text x={349} y={47} fontSize={7.4} fontWeight={600} fill="#fafafa" textAnchor="middle">
            Opening…
          </text>
        </g>

        {/* Sleek minimalist smartphone controller */}
        <rect x={308} y={62} width={72} height={140} rx={14} fill="#18181b" stroke="#52525b" strokeWidth={1.6} />
        <rect x={313} y={67} width={62} height={130} rx={10} fill="#0f172a" />
        {/* Dynamic island notch */}
        <rect x={334} y={71} width={20} height={4.5} rx={2.25} fill="#020617" />
        <text x={344} y={88} fontSize={7.2} fontWeight={600} fill="#cbd5e1" textAnchor="middle">
          Living room
        </text>
        <text x={344} y={96} fontSize={5.8} fill="#64748b" textAnchor="middle">
          Blackout roller
        </text>
        <rect x={339} y={104} width={10} height={60} rx={5} fill="#1e293b" />
        <rect className="hs-a hs-t0 hs-roller" x={339} y={104} width={10} height={60} rx={5} fill="#38bdf8" />
        <circle className="hs-a hs-knob" cx={344} cy={106} r={5.8} fill="#f8fafc" />
        <rect x={322} y={173} width={44} height={14} rx={7} fill="#1e293b" stroke="#334155" strokeWidth={0.7} />
        <text x={344} y={182.5} fontSize={6.5} fontWeight={600} fill="#e2e8f0" textAnchor="middle">
          07:00 AM
        </text>
      </>
    }
  >
    <g className="hs-a hs-t0 hs-roller">
      <rect x={GX} y={GY} width={GW} height={GH} fill="#e7eaee" />
      <rect x={GX} y={GY} width={GW} height={GH} fill="url(#hs-linen)" />
      <rect x={GX} y={GY + GH - 8} width={GW} height={8} fill="#b8c0c9" />
    </g>
  </WindowFrame>
);

const MeasureScene: React.FC = () => (
  <WindowFrame
    label="Architectural window measurement elevation"
    overlay={
      <g className="text-neutral-800 dark:text-neutral-200" stroke="currentColor" fill="none" strokeWidth={1.1}>
        <path className="hs-draw" pathLength={100} d="M110 10 H290" />
        <path className="hs-draw" pathLength={100} d="M312 16 V230" />
        {/* Architectural 45° tick slashes & extension lines */}
        <g className="hs-fade" strokeWidth={0.9}>
          <path d="M110 4 V16 M290 4 V16 M302 16 H318 M302 230 H318" opacity={0.65} />
          <path d="M107 13 L113 7 M287 13 L293 7 M309 19 L315 13 M309 233 L315 227" strokeWidth={1.3} />
        </g>
        <g className="hs-fade" fill="currentColor" stroke="none" fontSize={9} fontWeight={600} fontFamily="JetBrains Mono, ui-monospace, monospace">
          <text x={200} y={7} textAnchor="middle">1200 mm</text>
          <text x={327} y={124} textAnchor="middle" transform="rotate(90 327 124)">1500 mm</text>
        </g>
      </g>
    }
  />
);

const SCENES: Record<SceneKey, { Art: React.FC; accent: string }> = {
  roman: { Art: RomanScene, accent: "#d9a66b" },
  roller: { Art: RollerScene, accent: "#60a5fa" },
  mesh: { Art: MeshScene, accent: "#34d399" },
  vertical: { Art: VerticalScene, accent: "#a78bfa" },
  pvc: { Art: PvcScene, accent: "#22d3ee" },
  honeycomb: { Art: HoneycombScene, accent: "#f59e0b" },
  skylight: { Art: SkylightScene, accent: "#38bdf8" },
  wooden: { Art: WoodenScene, accent: "#d97706" },
  zebra: { Art: ZebraScene, accent: "#a8a29e" },
  motor: { Art: MotorScene, accent: "#2dd4bf" },
  measure: { Art: MeasureScene, accent: "#fbbf24" },
};

type Slide = {
  id: number;
  title: string;
  description: string;
  scene: SceneKey;
  features: string[];
};

const Hero: React.FC = () => {
  const { get } = useSiteSettings();
  const [activeSlide, setActiveSlide] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const phoneNumber = get("phone_number") || "+91 9738101408";

  const stats: Stat[] = [
    { value: "500+", label: "Happy Clients", icon: Users },
    { value: "24h", label: "Installation", icon: Zap },
    { value: "5 Years", label: "Warranty", icon: ShieldCheck },
    { value: "4.9", label: "Rating", icon: Star },
  ];

  const slides: Slide[] = [
    {
      id: 1,
      title: "Roman Blinds",
      description: "Soft fabric folds that add a touch of luxury",
      scene: "roman",
      features: ["Luxurious Fabrics", "Soft Folding", "Decorative"],
    },
    {
      id: 8,
      title: "Roller Blinds",
      description: "Perfect light control with premium fabrics",
      scene: "roller",
      features: ["UV Protection", "Remote Control", "Child Safe"],
    },
    {
      id: 2,
      title: "Mosquito Nets",
      description: "Invisible protection with fine mesh",
      scene: "mesh",
      features: ["Fine Mesh", "Easy Cleaning", "Custom Fit"],
    },
    {
      id: 3,
      title: "Vertical Blinds",
      description: "Elegant solutions for large windows",
      scene: "vertical",
      features: ["Space Saving", "Easy Control", "Elegant Look"],
    },
    {
      id: 4,
      title: "PVC Blinds",
      description: "Durable and moisture-resistant, ideal for wet areas",
      scene: "pvc",
      features: ["Waterproof", "Easy Wipe", "Mold Resistant"],
    },
    {
      id: 5,
      title: "Honeycomb Blinds",
      description: "Cellular design for superior thermal insulation",
      scene: "honeycomb",
      features: ["Energy Saving", "Sound Absorbing", "Blackout Options"],
    },
    {
      id: 6,
      title: "Skylight Blinds",
      description: "Specialized control for roof windows and attics",
      scene: "skylight",
      features: ["Thermal Comfort", "Perfect Fit", "Glare Reduction"],
    },
    {
      id: 7,
      title: "Wooden Blinds",
      description: "Classic natural wood for a warm, timeless aesthetic",
      scene: "wooden",
      features: ["Real Wood", "Natural Grain", "Robust Slats"],
    },
    {
      id: 9,
      title: "Zebra Blinds",
      description: "Alternating sheer and solid stripes for modern light control",
      scene: "zebra",
      features: ["Day & Night", "Dual Layer", "Modern Style"],
    },
    {
      id: 10,
      title: "Motorised Solutions",
      description: "Smart automation for effortless convenience",
      scene: "motor",
      features: ["Voice Control", "App Enabled", "Scheduling"],
    },
    {
      id: 11,
      title: "Free Measurement",
      description: "We measure every window on site, down to the millimetre",
      scene: "measure",
      features: ["On-site Visit", "Millimetre Precise", "No Charge"],
    },
  ];

  const current = slides[activeSlide];
  const { Art, accent } = SCENES[current.scene];

  const benefits = [
    {
      icon: Ruler,
      text: "Free Measurement",
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-100 dark:bg-blue-900/30",
    },
    {
      icon: CheckCircle,
      text: "Certified Quality",
      color: "text-green-600 dark:text-green-400",
      bgColor: "bg-green-100 dark:bg-green-900/30",
    },
    {
      icon: Clock,
      text: "Fast Installation",
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-100 dark:bg-amber-900/30",
    },
    {
      icon: Shield,
      text: "5-Year Warranty",
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-100 dark:bg-purple-900/30",
    },
  ];

  const nextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % slides.length);
  };

  const prevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const HERO_TAGLINES = [
    "Sunlight Negotiated.",
    "Privacy Perfected.",
    "Mosquitoes Evicted.",
    "Naps Protected.",
  ];
  const [taglineIdx, setTaglineIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTaglineIdx((prev) => (prev + 1) % HERO_TAGLINES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [HERO_TAGLINES.length]);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, SLIDE_MS);
    return () => clearInterval(interval);
  }, [activeSlide, slides.length]);

  return (
    <section
      ref={containerRef}
      className="relative lg:min-h-[calc(100vh-4rem)] lg:flex lg:items-center bg-white dark:bg-neutral-950 overflow-hidden"
    >
      {/* Smooth-fading WhatsApp-style curtains & blinds doodle wallpaper */}
      <PageDoodleBackdrop animate className="absolute inset-0 z-0" />

      <div className="relative z-10 w-full">
        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 sm:pt-10 sm:pb-14 lg:pt-12 lg:pb-16">
          {/* Navbar-matched compact badge row */}
          <div className="flex flex-wrap items-center gap-2 mb-4 sm:mb-5 animate-fade-up">
            {/* Need Help Badge */}
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full
    bg-neutral-100 dark:bg-neutral-900
    border border-neutral-200 dark:border-neutral-800 shrink-0"
            >
              <MailQuestion className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium text-neutral-700 dark:text-neutral-300 whitespace-nowrap">
                Need Help?
              </span>
            </div>

            {/* Call Badge */}
            <a
              href={`tel:${phoneNumber}`}
              title={`Call ${phoneNumber}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full
      bg-neutral-900 dark:bg-white
      text-white dark:text-neutral-900
      text-[11px] sm:text-xs font-semibold
      hover:bg-neutral-800 dark:hover:bg-neutral-100
      active:scale-95 transition-colors shrink-0"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600 shrink-0" />
              <span className="whitespace-nowrap">Call Now</span>
            </a>

            {/* Brand & Location */}
            <div className="inline-flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] sm:text-xs font-bold tracking-[0.1em] uppercase text-neutral-900 dark:text-white whitespace-nowrap">
                Decor Drapes Instyle
              </span>
              <span className="h-3 w-px bg-neutral-300 dark:bg-neutral-700 shrink-0" />
              <span className="text-[11px] sm:text-xs font-medium text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                Curtains Bangalore
              </span>
            </div>
          </div>

          {/* Updated Layout: Stack vertically on mobile, grid on desktop */}
          <div className="flex flex-col lg:grid lg:grid-cols-2 gap-7 sm:gap-8 lg:gap-12 items-center">
            {/* Left Column - Content - Now comes first on mobile */}
            <div className="w-full lg:order-1">
              {/* Heading Hierarchy */}
              <div className="mb-5 sm:mb-6">
                {/* Designer Typography Heading — balanced scale matching Navbar */}
                <h1 className="text-[2rem] sm:text-4xl md:text-[2.75rem] lg:text-[3.25rem] font-semibold tracking-[-0.03em] leading-[1.12] mb-3 sm:mb-4 animate-fade-up delay-100">
                  <span className="block text-neutral-900 dark:text-white font-display">
                    Windows Dressed.
                  </span>
                  <span
                    key={taglineIdx}
                    className="inline-block font-display font-semibold tracking-[-0.025em] leading-[1.18] pb-1.5 sm:pb-2 text-[#058dd0] dark:text-[#4db8ee] animate-hero-word"
                  >
                    {HERO_TAGLINES[taglineIdx]}
                  </span>
                </h1>

                <p className="text-[13px] sm:text-[15px] lg:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-lg mb-5 sm:mb-6 font-normal animate-fade-up delay-150">
                  Custom curtains, blinds &amp; mesh across Bengaluru.
                  <br />
                  No bedsheet curtains. Free visit &amp;{" "}
                  <span className="whitespace-nowrap font-semibold text-neutral-900 dark:text-neutral-200 underline decoration-emerald-500/40 decoration-2 underline-offset-4">
                    5-year warranty.
                  </span>
                </p>
              </div>

              {/* Infinite Horizontal Scroll Badges (tablet/desktop only to keep mobile above-the-fold crisp) */}
              <div className="hidden sm:block relative mb-6 overflow-hidden animate-fade-up delay-200">
                <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-white dark:from-neutral-950 to-transparent z-10" />
                <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white dark:from-neutral-950 to-transparent z-10" />

                <div className="flex animate-scroll-horizontal hover:pause-scroll" style={{ width: "max-content" }}>
                  {[0, 1].map((copy) => (
                    <div key={`badge-group-${copy}`} className="flex gap-3 pr-3">
                      {/* Benefits */}
                      {benefits.map((item, index) => (
                        <div
                          key={`benefit-${copy}-${index}`}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium min-w-max border border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                        >
                          <item.icon className={`w-3.5 h-3.5 ${item.color}`} />
                          <span>{item.text}</span>
                        </div>
                      ))}

                      {/* Stats */}
                      {stats.map((item, index) => {
                        const Icon = item.icon;

                        return (
                          <div
                            key={`stat-${copy}-${index}`}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold min-w-max border border-neutral-200 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300"
                          >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${
                              index % 4 === 0
                                ? "text-purple-600 dark:text-purple-400"
                                : index % 4 === 1
                                  ? "text-pink-600 dark:text-pink-400"
                                  : index % 4 === 2
                                    ? "text-indigo-600 dark:text-indigo-400"
                                    : "text-teal-600 dark:text-teal-400"
                            }`} />
                            <span className="whitespace-nowrap">
                              {item.value} {item.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Scene animations */}
              <style>{SCENE_CSS}</style>

              {/* Scroll animation */}
              <style>
                {`
                  @keyframes scroll-horizontal {
                    0% { transform: translateX(0%); }
                    100% { transform: translateX(-50%); }
                  }

                  .animate-scroll-horizontal {
                    animation: scroll-horizontal 40s linear infinite;
                  }

                  .hover\\:pause-scroll:hover {
                    animation-play-state: paused;
                  }

                  @keyframes hero-word-swap {
                    0% { opacity: 0; transform: translate3d(0, 8px, 0); }
                    100% { opacity: 1; transform: translate3d(0, 0, 0); }
                  }

                  .animate-hero-word {
                    animation: hero-word-swap 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
                  }

                  @media (prefers-reduced-motion: reduce) {
                    .animate-hero-word { animation: none !important; }
                  }
                `}
              </style>

              {/* CTA Buttons - Navbar-matched compact pills */}
              <div className="flex flex-wrap items-center gap-2 justify-start animate-fade-up delay-250">
                <Link
                  to="/products"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-[13px] bg-[#0fa5e5] text-white font-semibold rounded-full hover:bg-[#0b8fc5] transition-colors active:scale-95"
                >
                  <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">View Products</span>
                </Link>

                <Link
                  to="/catalogue"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-[13px] bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold rounded-full hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-colors active:scale-95"
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0 text-amber-400 dark:text-amber-600" />
                  <span className="whitespace-nowrap">Catalogue</span>
                </Link>

                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-[13px] bg-transparent border border-[#c78d2e] text-[#b47a1f] dark:text-[#f59e0b] font-semibold rounded-full hover:bg-[#c78d2e]/10 transition-colors active:scale-95"
                >
                  <Quote className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-nowrap">Ask for Estimate</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </Link>
              </div>

              <p className="hidden sm:block mt-4 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 animate-fade-up delay-300">
                Free swatch visit across Bengaluru, or walk into our Bangalore Curtains showroom.
              </p>
            </div>
            {/* Right Column - Carousel - Comes after content on mobile */}
            <div className="w-full lg:order-2 mt-1 lg:mt-0 animate-fade-up delay-150">
              <div className="relative">
                {/* Stage: the window floats straight on the hero, no card or frame */}
                <div className="relative h-[270px] sm:h-[380px] lg:h-[430px]">
                  <div key={current.id} className="absolute inset-0 animate-scene-glide">
                    <div className="relative h-full w-full">
                      <Art />
                    </div>

                    {/* Floating feature chips (tablet and desktop) */}
                    <div className="hidden md:block">
                      {current.features.map((feature, i) => (
                        <span key={feature} className="absolute inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border border-neutral-200/80 dark:border-neutral-800/80 shadow-lg text-xs xl:text-sm font-medium text-neutral-800 dark:text-neutral-100 animate-chip-float" style={{
                          top: ["14%", "42%", "68%"][i],
                          left: ["2%", "0%", "5%"][i],
                        }}>
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: accent }}
                          />
                          {feature}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Caption + arrows */}
                <div className="mt-2 flex items-end justify-between gap-4">
                  <div className="min-w-0">
                    <div key={current.id} className="animate-scene-glide">
                      <h3 className="text-2xl lg:text-3xl font-bold text-neutral-900 dark:text-white">
                        {current.title}
                      </h3>
                      <p className="mt-1 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-md">
                        {current.description}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 md:hidden">
                        {current.features.map((feature) => (
                          <span
                            key={feature}
                            className="px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300"
                          >
                            {feature}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={prevSlide}
                      aria-label="Previous product"
                      className="w-10 h-10 rounded-full flex items-center justify-center bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:shadow-lg transition-all duration-200"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      onClick={nextSlide}
                      aria-label="Next product"
                      className="w-10 h-10 rounded-full flex items-center justify-center bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 hover:shadow-lg transition-all duration-200"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </div>

                {/* Progress dots (active one fills while the slide plays) */}
                <div className="mt-5 flex items-center gap-1.5">
                  {slides.map((s, i) => (
                    <button
                      key={s.id}
                      onClick={() => setActiveSlide(i)}
                      aria-label={`Show ${s.title}`}
                      className={`relative h-1.5 rounded-full overflow-hidden bg-neutral-300 dark:bg-neutral-700 transition-all duration-300 ${i === activeSlide
                        ? "w-8"
                        : "w-1.5 hover:bg-neutral-400 dark:hover:bg-neutral-500"
                        }`}
                    >
                      {i === activeSlide && (
                        <span className="hs-prog absolute inset-0 bg-neutral-900 dark:bg-white" />
                      )}
                    </button>
                  ))}
                </div>
              </div>


            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;