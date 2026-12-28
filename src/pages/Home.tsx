import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ref, onValue, database } from "../config/firebase";
import { Testimonial } from "../types";
import Hero from "../components/Hero";
import ShowroomBanner from "../components/ShowroomBanner";
import PartnerMarquees from "../components/PartnerMarquees";
import SolutionsGuide from "../components/SolutionsGuide";
import Spinner from "../components/common/Spinner";
import ProductCard from "../components/product/ProductCard";
import ProductModal from "../components/product/ProductModal";
import { ProductWithRating } from "../utils/productUser";

const OurWorkPublic = lazy(() => import("./OurWork"));
const Reviews = lazy(() => import("../components/Reviews"));
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Check,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns3,
  EyeOff,
  Ruler,
  Shield,
  Zap,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/*  Brand                                                                      */
/*  amber  #f59e0b  -> actions + highlights (always with dark ink text on it)   */
/*  blue   #058dd0  -> structure, icons, links                                  */
/*  ink    #062a3d  -> deep blue used for the one dark moment (CTA)             */
/* -------------------------------------------------------------------------- */

const CATEGORY_IMAGES = {
  sheer: "/images/windows/curtains-sheer.jpg",
  blinds: "/images/windows/zebra-roller-blinds.jpg",
  pvcVenetian: "/images/windows/pvc-venetian-blinds.jpg",
  mosquito: "/images/windows/mosquito-mesh.jpg",
  motorized: "/images/windows/motorised-blinds.jpg",
  industrial: "/images/windows/industrial-blinds.jpg",
};

/* -------------------------------------------------------------------------- */
/*  Static content                                                             */
/* -------------------------------------------------------------------------- */

interface Category {
  title: string;
  description: string;
  icon: React.ReactNode;
  image: string;
  features: string[];
}

const PRODUCT_CATEGORIES: Category[] = [
  {
    title: "Curtains & Sheer Drapes",
    description:
      "Airy day sheers, blackout bedroom drapes, and tailored ceiling tracks from our Bangalore Curtains showroom.",
    icon: <EyeOff className="h-6 w-6" />,
    image: CATEGORY_IMAGES.sheer,
    features: ["Sheer & blackout layers", "Custom stitching", "Showroom fabric books"],
  },
  {
    title: "Zebra, Roller & Roman Blinds",
    description:
      "Custom-cut Zebra day-night shades, blackout Rollers, and soft Roman folds fitted to the millimetre.",
    icon: <Ruler className="h-6 w-6" />,
    image: CATEGORY_IMAGES.blinds,
    features: ["Zebra, Roller & Roman", "Custom sizing", "24h fitting"],
  },
  {
    title: "PVC & Wooden Venetian Blinds",
    description:
      "Waterproof PVC slats for kitchens and wet balconies, plus natural kiln-dried wood for warm rooms.",
    icon: <Columns3 className="h-6 w-6" />,
    image: CATEGORY_IMAGES.pvcVenetian,
    features: ["Waterproof PVC", "Real wood slats", "Fine tilt control"],
  },
  {
    title: "Pleated & Sliding Mosquito Mesh",
    description:
      "Keeps insects out and breeze in with slim aluminium frames that fold away cleanly.",
    icon: <Shield className="h-6 w-6" />,
    image: CATEGORY_IMAGES.mosquito,
    features: ["Pleated & hinged doors", "Full ventilation", "Custom frame colours"],
  },
  {
    title: "Motorised Blinds & Curtains",
    description:
      "Automated tracks and blinds powered by Somfy, Dooya, Wistar, and Novo with remote, app, and voice control.",
    icon: <Zap className="h-6 w-6" />,
    image: CATEGORY_IMAGES.motorized,
    features: ["Somfy, Dooya, Wistar & Novo", "App & voice control", "Quiet drive"],
  },
  {
    title: "Commercial & Industrial Blinds",
    description:
      "Heavy-duty solar screen rollers and vertical blinds engineered for offices, studios, and commercial spans.",
    icon: <Building2 className="h-6 w-6" />,
    image: CATEGORY_IMAGES.industrial,
    features: ["Glare & heat reduction", "Wide spans", "Flame-retardant options"],
  },
];

