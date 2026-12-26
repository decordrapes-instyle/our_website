import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Phone,
  Layers,
  Blinds,
  Columns3,
  CloudRain,
  Shield,
  Zap,
  Building2,
} from 'lucide-react';
import MotorizedShowcase from '../components/MotorizedShowcase';

interface Offering {
  title: string;
  summary: string;
  options: string[];
  bestFor: string;
  icon: React.FC<{ className?: string }>;
  catalogueSlug?: string;
}

const OFFERINGS: Offering[] = [
  {
    title: 'Curtains & Sheer Drapes',
    summary:
      'Floor-to-ceiling sheers, dimout fabrics, and blackout drapes stitched to your exact drop—hung on silent recessed tracks or stainless-steel rods.',
    options: ['Sheer & blackout layers', 'Ripple-fold & pinch-pleat', 'Eyelet & concealed tracks'],
    bestFor: 'Living rooms & bedrooms',
    icon: Layers,
  },
  {
    title: 'Zebra, Roller & Roman Blinds',
    summary:
      'Everyday indoor blinds measured to fit inside or outside your window frame, from alternating day-night stripes to soft folded fabric.',
    options: ['Zebra day-night', 'Roller & blackout', 'Roman & honeycomb'],
    bestFor: 'Bedrooms, living areas & studies',
    icon: Blinds,
    catalogueSlug: '/catalogue/zebra',
  },
  {
    title: 'PVC & Wooden Venetian Blinds',
    summary:
      'Tilting slats that let you fine-tune sunlight and privacy. Waterproof PVC handles steam and kitchen grease; basswood adds natural warmth.',
    options: ['Waterproof PVC slats', '35mm & 50mm real wood', 'Wipe-clean finishes'],
    bestFor: 'Kitchens, wet balconies & home offices',
    icon: Columns3,
    catalogueSlug: '/catalogue/wooden-blinds',
  },
  {
    title: 'Monsoon Blinds & Zip Screens',
    summary:
      'Weather-tested outdoor blinds and clear PVC rain curtains designed to keep Bengaluru rain and dust off balconies without blocking daylight.',
    options: ['Balcony zip screens', 'Clear PVC rain blinds', 'Heavy-duty exterior rollers'],
    bestFor: 'Balconies, verandas & sit-outs',
    icon: CloudRain,
    catalogueSlug: '/catalogue/outdoor-blinds',
  },
  {
    title: 'Mosquito Mesh Systems',
    summary:
      'Slim powder-coated aluminium frames matched to UPVC windows and balcony sliders so fresh air moves through freely while insects stay out.',
    options: ['Pleated retractable mesh', 'Sliding & hinged doors', 'Stainless & pet-grade mesh'],
    bestFor: 'Windows, balconies & main doors',
    icon: Shield,
  },
  {
    title: 'Motorised Systems & Automation',
    summary:
      'Quiet wired and rechargeable battery motors for curtains, blinds, and skylights—paired to remote, mobile app, or voice schedules.',
    options: ['Somfy, Dooya, Wistar & Novo', 'Pull-to-start tracks', 'Wire-free battery retrofit'],
    bestFor: 'Tall windows, smart homes & media rooms',
    icon: Zap,
    catalogueSlug: '/catalogue/motorized-solutions',
  },
  {
    title: 'Commercial & Office Solutions',
    summary:
      'Solar sunscreen rollers, vertical blinds, PVC strip curtains, and wide-span shading built for glare reduction and long daily use.',
    options: ['Solar screen rollers', 'Vertical blinds', 'Flame-retardant fabrics'],
    bestFor: 'Offices, clinics, studios & retail spaces',
    icon: Building2,
  },
];

const PROCESS = [
  {
    step: '01',
    title: 'Visit & swatches',
    detail: 'Stop by our Mission Road showroom or call us for a home visit with fabric books.',
  },
  {
    step: '02',
    title: 'Exact measurements',
    detail: 'We measure every window on site and share a straightforward itemised quote.',
  },
  {
    step: '03',
    title: 'Custom fitting',
    detail: 'Fabricated to size in our workshop and fitted cleanly by our own installation team.',
  },
];

const Products: React.FC = () => {
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#motorised' || location.hash === '#motorized') {
      setTimeout(() => {
        document.getElementById('motorised')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen bg-white dark:bg-neutral-950 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto transition-colors space-y-16">
      {/* Simple Editorial Header */}
      <header className="max-w-2xl space-y-3">
        <p className="text-xs font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
          What We Offer
        </p>
        <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-neutral-900 dark:text-white font-display tracking-tight leading-[1.1]">
          Window &amp; outdoor shading, made to your space.
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 dark:text-neutral-400 leading-relaxed">
          Everything we supply is custom-measured, stitched or cut to size in Bengaluru, and installed by our team—with a five-year warranty on workmanship and hardware.
        </p>
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 px-5 py-2.5 text-sm font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-colors"
          >
            <span>Book a free visit</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/catalogue"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 px-5 py-2.5 text-sm font-medium hover:bg-neutral-100 dark:hover:bg-neutral-900 transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Open Catalogue</span>
          </Link>
        </div>
      </header>

      {/* Offerings List — clean hairline rows instead of product cards */}
      <section aria-label="Our offerings">
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800">
          {OFFERINGS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="py-7 sm:py-8 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
              >
                <div className="md:col-span-4 flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 dark:bg-neutral-900 text-[#0373ab] dark:text-[#4db8ee]">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div>
                    <h2 className="text-lg sm:text-xl font-semibold text-neutral-900 dark:text-white font-display leading-snug">
                      {item.title}
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                      {item.bestFor}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-6 space-y-2.5">
                  <p className="text-sm sm:text-[15px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    {item.summary}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    {item.options.join('  ·  ')}
                  </p>
                </div>

                <div className="md:col-span-2 flex md:justify-end pt-1">
                  {item.catalogueSlug ? (
                    <Link
                      to={item.catalogueSlug}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0373ab] dark:text-[#4db8ee] hover:underline whitespace-nowrap"
                    >
                      <span>Catalogue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <Link
                      to="/contact"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-800 dark:text-neutral-200 hover:text-[#0373ab] dark:hover:text-[#4db8ee] transition-colors whitespace-nowrap"
                    >
                      <span>Enquire</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Simple 3-step How It Works */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {PROCESS.map((item) => (
          <div key={item.step} className="space-y-1.5">
            <span className="text-xs font-mono text-neutral-400 dark:text-neutral-500">
              {item.step}
            </span>
            <h3 className="text-base font-semibold text-neutral-900 dark:text-white">
              {item.title}
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {item.detail}
            </p>
          </div>
        ))}
      </section>

      {/* Motorised Brands Section (keeps #motorised anchor live) */}
      <MotorizedShowcase compact />

      {/* Quiet Catalogue & Contact Strip */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-6 py-8 px-6 sm:px-8 rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800">
        <div className="max-w-xl space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-900 dark:text-white font-display">
            Want to see series sheets or talk through your windows?
          </h2>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
            Browse our full Catalogue with codes and specs, or reach out for a quick recommendation and home measurement visit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/catalogue"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-100 transition-colors text-sm"
          >
            <BookOpen className="w-4 h-4" />
            <span>Open Catalogue</span>
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 font-medium hover:bg-white dark:hover:bg-neutral-800 transition-colors text-sm"
          >
            <Phone className="w-4 h-4" />
            <span>Get in touch</span>
          </Link>
        </div>
      </section>
    </div>
  );
};

export default Products;
