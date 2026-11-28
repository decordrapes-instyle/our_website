import React from "react";
import { Link } from "react-router-dom";
import { MapPin, ArrowRight, Phone } from "lucide-react";
import { useSiteSettings } from "../hooks/useSiteSettings";

export const ShowroomBanner: React.FC = () => {
  const { get } = useSiteSettings();
  const phone = get("primary_phone") || get("phone_number") || "+91 97381 01408";
  const address =
    get("store_address") ||
    "#23/2, CKC Garden, 2nd Main, Mission Road, Bengaluru 560027";

  return (
    <section className="border-y border-neutral-200/80 dark:border-neutral-800/80 bg-white dark:bg-neutral-950 py-10 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="flex items-start sm:items-center gap-4 sm:gap-5 max-w-2xl">
          <img
            src="/logos/bangalore-curtains.png"
            alt="Curtains in Bangalore | Bangalore Curtains Showroom"
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain shrink-0"
          />
          <div className="space-y-1.5">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#0373ab] dark:text-[#4db8ee] font-semibold">
              Showroom Open · Curtains in Bangalore || Bangalore Curtains
            </p>
            <h2 className="hm-display text-2xl sm:text-3xl font-semibold text-neutral-900 dark:text-white leading-tight">
              Touch fabrics &amp; test motorised blinds in person.
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              {address.replace(/\n/g, ", ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/contact#map"
            className="inline-flex items-center gap-2 rounded-full bg-[#062a3d] hover:bg-[#093b56] dark:bg-white dark:hover:bg-neutral-200 text-white dark:text-neutral-900 font-semibold px-6 py-3 text-sm transition-colors"
          >
            <MapPin className="w-4 h-4 text-[#f59e0b]" />
            <span>Showroom Map</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <a
            href={`tel:${phone}`}
            className="inline-flex items-center gap-2 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium px-5 py-3 text-sm transition-colors"
          >
            <Phone className="w-4 h-4 text-emerald-500" />
            <span>Call Showroom</span>
          </a>
        </div>
      </div>
    </section>
  );
};

export default ShowroomBanner;