// Alternating 7/5 - 5/7 rhythm across 3 rows
const CATEGORY_SPANS = [
  "md:col-span-7",
  "md:col-span-5",
  "md:col-span-5",
  "md:col-span-7",
  "md:col-span-7",
  "md:col-span-5",
];

const BENEFITS = [
  {
    title: "Measured window by window",
    description: "Every home has uneven frames—we measure on site so nothing arrives short or tight.",
    icon: <Ruler className="h-5 w-5" />,
  },
  {
    title: "Clean, unhurried fitting",
    description: "Our own installers handle brackets, tracks, steaming, and clean up before they leave.",
    icon: <Clock className="h-5 w-5" />,
  },
  {
    title: "Fabrics you can touch first",
    description: "We bring swatch books to your room so you see how colours sit in your actual daylight.",
    icon: <Award className="h-5 w-5" />,
  },
  {
    title: "Five-year warranty",
    description: "Direct support from our Mission Road workshop if a track, cord, or motor ever needs attention.",
    icon: <CheckCircle className="h-5 w-5" />,
  },
];

const VISIT_STEPS = [
  { title: "Call or message us", text: "Share a quick photo of your windows or pick a day to meet." },
  { title: "We visit with swatches", text: "Compare fabrics in your own lighting while we measure." },
  { title: "Clear quote & fitting", text: "No guesswork pricing, then neat installation once ready." },
];

const SECTION = "py-16 md:py-24";
const CONTAINER = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

/* -------------------------------------------------------------------------- */
/*  Styles (scoped with the hm- prefix so nothing leaks into the rest of site) */
/* -------------------------------------------------------------------------- */

const HOME_STYLES = `
.hm-root {
  --hm-amber: #f59e0b;
  --hm-blue: #058dd0;
  --hm-ink: #062a3d;
  --hm-display: "Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif;
}

.hm-display {
  font-family: var(--hm-display);
  font-optical-sizing: auto;
  letter-spacing: -0.025em;
  text-wrap: balance;
}

.hm-focus:focus-visible {
  outline: 2px solid var(--hm-blue);
  outline-offset: 4px;
  border-radius: 0.5rem;
}

/* ---- The one signature moment: category photos open like curtains -------- */
.hm-reveal {
  position: relative;
  overflow: hidden;
  isolation: isolate;
}
.hm-reveal::before,
.hm-reveal::after {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  width: 50.5%;
  z-index: 2;
  background:
    repeating-linear-gradient(90deg,
      rgb(0 0 0 / .045) 0 2px,
      rgb(255 255 255 / .06) 2px 12px,
      transparent 12px 26px),
    linear-gradient(180deg, #e7e2d9, #d7d0c3);
  transition: transform 1.05s cubic-bezier(.7, 0, .2, 1) var(--hm-delay, 0ms);
}
.dark .hm-reveal::before,
.dark .hm-reveal::after {
  background:
    repeating-linear-gradient(90deg,
      rgb(0 0 0 / .16) 0 2px,
      rgb(255 255 255 / .035) 2px 12px,
      transparent 12px 26px),
    linear-gradient(180deg, #27272a, #1c1c1f);
}
.hm-reveal::before { left: 0; }
.hm-reveal::after { right: 0; }
.hm-reveal[data-in="true"]::before { transform: translateX(-101%); }
.hm-reveal[data-in="true"]::after { transform: translateX(101%); }

.hm-reveal img {
  transform: scale(1.1);
  transition: transform 1.8s cubic-bezier(.2, .7, .2, 1) var(--hm-delay, 0ms);
}
.hm-reveal[data-in="true"] img { transform: scale(1); }
.hm-reveal[data-in="true"]:hover img {
  transform: scale(1.045);
  transition-duration: 1s;
  transition-delay: 0ms;
}
.hm-fallback {
  background: linear-gradient(135deg, rgb(5 141 208 / .2), rgb(245 158 11 / .2));
}

/* ---- Product grid entrance --------------------------------------------- */
@keyframes hm-pop {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: none; }
}
.hm-pop { animation: hm-pop .6s cubic-bezier(.2, .7, .2, 1) both; }

/* ---- Loading skeleton -------------------------------------------------- */
.hm-shimmer { position: relative; overflow: hidden; }
.hm-shimmer::after {
  content: "";
  position: absolute;
  inset: 0;
  transform: translateX(-100%);
  background: linear-gradient(90deg, transparent, rgb(148 163 184 / .25), transparent);
  animation: hm-shimmer 1.6s ease-in-out infinite;
}
@keyframes hm-shimmer { to { transform: translateX(100%); } }

/* ---- CTA: subtle woven linen texture (calm, zero neon glow) ------------ */
.hm-pleats {
  background: repeating-linear-gradient(90deg,
    rgb(255 255 255 / .032) 0px,
    transparent 18px,
    rgb(0 0 0 / .09) 36px,
    transparent 54px,
    rgb(255 255 255 / .032) 72px);
  -webkit-mask-image: linear-gradient(180deg, #000 0%, #000 55%, transparent 100%);
          mask-image: linear-gradient(180deg, #000 0%, #000 55%, transparent 100%);
}

/* ---- Clean hidden scrollbar for horizontal product reel --------------- */
.hm-noscroll {
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.hm-noscroll::-webkit-scrollbar {
  display: none;
}

@media (prefers-reduced-motion: reduce) {
  .hm-reveal::before,
  .hm-reveal::after { display: none; }
  .hm-reveal img,
  .hm-reveal[data-in="true"]:hover img { transform: none; transition: none; }
  .hm-pop,
  .hm-shimmer::after { animation: none; }
}
`;

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                    */
/* -------------------------------------------------------------------------- */

