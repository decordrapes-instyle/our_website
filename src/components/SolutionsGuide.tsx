import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Blinds,
  Columns3,
  Layers,
  Shield,
  Zap,
  Building2,
  Check,
  ArrowRight,
  Sun,
} from "lucide-react";
import { MOTOR_BRANDS } from "../data/motorBrands";

interface SolutionTab {
  id: string;
  label: string;
  shortLabel: string;
  headline: string;
  description: string;
  image: string;
  icon: React.ReactNode;
  bestFor: string[];
  varieties: { name: string; note: string }[];
  ctaLabel: string;
  ctaTo: string;
}

const SOLUTIONS: SolutionTab[] = [
  {
    id: "blinds",
    label: "Zebra, Roller & Roman Blinds",
    shortLabel: "Blinds",
    headline: "Custom blinds sized to your exact window frame.",
    description:
      "Pick Zebra day-night stripes, blackout Rollers for bedrooms, soft Roman fabric folds, or Honeycomb heat insulation.",
    image: "/images/windows/zebra-roller-blinds.jpg",
    icon: <Blinds className="w-4 h-4" />,
    bestFor: ["Living Rooms", "Bedrooms", "Home Offices"],
    varieties: [
      { name: "Zebra Day & Night", note: "Alternating sheer and solid stripes for quick privacy." },
      { name: "Roller & Blackout", note: "Minimal look with 100% UV block or translucent sunscreen." },
      { name: "Roman & Honeycomb", note: "Tailored fabric folds and cellular thermal insulation." },
      { name: "Monsoon & Skylight", note: "Outdoor weather blinds and roof-glass shading." },
    ],
    ctaLabel: "Browse Blinds",
    ctaTo: "/products",
  },
  {
    id: "venetian",
    label: "PVC & Wooden Venetian Blinds",
    shortLabel: "PVC & Venetian",
    headline: "Tilt slats for instant light control in wet or warm rooms.",
    description:
      "Waterproof PVC Venetian blinds resist steam and kitchen grease, while natural wood slats bring warm architectural grain.",
    image: "/images/windows/pvc-venetian-blinds.jpg",
    icon: <Columns3 className="w-4 h-4" />,
    bestFor: ["Kitchens", "Bathrooms", "Study & Cabins"],
    varieties: [
      { name: "Waterproof PVC Venetians", note: "Moisture-proof, wipe-clean slats that never warp." },
      { name: "Wooden Venetians", note: "Kiln-dried natural 35mm and 50mm basswood slats." },
      { name: "Faux-Wood & Metallic", note: "Architectural finishes for high-humidity spaces." },
    ],
    ctaLabel: "See Venetian Options",
    ctaTo: "/products",
  },
  {
    id: "curtains",
    label: "Curtains & Sheer Drapes",
    shortLabel: "Curtains",
    headline: "Floor-to-ceiling drapes stitched in our Bangalore showroom.",
    description:
      "Pair airy daytime sheers with blackout main drapes on ceiling tracks or S.S. rods from our Bangalore Curtains collection.",
    image: "/images/windows/curtains-sheer.jpg",
    icon: <Layers className="w-4 h-4" />,
    bestFor: ["Master Bedrooms", "Double-Height Living", "Bay Windows"],
    varieties: [
      { name: "Sheer + Blackout Dual Sets", note: "Soft morning glow with complete night privacy." },
      { name: "Ripple-Fold & Pinch-Pleat", note: "Uniform waves hung on recessed silent ceiling tracks." },
      { name: "Eyelet & Rod Pocket", note: "Classic heavy stainless-steel rods with custom finials." },
    ],
    ctaLabel: "Visit Curtains Showroom",
    ctaTo: "/contact#map",
  },
  {
    id: "mesh",
    label: "Mosquito Mesh Systems",
    shortLabel: "Mosquito Mesh",
    headline: "Fresh Bengaluru breeze inside, mosquitoes outside.",
    description:
      "Custom aluminium frames measured to the millimetre for UPVC windows, balcony sliders, and main doors.",
    image: "/images/windows/mosquito-mesh.jpg",
    icon: <Shield className="w-4 h-4" />,
    bestFor: ["Balcony Sliders", "Bedroom Windows", "Main Doors"],
    varieties: [
      { name: "Pleated Retractable Mesh", note: "Accordion glide that tucks neatly away when open." },
      { name: "Sliding & Hinged Doors", note: "Powder-coated frames matched to wood or white UPVC." },
      { name: "Stainless & Pet Mesh", note: "Extra-strong wire mesh for ground floors and pets." },
    ],
    ctaLabel: "Book Mesh Visit",
    ctaTo: "/contact",
  },
  {
    id: "motorised",
    label: "Motorised Solutions",
    shortLabel: "Motorised",
    headline: "Silent remote, phone app, and Alexa voice control.",
    description:
      "Automate blinds and curtain tracks using genuine Somfy, Dooya, Wistar, and Novo drives with battery or wired power.",
    image: "/images/windows/motorised-blinds.jpg",
    icon: <Zap className="w-4 h-4" />,
    bestFor: ["Tall Living Windows", "Home Theatres", "Smart Homes"],
    varieties: [
      { name: "Motorised Curtain Tracks", note: "Pull gently to start; opens manually during power cuts." },
      { name: "Rechargeable Battery Blinds", note: "Wire-free retrofit running up to 6 months per charge." },
      { name: "App & Voice Scheduling", note: "Group living room blinds on automatic sunrise timers." },
    ],
    ctaLabel: "Explore Motor Brands",
    ctaTo: "/products#motorised",
  },
  {
    id: "industrial",
    label: "Commercial & Industrial Blinds",
    shortLabel: "Industrial",
    headline: "Heavy-duty solar control for offices, studios, and factories.",
    description:
      "High-span sunscreen roller shades, vertical blinds, and flame-retardant fabrics built for Bengaluru workspaces.",
    image: "/images/windows/industrial-blinds.jpg",
    icon: <Building2 className="w-4 h-4" />,
    bestFor: ["Corporate Offices", "IT Parks", "Factories & Clinics"],
    varieties: [
      { name: "Solar Sunscreen Rollers", note: "Cut screen glare and AC load while keeping city views." },
      { name: "Commercial Vertical Blinds", note: "Fast coverage for long corridors and glass cabins." },
      { name: "High-Torque Novo & Somfy", note: "Group motor control for conference and floor spans." },
    ],
    ctaLabel: "Discuss Commercial Project",
    ctaTo: "/contact",
  },
];

