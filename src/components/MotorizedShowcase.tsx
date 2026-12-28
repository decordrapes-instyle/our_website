import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Zap,
  Wifi,
  Volume2,
  Smartphone,
  Clock,
  ShieldCheck,
  ArrowRight,
  Sliders,
  Check,
} from "lucide-react";
import { MOTOR_BRANDS, MotorBrand } from "../data/motorBrands";

const MOTORIZED_SOLUTIONS = [
  {
    title: "Motorised Curtain Tracks",
    tag: "Sheer & Blackout",
    description:
      "Silent belt-driven straight or curved tracks with gentle pull-to-start motion.",
    points: ["Ripples, eyelets & pinch pleats", "Up to 100 kg fabric load", "Works manually in power cuts"],
  },
  {
    title: "Motorised Roller & Zebra",
    tag: "Battery or Hardwired",
    description:
      "Rechargeable wire-free lithium motors for finished homes, or concealed AC drives.",
    points: ["Zero hanging chains", "Sync multiple blinds on 1 remote", "Custom favourite stops"],
  },
  {
    title: "Venetian, Skylight & Industrial",
    tag: "High-Torque Drives",
    description:
      "Precision slat tilting and heavy-duty tension drives for large glass facades.",
    points: ["Fine glare angle tilt", "Heat & UV control", "Somfy & Novo options"],
  },
];

const MotorLogoMark: React.FC<{ brand: MotorBrand }> = ({ brand }) => {
  const baseClass = `${brand.sizeClass} object-contain shrink-0 transition-transform duration-200 group-hover:scale-105`;

  if (brand.darkLogo) {
    return (
      <>
        <img
          src={brand.lightLogo}
          alt={brand.name}
          decoding="async"
          className={`${baseClass} dark:hidden`}
        />
        <img
          src={brand.darkLogo}
          alt={brand.name}
          decoding="async"
          className={`${baseClass} hidden dark:block`}
        />
      </>
    );
  }

  return (
    <img
      src={brand.lightLogo}
      alt={brand.name}
      decoding="async"
      className={`${baseClass} ${brand.invertOnLight ? "invert dark:invert-0" : ""}`}
    />
  );
};

export const MotorizedShowcase: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const [selectedBrandId, setSelectedBrandId] = useState<string>(MOTOR_BRANDS[0].id);
  const activeBrand =
    MOTOR_BRANDS.find((b) => b.id === selectedBrandId) || MOTOR_BRANDS[0];

  return (
    <section
      id="motorised"
      className="py-10 sm:py-14 border-y border-neutral-200/80 dark:border-neutral-800/80"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold mb-2">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span>Smart Window Automation</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-neutral-900 dark:text-white font-display">
            Motorised Solutions &amp; Motor Brands
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
            Control blinds, curtains, wooden Venetians, and skylights via remote, app, or voice with Somfy, Dooya, Wistar, and Novo.
          </p>
        </div>

        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#058dd0] hover:bg-[#0373ab] text-white text-sm font-semibold transition-colors"
          >
            <span>Ask for Motorised Estimate</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-sm font-medium transition-colors"
          >
            <span>Browse Catalogue</span>
          </Link>
        </div>
      </div>

      {/* Key Automation Highlights (whitespace + icons, no enclosing cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pb-10 border-b border-neutral-200/70 dark:border-neutral-800/70">
        {[
          { icon: Smartphone, label: "App & Voice", sub: "Alexa, Google & Tuya" },
          { icon: Sliders, label: "Group Control", sub: "Up to 15 windows together" },
          { icon: Volume2, label: "Quiet Drive", sub: "Under 30 to 38 dB" },
          { icon: Clock, label: "Auto Timers", sub: "Sunrise & dusk schedules" },
        ].map((feat) => (
          <div key={feat.label} className="flex items-center gap-3">
            <feat.icon className="w-5 h-5 text-[#058dd0] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                {feat.label}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                {feat.sub}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Bare Motor Brand Selector Tabs in Whitespace */}
      <div className="py-8">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500 dark:text-neutral-400 mb-5">
          Select a motor brand to inspect specifications
        </p>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-neutral-200 dark:border-neutral-800">
          {MOTOR_BRANDS.map((brand) => {
            const isSelected = brand.id === activeBrand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => setSelectedBrandId(brand.id)}
                className={`group text-left pb-4 border-b-2 transition-all duration-200 flex flex-col gap-3 ${
                  isSelected
                    ? "border-[#058dd0]"
                    : "border-transparent opacity-90 hover:opacity-100"
                }`}
              >
                <div className="h-10 flex items-center">
                  <MotorLogoMark brand={brand} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                    {brand.name}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {brand.badge}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Brand Specs in Open Whitespace */}
        <div className="pt-8 grid md:grid-cols-[1.2fr_1fr] gap-8 items-start">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-xl font-bold text-neutral-900 dark:text-white">
                {activeBrand.name} Motor Systems
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                {activeBrand.torqueRange}
              </span>
            </div>
            <p className="text-xs font-medium text-[#0373ab] dark:text-[#4db8ee]">
              {activeBrand.origin}
            </p>
            <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-300 leading-relaxed max-w-xl">
              {activeBrand.summary}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-6 md:border-l md:border-neutral-200 dark:md:border-neutral-800 md:pl-8">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2.5">
                Best Paired With
              </p>
              <ul className="space-y-1.5">
                {activeBrand.idealFor.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-2.5">
                Controls &amp; Protocols
              </p>
              <ul className="space-y-1.5">
                {activeBrand.protocols.map((proto) => (
                  <li
                    key={proto}
                    className="flex items-center gap-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300"
                  >
                    <Wifi className="w-3.5 h-3.5 text-[#058dd0] shrink-0" />
                    <span>{proto}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Solution Applications (whitespace + top rule, no nested card boxes) */}
      {!compact && (
        <div className="pt-8 border-t border-neutral-200/70 dark:border-neutral-800/70 grid md:grid-cols-3 gap-8">
          {MOTORIZED_SOLUTIONS.map((sol) => (
            <div key={sol.title} className="space-y-3">
              <div>
                <span className="text-[11px] font-mono font-semibold text-[#0373ab] dark:text-[#4db8ee] uppercase tracking-wider">
                  {sol.tag}
                </span>
                <h4 className="mt-1 text-lg font-semibold text-neutral-900 dark:text-white">
                  {sol.title}
                </h4>
                <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {sol.description}
                </p>
              </div>
              <ul className="space-y-1.5 pt-2">
                {sol.points.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-center gap-2 text-xs sm:text-sm text-neutral-700 dark:text-neutral-300"
                  >
                    <Check className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default MotorizedShowcase;
