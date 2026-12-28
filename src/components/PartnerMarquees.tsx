import React from "react";

interface LogoSpec {
  name: string;
  lightSrc: string;
  darkSrc?: string;
  rounded?: boolean;
}

const CLIENT_LOGOS: LogoSpec[] = [
  {
    name: "Wipro",
    lightSrc: "/logos/clients/wipro.svg",
    darkSrc: "/logos/clients/wipro-dark.svg",
  },
  {
    name: "Canara Bank",
    lightSrc: "/logos/clients/canara-bank.svg",
  },
  {
    name: "Sparsh Hospital",
    lightSrc: "/logos/clients/sparsh-hospital.svg",
    darkSrc: "/logos/clients/sparsh-hospital-dark.svg",
  },
  {
    name: "Fidelitus Corp",
    lightSrc: "/logos/clients/fidelitus-corp.png",
    darkSrc: "/logos/clients/fidelitus-corp-dark.png",
  },
  {
    name: "Alchemy Techsol",
    lightSrc: "/logos/clients/alchemy-techsol.png",
    darkSrc: "/logos/clients/alchemy-techsol-dark.png",
  },
  {
    name: "Akdez Solutions",
    lightSrc: "/logos/clients/akdez.jpg",
    rounded: true,
  },
  {
    name: "Mojo Hostels",
    lightSrc: "/logos/clients/mojo-hostels.png",
    darkSrc: "/logos/clients/mojo-hostels-dark.png",
  },
];

// Temporarily paused from homepage display; assets & specs retained for easy re-enabling
const SHOW_SUPPLIER_MARQUEE = false;

const SUPPLIER_LOGOS: LogoSpec[] = [
  {
    name: "Viento",
    lightSrc: "/logos/suppliers/viento-light.svg",
    darkSrc: "/logos/suppliers/viento.svg",
  },
  {
    name: "Shadely Eagle Fabrics",
    lightSrc: "/logos/suppliers/shadely-eagle-fabrics.png",
    darkSrc: "/logos/suppliers/shadely-eagle-fabrics-dark.png",
  },
  {
    name: "D'Era",
    lightSrc: "/logos/suppliers/dera.png",
    darkSrc: "/logos/suppliers/dera-dark.png",
  },
  {
    name: "Vyoma Exim",
    lightSrc: "/logos/suppliers/vyoma-exim-light.png",
    darkSrc: "/logos/suppliers/vyoma-exim.png",
  },
  {
    name: "NL Blinds",
    lightSrc: "/logos/suppliers/nl-blinds.png",
    darkSrc: "/logos/suppliers/nl-blinds-dark.png",
  },
];

// Every logo fits the exact same height and lets its natural aspect ratio breathe horizontally
const UNIFORM_HEIGHT_CLASS =
  "h-10 sm:h-12 w-auto max-w-none object-contain shrink-0 transition-opacity duration-300 opacity-85 hover:opacity-100 select-none";

const BareLogo: React.FC<{ item: LogoSpec }> = ({ item }) => {
  const cls = `${UNIFORM_HEIGHT_CLASS} ${item.rounded ? "rounded-lg" : ""}`;

  if (item.darkSrc) {
    return (
      <div className="flex items-center justify-center shrink-0">
        <img
          src={item.lightSrc}
          alt={item.name}
          loading="lazy"
          decoding="async"
          className={`${cls} dark:hidden`}
        />
        <img
          src={item.darkSrc}
          alt={item.name}
          loading="lazy"
          decoding="async"
          className={`${cls} hidden dark:block`}
        />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center shrink-0">
      <img
        src={item.lightSrc}
        alt={item.name}
        loading="lazy"
        decoding="async"
        className={cls}
      />
    </div>
  );
};

interface MarqueeRowProps {
  items: LogoSpec[];
  direction?: "left" | "right";
  durationSeconds?: number;
}

const MarqueeRow: React.FC<MarqueeRowProps> = ({
  items,
  direction = "left",
  durationSeconds = 36,
}) => {
  const repeatedHalf =
    items.length >= 6 ? [...items, ...items] : [...items, ...items, ...items];

  return (
    <div className="relative overflow-hidden py-3">
      <div className="pointer-events-none absolute inset-y-0 left-0 w-12 sm:w-24 bg-gradient-to-r from-neutral-50 dark:from-neutral-950 to-transparent z-10" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-12 sm:w-24 bg-gradient-to-l from-neutral-50 dark:from-neutral-950 to-transparent z-10" />

      <div
        className={`dd-smooth-track flex w-max will-change-transform ${
          direction === "right" ? "dd-track-right" : "dd-track-left"
        }`}
        style={{ animationDuration: `${durationSeconds}s` }}
      >
        {[0, 1].map((half) => (
          <div
            key={half}
            className="flex items-center gap-12 sm:gap-16 pr-12 sm:pr-16 shrink-0"
            aria-hidden={half === 1 || undefined}
          >
            {repeatedHalf.map((item, idx) => (
              <BareLogo key={`${half}-${item.name}-${idx}`} item={item} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export const PartnerMarquees: React.FC = () => {
  return (
    <section className="py-14 md:py-20 bg-neutral-50 dark:bg-neutral-950">
      <style>{`
        @keyframes dd-scroll-left {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes dd-scroll-right {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        .dd-track-left {
          animation: dd-scroll-left linear infinite;
        }
        .dd-track-right {
          animation: dd-scroll-right linear infinite;
        }
        .dd-smooth-track:hover {
          animation-play-state: paused;
        }
        @media (prefers-reduced-motion: reduce) {
          .dd-smooth-track {
            animation: none !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
            <h2 className="hm-display text-xl sm:text-2xl font-semibold text-neutral-900 dark:text-white">
              Clients we have worked with
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
              Hospitals, corporate offices, interior studios and homes across Bengaluru
            </p>
          </div>

          <MarqueeRow items={CLIENT_LOGOS} direction="left" durationSeconds={36} />
        </div>

        {SHOW_SUPPLIER_MARQUEE && (
          <div className="pt-8 border-t border-neutral-200/70 dark:border-neutral-800/80 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <h2 className="hm-display text-xl sm:text-2xl font-semibold text-neutral-900 dark:text-white">
                Suppliers &amp; brands we work seamlessly with
              </h2>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                Direct sourcing for blind hardware, upholstery and drapery fabrics
              </p>
            </div>

            <MarqueeRow items={SUPPLIER_LOGOS} direction="right" durationSeconds={40} />
          </div>
        )}
      </div>
    </section>
  );
};

export default PartnerMarquees;