export const SolutionsGuide: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(SOLUTIONS[0].id);
  const current = SOLUTIONS.find((s) => s.id === activeId) || SOLUTIONS[0];
  const sectionRef = useRef<HTMLElement>(null);

  // Warm & decode all option photos only when the section approaches the viewport
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    let warmed = false;

    const warmImages = () => {
      if (warmed) return;
      warmed = true;
      SOLUTIONS.forEach((sol) => {
        const img = new Image();
        img.decoding = "async";
        img.src = sol.image;
        img.decode?.().catch(() => {});
      });
    };

    if (typeof IntersectionObserver === "undefined") {
      warmImages();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          warmImages();
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={sectionRef} className="py-16 md:py-24 bg-white dark:bg-neutral-950">
      <style>{`
        @keyframes dd-guide-swap {
          from { opacity: 0; transform: translate3d(0, 6px, 0); }
          to   { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .dd-guide-swap {
          animation: dd-guide-swap 240ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .dd-guide-swap { animation: none !important; }
        }
      `}</style>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
              <Sun className="w-3.5 h-3.5 text-[#f59e0b]" />
              Complete Window Guide
            </span>
            <h2 className="hm-display mt-2 text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.06] text-neutral-900 dark:text-white">
              Not sure what fits? Compare every option.
            </h2>
          </div>

          <Link
            to="/contact"
            className="hm-focus inline-flex items-center gap-2 self-start lg:self-auto rounded-full bg-[#f59e0b] hover:bg-[#fbb53a] text-[#062a3d] font-semibold px-5 py-2.5 text-sm transition-colors shrink-0"
          >
            <span>Book Free Home Visit</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Clean underline / pill tabs without heavy enclosing cards */}
        <div className="flex gap-2 overflow-x-auto pb-4 border-b border-neutral-200 dark:border-neutral-800 mb-10 -mx-1 px-1">
          {SOLUTIONS.map((sol) => {
            const active = sol.id === current.id;
            return (
              <button
                key={sol.id}
                type="button"
                onClick={() => setActiveId(sol.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition-all duration-200 shrink-0 ${
                  active
                    ? "bg-[#062a3d] text-white dark:bg-white dark:text-neutral-900"
                    : "text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900"
                }`}
              >
                <span className={active ? "text-[#fbbf24] dark:text-[#058dd0]" : "text-[#058dd0]"}>
                  {sol.icon}
                </span>
                <span>{sol.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Open Whitespace Two-Column Showcase */}
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Pre-mounted stacked HD Preview Images (instant GPU cross-fade) + Summary */}
          <div className="lg:col-span-6 space-y-6">
            <div className="relative overflow-hidden rounded-[1.5rem] bg-neutral-100 dark:bg-neutral-900 aspect-[4/3]">
              {SOLUTIONS.map((sol) => {
                const isActive = sol.id === current.id;
                return (
                  <img
                    key={sol.id}
                    src={sol.image}
                    alt={sol.label}
                    decoding="async"
                    loading="eager"
                    aria-hidden={!isActive}
                    className={`absolute inset-0 w-full h-full object-cover will-change-opacity transition-[opacity,transform] duration-300 ease-out ${
                      isActive
                        ? "opacity-100 z-10 scale-100"
                        : "opacity-0 z-0 scale-[1.01] pointer-events-none"
                    }`}
                  />
                );
              })}
            </div>

            <div key={current.id} className="space-y-3 dd-guide-swap">
              <p className="text-xs font-mono uppercase tracking-wider text-[#0373ab] dark:text-[#4db8ee] font-semibold">
                {current.label}
              </p>
              <h3 className="hm-display text-2xl sm:text-3xl font-semibold text-neutral-900 dark:text-white leading-snug">
                {current.headline}
              </h3>
              <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {current.description}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 pt-1">
                Ideal for: <span className="font-medium text-neutral-800 dark:text-neutral-200">{current.bestFor.join(" · ")}</span>
              </p>
            </div>
          </div>

          {/* Right: Hairline-divided varieties list (zero nested cards) */}
          <div key={`list-${current.id}`} className="lg:col-span-6 flex flex-col justify-between dd-guide-swap">
            <p className="text-xs font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3">
              Available Options
            </p>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800">
              {current.varieties.map((v) => (
                <li key={v.name} className="py-5 flex items-start gap-3.5">
                  <Check className="w-4 h-4 text-[#058dd0] shrink-0 mt-1" />
                  <div>
                    <h4 className="text-base font-semibold text-neutral-900 dark:text-white">
                      {v.name}
                    </h4>
                    <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                      {v.note}
                    </p>
                  </div>
                </li>
              ))}
            </ul>

            {/* Bare motor logos when Motorised tab is open */}
            {current.id === "motorised" && (
              <div className="pt-6">
                <p className="text-[11px] font-mono uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-3">
                  Motors We Supply
                </p>
                <div className="flex flex-wrap items-center gap-6">
                  {MOTOR_BRANDS.map((m) => (
                    <div key={m.id} className="flex items-center">
                      {m.darkLogo ? (
                        <>
                          <img src={m.lightLogo} alt={m.name} className="h-5 w-auto object-contain dark:hidden" />
                          <img src={m.darkLogo} alt={m.name} className="h-5 w-auto object-contain hidden dark:block" />
                        </>
                      ) : (
                        <img
                          src={m.lightLogo}
                          alt={m.name}
                          className={`h-5 w-auto object-contain ${m.invertOnLight ? "invert dark:invert-0" : ""}`}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 pt-7">
              <Link
                to={current.ctaTo}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#058dd0] hover:bg-[#0373ab] text-white text-sm font-semibold transition-colors"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/estimate"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-sm font-medium transition-colors"
              >
                <span>See Sample Estimate</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SolutionsGuide;