// Fires once, the first time the element scrolls into view.
function useInView<T extends Element>(threshold = 0.25) {
  const elRef = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return [elRef, inView] as const;
}

// Fisher–Yates. The old `.sort(() => Math.random() - 0.5)` is biased.
const shuffle = <T,>(items: T[]): T[] => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* -------------------------------------------------------------------------- */
/*  Small components                                                           */
/* -------------------------------------------------------------------------- */

const SectionHeading: React.FC<{
  title: string;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, aside, children }) => (
  <div className="mb-12 flex flex-col gap-6 md:mb-16 lg:flex-row lg:items-end lg:justify-between">
    <div className="max-w-2xl">
      <h2 className="hm-display text-4xl font-semibold leading-[1.04] text-neutral-900 dark:text-white sm:text-5xl">
        {title}
      </h2>
      {children && (
        <p className="mt-4 max-w-xl text-base leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-lg">
          {children}
        </p>
      )}
    </div>
    {aside}
  </div>
);

const CategoryCard: React.FC<{
  category: Category;
  index: number;
  className?: string;
}> = ({ category, index, className = "" }) => {
  const [mediaRef, inView] = useInView<HTMLDivElement>(0.25);
  const [broken, setBroken] = useState(false);

  return (
    <article className={className}>
      <div
        ref={mediaRef}
        data-in={inView ? "true" : "false"}
        style={{ "--hm-delay": `${(index % 2) * 140}ms` } as React.CSSProperties}
        className="hm-reveal h-64 rounded-2xl bg-neutral-200 dark:bg-neutral-800 sm:h-72 lg:h-80"
      >
        {broken ? (
          <div className="hm-fallback flex h-full w-full items-center justify-center text-[#058dd0]">
            <span className="scale-[2.5] opacity-60">{category.icon}</span>
          </div>
        ) : (
          <img
            src={category.image}
            alt={category.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
            className="h-full w-full object-cover"
          />
        )}
      </div>

      <div className="pt-5">
        <h3 className="hm-display text-2xl font-semibold leading-tight text-neutral-900 dark:text-white sm:text-[1.6rem]">
          {category.title}
        </h3>
        <p className="mt-2 max-w-md leading-relaxed text-neutral-600 dark:text-neutral-400">
          {category.description}
        </p>
        <ul className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-neutral-700 dark:text-neutral-300">
          {category.features.map((feature) => (
            <li key={feature} className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5 text-[#058dd0]" aria-hidden />
              {feature}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
};

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

const Home: React.FC = () => {
  const [products, setProducts] = useState<ProductWithRating[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<ProductWithRating | null>(null);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);

  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingWork, setLoadingWork] = useState(true);
  const productStripRef = useRef<HTMLDivElement>(null);

  const scrollProducts = (dir: -1 | 1) => {
    productStripRef.current?.scrollBy({ left: dir * 320, behavior: "smooth" });
  };

  useEffect(() => {
    // Testimonials — three random approved ones
    const unsubTestimonials = onValue(ref(database, "testimonials"), (snap) => {
      if (snap.exists()) {
        const data = snap.val();
        const approved = Object.keys(data)
          .map((k) => ({ id: k, ...data[k] }))
          .filter((t) => t.isApproved);
        setTestimonials(shuffle(approved).slice(0, 3));
      } else {
        setTestimonials([]);
      }
    });

    // Products
    const unsubProducts = onValue(
      ref(database, "products"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.val();
          const list: ProductWithRating[] = Object.keys(data).map((k) => {
            const raw = data[k] || {};
            const ratingSum = typeof raw.ratingSum === "number" ? raw.ratingSum : 0;
            const ratingCount = typeof raw.ratingCount === "number" ? raw.ratingCount : 0;
            return {
              ...raw,
              id: k,
              ratingSum,
              ratingCount,
              averageRating: ratingCount > 0 ? ratingSum / ratingCount : 0,
            };
          });
          setProducts(list);
        } else {
          setProducts([]);
        }
        setLoadingProducts(false);
      },
      // Don't leave the skeleton spinning forever if the read is denied
      () => setLoadingProducts(false)
    );

    // Our work — OurWorkPublic fetches its own items; this only drives the skeleton
    const unsubWork = onValue(
      ref(database, "ourWork"),
      () => setLoadingWork(false),
      () => setLoadingWork(false)
    );

    return () => {
      unsubTestimonials();
      unsubProducts();
      unsubWork();
    };
  }, []);

  return (
    <div className="hm-root overflow-x-clip bg-neutral-50 text-neutral-900 transition-colors duration-300 dark:bg-neutral-950 dark:text-neutral-100">
      <style>{HOME_STYLES}</style>

      {/* HERO */}
      <Hero />

      {/* NEW SHOWROOM BANNER (Curtains in Bangalore / Bangalore Curtains) */}
      <ShowroomBanner />

      {/* CLIENT & SUPPLIER MARQUEES */}
      <PartnerMarquees />

      {/* COMPLETE WINDOW GUIDE FOR FIRST-TIME VISITORS */}
      <SolutionsGuide />

      {/* RANGE */}
      <section className={SECTION}>
        <div className={CONTAINER}>
          <SectionHeading
            title="Everything for your windows"
            aside={
              <Link
                to="/products"
                className="hm-focus group inline-flex items-center gap-2 font-medium text-[#0373ab] hover:text-[#058dd0] dark:text-[#4db8ee] dark:hover:text-white"
              >
                See what we offer
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            }
          >
            Sheers that soften the light, blinds that fit first time, mesh that
            keeps insects out, and motors that do the pulling for you.
          </SectionHeading>

          <div className="grid grid-cols-1 gap-x-8 gap-y-16 md:grid-cols-12">
            {PRODUCT_CATEGORIES.map((category, index) => (
              <CategoryCard
                key={category.title}
                category={category}
                index={index}
                className={`${CATEGORY_SPANS[index]} ${
                  index % 2 === 1 ? "md:mt-14" : ""
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* WHY INSTYLE */}
      <section
        className={`${SECTION} bg-neutral-100/70 dark:bg-white/[0.03]`}
      >
        <div className={`${CONTAINER} grid gap-12 lg:grid-cols-12 lg:gap-16`}>
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <h2 className="hm-display text-4xl font-semibold leading-[1.04] text-neutral-900 dark:text-white sm:text-5xl">
                How we work.
              </h2>
              <p className="mt-4 max-w-sm text-base leading-relaxed text-neutral-600 dark:text-neutral-400 sm:text-lg">
                No middlemen or rushed fittings—we handle measurement, stitching, and installation from our Mission Road workshop.
              </p>
              <Link
                to="/contact"
                className="hm-focus group mt-7 inline-flex items-center gap-2 font-medium text-[#0373ab] hover:text-[#058dd0] dark:text-[#4db8ee] dark:hover:text-white"
              >
                Book a home visit
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            </div>
          </div>

          <ul className="divide-y divide-neutral-900/10 border-y border-neutral-900/10 dark:divide-white/10 dark:border-white/10 lg:col-span-7">
            {BENEFITS.map((benefit) => (
              <li key={benefit.title} className="group flex gap-5 py-7 sm:py-8">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#0373ab] ring-1 ring-neutral-900/10 transition-colors duration-300 group-hover:bg-[#f59e0b] group-hover:text-[#062a3d] group-hover:ring-transparent dark:bg-neutral-900 dark:text-[#4db8ee] dark:ring-white/10">
                  {benefit.icon}
                </span>
                <div>
                  <h3 className="hm-display text-xl font-semibold text-neutral-900 dark:text-white">
                    {benefit.title}
                  </h3>
                  <p className="mt-1 text-neutral-600 dark:text-neutral-400">
                    {benefit.description}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* CAPABILITIES & LIVE PRODUCT REEL */}
      <section className={SECTION}>
        <div className={CONTAINER}>
          <SectionHeading
            title="Homes, offices & commercial spaces"
            aside={
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link
                  to="/products"
                  className="hm-focus group inline-flex items-center gap-2 font-medium text-neutral-800 hover:text-[#058dd0] dark:text-neutral-200 dark:hover:text-[#4db8ee]"
                >
                  See all offerings
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <Link
                  to="/catalogue"
                  className="hm-focus inline-flex items-center gap-2 rounded-full border border-[#058dd0]/45 px-4 py-2 text-sm font-semibold text-[#0373ab] transition-colors duration-200 hover:border-[#058dd0] hover:bg-[#058dd0] hover:text-white dark:border-[#4db8ee]/40 dark:text-[#4db8ee] dark:hover:bg-[#058dd0] dark:hover:text-white"
                >
                  <BookOpen className="h-4 w-4" />
                  Browse Catalogue
                </Link>
              </div>
            }
          >
            From one bedroom window to full office floors and hospitals around Bengaluru.
          </SectionHeading>

          {/* Simple practical summary strip */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 border-y border-neutral-200 dark:border-neutral-800 py-8 mb-12">
            {[
              {
                title: "Any project size",
                desc: "Apartments, villas, clinics, and corporate office floors.",
              },
              {
                title: "Tailored in-house",
                desc: "Sheer drapes, blackout curtains, and blinds cut to size.",
              },
              {
                title: "Genuine motor brands",
                desc: "Somfy, Dooya, Wistar, and Novo wired or battery drives.",
              },
              {
                title: "Backed for 5 years",
                desc: "Measured on site with direct local support after fitting.",
              },
            ].map((cap) => (
              <div key={cap.title} className="space-y-1.5">
                <h3 className="hm-display text-lg font-semibold text-neutral-900 dark:text-white">
                  {cap.title}
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  {cap.desc}
                </p>
              </div>
            ))}
          </div>

          <div aria-busy={loadingProducts}>
            {loadingProducts ? (
              <div className="py-12 flex items-center justify-center">
                <Spinner fullScreen={false} text="Loading product collection..." />
              </div>
            ) : products.length > 0 ? (
              products.length <= 4 ? (
                <div
                  className={`grid gap-5 ${
                    products.length === 1
                      ? "grid-cols-1 max-w-sm"
                      : products.length === 2
                      ? "grid-cols-1 sm:grid-cols-2"
                      : products.length === 3
                      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
                  }`}
                >
                  {products.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      onViewDetails={() => setSelectedProduct(p)}
                      className="w-full"
                    />
                  ))}
                </div>
              ) : (
                <div className="relative">
                  <div className="hidden sm:flex items-center justify-end gap-1.5 mb-3">
                    <button
                      type="button"
                      onClick={() => scrollProducts(-1)}
                      aria-label="Scroll previous products"
                      className="hm-focus flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:border-[#058dd0] hover:text-[#058dd0] transition-colors"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollProducts(1)}
                      aria-label="Scroll next products"
                      className="hm-focus flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:border-[#058dd0] hover:text-[#058dd0] transition-colors"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                  <div
                    ref={productStripRef}
                    className="hm-noscroll flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2"
                  >
                    {products.map((p) => (
                      <div key={p.id} className="shrink-0 snap-start flex">
                        <ProductCard
                          product={p}
                          onViewDetails={() => setSelectedProduct(p)}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-4 py-6 border-b border-neutral-200 dark:border-neutral-800">
                <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
                  Browse our full offerings for curtains, blinds, and motorised systems, or open the Catalogue.
                </p>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to="/products#motorised"
                    className="hm-focus rounded-full bg-[#058dd0] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0373ab]"
                  >
                    Motorised Solutions
                  </Link>
                  <Link
                    to="/contact"
                    className="hm-focus rounded-full border border-neutral-300 dark:border-neutral-700 px-5 py-2.5 text-sm font-semibold text-neutral-800 dark:text-neutral-200 transition-colors hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  >
                    Book Swatch Visit
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* OUR WORK (Image-only non-repeating gallery) */}
      <section className={SECTION}>
        <div className={CONTAINER}>
          {loadingWork ? (
            <div className="py-16 flex items-center justify-center">
              <Spinner fullScreen={false} text="Loading installation photos..." />
            </div>
          ) : (
            <Suspense fallback={<div className="py-12 flex items-center justify-center"><Spinner fullScreen={false} text="Loading installation photos..." /></div>}>
              <OurWorkPublic previewCount={12} isEmbedded={true} />
            </Suspense>
          )}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section className={SECTION}>
        <div className={CONTAINER}>
          <SectionHeading title="What our customers say">
            Real feedback from Bangalore homes and offices on our products, fitting, and service.
          </SectionHeading>
          <div className="w-full">
            <Suspense fallback={null}>
              <Reviews localReviews={testimonials} isEmbedded={true} />
            </Suspense>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={SECTION}>
        <div className={CONTAINER}>
          <div className="relative overflow-hidden rounded-3xl bg-[#062a3d] p-8 text-white sm:p-12 lg:p-16">
            <div aria-hidden className="hm-pleats pointer-events-none absolute inset-0" />

            <div className="relative grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="lg:col-span-7">
                <div className="mb-5 flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-1.5 w-8 rounded-full bg-[#058dd0]" />
                  <span className="h-1.5 w-3 rounded-full bg-[#f59e0b]" />
                </div>
                <h2 className="hm-display text-4xl font-semibold leading-[1.04] sm:text-5xl">
                  Let’s take a look at your windows.
                </h2>
                <p className="mt-5 max-w-lg text-base sm:text-lg leading-relaxed text-white/75">
                  Send us a message or give us a ring. We’ll bring swatch books to your home anywhere in Bengaluru, measure everything properly, and leave you with an honest quote.
                </p>

                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    to="/contact"
                    className="hm-focus inline-flex items-center justify-center rounded-full bg-[#f59e0b] px-7 py-3.5 text-sm sm:text-base font-semibold text-[#062a3d] transition-colors duration-200 hover:bg-[#fbb53a] active:translate-y-px"
                  >
                    Book a free home visit
                  </Link>
                  <Link
                    to="/catalogue"
                    className="hm-focus inline-flex items-center justify-center rounded-full border border-white/25 px-7 py-3.5 text-sm sm:text-base font-medium text-white transition-colors duration-200 hover:bg-white/10 active:translate-y-px"
                  >
                    Browse Catalogue
                  </Link>
                </div>
              </div>

              {/* A real sequence, so numbering earns its place here */}
              <ol className="relative space-y-8 lg:col-span-5">
                <span
                  aria-hidden
                  className="absolute bottom-4 left-[17px] top-4 w-px bg-white/15"
                />
                {VISIT_STEPS.map((step, i) => (
                  <li key={step.title} className="relative flex gap-4">
                    <span
                      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                        i === VISIT_STEPS.length - 1
                          ? "bg-[#f59e0b] text-[#062a3d]"
                          : "bg-[#062a3d] text-[#4db8ee] ring-1 ring-[#058dd0]/60"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <div className="pt-1">
                      <p className="hm-display text-lg font-semibold">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-sm sm:text-base text-white/70">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Product modal */}
      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
};

export default Home;