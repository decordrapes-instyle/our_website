import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BookOpen, Phone } from 'lucide-react';
import { MOTOR_BRANDS } from '../data/motorBrands';
import PageDoodleBackdrop from '../components/common/PageDoodleBackdrop';

interface Offering {
  title: string;
  description: string;
  image: string;
  to: string;
  cta: string;
}

const OFFERINGS: Offering[] = [
  {
    title: 'Curtains & Sheer Drapes',
    description: 'Sheer, dimout, and blackout drapes stitched to your drop on silent tracks or rods.',
    image: '/images/windows/curtains-sheer.jpg',
    to: '/contact',
    cta: 'Ask about fabrics',
  },
  {
    title: 'Zebra, Roller & Roman Blinds',
    description: 'Clean day-night stripes, blackout rollers, soft Roman folds, and honeycomb shades.',
    image: '/images/windows/zebra-roller-blinds.jpg',
    to: '/catalogue/zebra',
    cta: 'View Catalogue',
  },
  {
    title: 'PVC & Wooden Venetians',
    description: 'Waterproof PVC slats for kitchens and wet areas; natural basswood for warm rooms.',
    image: '/images/windows/pvc-venetian-blinds.jpg',
    to: '/catalogue/wooden-blinds',
    cta: 'View Catalogue',
  },
  {
    title: 'Monsoon Blinds & Zip Screens',
    description: 'Clear PVC rain blinds and balcony zip screens built to keep wind and rain out.',
    image: '/images/pricelist/outdoor-pvc-monsoon.jpg',
    to: '/catalogue/outdoor-blinds',
    cta: 'View Catalogue',
  },
  {
    title: 'Mosquito Mesh Systems',
    description: 'Slim pleated and sliding aluminium frames that keep fresh air in and insects out.',
    image: '/images/windows/mosquito-mesh.jpg',
    to: '/contact',
    cta: 'Book measurement',
  },
  {
    title: 'Motorised Systems',
    description: 'Quiet remote, app, and voice control for curtains, blinds, and skylights.',
    image: '/images/windows/motorised-blinds.jpg',
    to: '/catalogue/motorized-solutions',
    cta: 'View Catalogue',
  },
  {
    title: 'Commercial & Office Shading',
    description: 'Solar screen rollers, vertical blinds, and strip curtains for offices and clinics.',
    image: '/images/windows/industrial-blinds.jpg',
    to: '/contact',
    cta: 'Discuss a project',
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
    <div className="min-h-screen bg-white dark:bg-neutral-950 transition-colors">
      {/* Smooth-fading doodle hero */}
      <section className="relative overflow-hidden">
        <PageDoodleBackdrop
          className="absolute inset-x-0 top-0 z-0 h-[360px] sm:h-[400px]"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 sm:pt-20 pb-10 sm:pb-14 text-center">
          <div className="mb-4 flex items-center justify-center gap-1.5" aria-hidden="true">
            <span className="h-1.5 w-7 rounded-full bg-[#058dd0]" />
            <span className="h-1.5 w-3 rounded-full bg-[#f59e0b]" />
          </div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
            What We Offer
          </p>
          <h1 className="mt-3 text-3xl sm:text-5xl font-semibold tracking-tight text-neutral-900 dark:text-white font-display leading-[1.08]">
            Window &amp; outdoor offerings.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-xl mx-auto leading-relaxed">
            Everything is measured at your space, made to fit in Bengaluru, and installed by our own team.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/catalogue"
              className="inline-flex items-center gap-2 rounded-full bg-[#058dd0] text-white px-5 py-2.5 text-sm font-semibold hover:bg-[#0373ab] transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span>Open Catalogue</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-full border border-[#f59e0b]/70 bg-[#f59e0b]/10 text-[#92400e] dark:text-[#fbbf24] dark:border-[#f59e0b]/45 px-5 py-2.5 text-sm font-semibold hover:bg-[#f59e0b] hover:text-[#062a3d] transition-colors"
            >
              <span>Book a free visit</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Clean visual offering grid — no prices, no showcase modals, no clutter */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-24 space-y-16 sm:space-y-20">
        <section
          aria-label="Offerings"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12"
        >
          {OFFERINGS.map((item) => (
            <Link
              key={item.title}
              to={item.to}
              className="group flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-2xl"
            >
              <div className="relative overflow-hidden rounded-2xl aspect-[16/10] bg-neutral-100 dark:bg-neutral-900">
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                />
              </div>
              <div className="pt-4 space-y-1.5">
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-white font-display tracking-tight leading-snug">
                  {item.title}
                </h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {item.description}
                </p>
                <span className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-[#0373ab] dark:text-[#4db8ee]">
                  {item.cta}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </section>

        {/* Quiet Motorised Brands Row (preserves /products#motorised anchor) */}
        <section
          id="motorised"
          className="border-y border-neutral-200/80 dark:border-neutral-800/80 py-10 flex flex-col md:flex-row md:items-center justify-between gap-8"
        >
          <div className="max-w-sm space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-400 dark:text-neutral-500">
              Automation Partners
            </p>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white font-display">
              Genuine wired &amp; battery motors
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
              Supplied, fitted, and paired to remote, app, or voice controls.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-8 sm:gap-10">
            {MOTOR_BRANDS.map((brand) => (
              <div key={brand.id} className="flex items-center">
                {brand.darkLogo ? (
                  <>
                    <img
                      src={brand.lightLogo}
                      alt={brand.name}
                      decoding="async"
                      className="h-6 sm:h-7 w-auto object-contain opacity-85 dark:hidden"
                    />
                    <img
                      src={brand.darkLogo}
                      alt={brand.name}
                      decoding="async"
                      className="h-6 sm:h-7 w-auto object-contain opacity-85 hidden dark:block"
                    />
                  </>
                ) : (
                  <img
                    src={brand.lightLogo}
                    alt={brand.name}
                    decoding="async"
                    className={`h-6 sm:h-7 w-auto object-contain opacity-85 ${
                      brand.invertOnLight ? 'invert dark:invert-0' : ''
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Simple bottom prompt */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white font-display">
              Not sure which option suits your room?
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              We bring swatch books to your home anywhere in Bengaluru.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center justify-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-full bg-[#f59e0b] text-[#062a3d] text-sm font-semibold hover:bg-[#fbb53a] transition-colors shrink-0"
          >
            <Phone className="w-4 h-4" />
            <span>Get in touch</span>
          </Link>
        </section>
      </main>
    </div>
  );
};

export default Products;
