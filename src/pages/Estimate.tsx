import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Lock, Phone, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSiteSettings } from "../hooks/useSiteSettings";

const quotaionImageUrl =
  "https://res.cloudinary.com/ds6um53cx/image/upload/v1767854182/utegoz4baqwjeyac10qd.jpg";

const ESTIMATE_USE_CASES = [
  "before any work starts.",
  "line-by-line A4 PDF.",
  "free doorstep visit.",
  "zero hidden charges.",
];

export default function Estimate() {
  const { currentUser, loading: authLoading } = useAuth();
  const { get } = useSiteSettings();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [useCaseIdx, setUseCaseIdx] = useState(0);

  const phone = get("primary_phone") || get("phone_number") || "+91 97381 01408";

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUseCaseIdx((prev) => (prev + 1) % ESTIMATE_USE_CASES.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncPreview = () => setPreviewOpen(window.location.hash === "#preview");
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPreviewOpen(false);
        if (window.location.hash === "#preview") {
          window.history.replaceState(
            null,
            "",
            `${window.location.pathname}${window.location.search}`
          );
        }
      }
    };

    syncPreview();
    window.addEventListener("hashchange", syncPreview);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("hashchange", syncPreview);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closePreview = () => {
    setPreviewOpen(false);
    if (window.location.hash === "#preview") {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`
      );
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 transition-colors duration-300">
      <style>{`
        @keyframes est-word-swap {
          0% { opacity: 0; transform: translate3d(0, 8px, 0); }
          100% { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .est-word-swap {
          animation: est-word-swap 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        @media (prefers-reduced-motion: reduce) {
          .est-word-swap { animation: none !important; }
        }
      `}</style>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-20 sm:space-y-24">
        {/* Hero: Simple overview of how our estimate looks */}
        <section className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-16 items-center">
          <div>
            <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#0373ab] dark:text-[#4db8ee] mb-3 sm:mb-4">
              Transparent Window Pricing
            </p>
            <h1 className="text-[2rem] sm:text-4xl lg:text-[3rem] font-extrabold tracking-[-0.03em] text-neutral-950 dark:text-white leading-[1.12]">
              <span className="block font-display">Clear estimates,</span>
              <span
                key={useCaseIdx}
                className="inline-block font-serif font-normal italic tracking-[-0.015em] leading-[1.22] pb-1.5 text-transparent bg-clip-text bg-gradient-to-r from-[#058dd0] via-neutral-800 to-[#c78d2e] dark:from-[#4db8ee] dark:via-neutral-200 dark:to-[#f59e0b] est-word-swap"
              >
                {ESTIMATE_USE_CASES[useCaseIdx]}
              </span>
            </h1>
            <p className="mt-4 text-sm sm:text-base text-neutral-600 dark:text-neutral-400 max-w-lg leading-relaxed">
              After a free home measurement in Bengaluru, we share a neat A4 sheet showing every blind, curtain, motor, and GST line by line.
            </p>

            {/* Primary options: Contact for normal visitors, Login -> Profile for clients */}
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#058dd0] hover:bg-[#0373ab] text-white font-semibold text-sm sm:text-base transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Ask for an Estimate</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <a
                href={`tel:${phone}`}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 font-medium text-sm sm:text-base transition-colors"
              >
                <Phone className="w-4 h-4 text-emerald-500" />
                <span>Call Team</span>
              </a>
            </div>

            {!authLoading && (
              <div className="mt-6 pt-5 border-t border-neutral-200 dark:border-neutral-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
                <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {currentUser ? (
                  <>
                    <span>Signed in as client.</span>
                    <Link
                      to="/profile"
                      className="font-semibold text-[#0373ab] dark:text-[#4db8ee] hover:underline"
                    >
                      Explore estimates &amp; orders in Profile →
                    </Link>
                  </>
                ) : (
                  <>
                    <span>Client or interior partner?</span>
                    <Link
                      to="/login?redirect=/profile"
                      className="font-semibold text-[#0373ab] dark:text-[#4db8ee] hover:underline"
                    >
                      Log in to access your estimate portal →
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Sample Quotation Preview */}
          <div className="mx-auto w-full max-w-sm">
            <div className="overflow-hidden rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-lg">
              <div className="px-4 py-2.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
                <span>Sample_Estimate.pdf</span>
                <a
                  href="#preview"
                  className="font-medium text-[#0373ab] dark:text-[#4db8ee] hover:underline"
                >
                  Enlarge
                </a>
              </div>
              <div className="aspect-[3/4] overflow-hidden bg-neutral-100 dark:bg-neutral-950">
                <img
                  src={quotaionImageUrl}
                  alt="Sample Decor Drapes Instyle Estimate"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Plain-English 4-part guide (whitespace + hairlines, no nested card boxes) */}
        <section>
          <div className="max-w-xl mb-10">
            <h2 className="text-3xl font-light tracking-tight text-neutral-950 dark:text-white">
              How to read your estimate
            </h2>
            <p className="mt-2 text-sm sm:text-base text-neutral-600 dark:text-neutral-400">
              Four simple sections shown on every quote we send.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8 border-y border-neutral-200 dark:border-neutral-800 py-10">
            {[
              {
                step: "01",
                title: "Your details",
                body: "Name, site address, quote number, and date.",
                sampleLabel: "Project",
                sampleValue: "Whitefield Villa",
              },
              {
                step: "02",
                title: "Window by window",
                body: "Product, width × height, area, and per-unit rate.",
                sampleLabel: "Zebra Blind (54×72 in)",
                sampleValue: "27 sqft",
              },
              {
                step: "03",
                title: "Totals & GST",
                body: "Subtotal, motorisation if chosen, and GST.",
                sampleLabel: "Grand Total",
                sampleValue: "Shown upfront",
              },
              {
                step: "04",
                title: "Easy payment",
                body: "Bank transfer details and scannable UPI QR.",
                sampleLabel: "UPI / Bank",
                sampleValue: "Included",
              },
            ].map((item) => (
              <div key={item.step} className="space-y-3">
                <span className="text-xs font-mono font-bold text-[#058dd0]">
                  {item.step}
                </span>
                <h3 className="text-lg font-semibold text-neutral-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                  {item.body}
                </p>
                <div className="pt-2 border-t border-neutral-200/70 dark:border-neutral-800 flex justify-between text-xs">
                  <span className="text-neutral-500">{item.sampleLabel}</span>
                  <span className="font-medium text-neutral-900 dark:text-neutral-200">
                    {item.sampleValue}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom split: Normal customer vs Logged-in client portal */}
        <section className="grid md:grid-cols-2 gap-10 items-start">
          <div className="space-y-3">
            <h3 className="text-2xl font-light text-neutral-950 dark:text-white">
              Need an estimate for your home or office?
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-md">
              Send us your room count or book a free doorstep visit. Our Bengaluru team measures every window and sends your quote directly.
            </p>
            <div className="pt-2">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#0373ab] dark:text-[#4db8ee] hover:underline"
              >
                <span>Contact us for a free visit</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="space-y-3 md:border-l md:border-neutral-200 dark:md:border-neutral-800 md:pl-10">
            <h3 className="text-2xl font-light text-neutral-950 dark:text-white">
              Client &amp; trade portal
            </h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed max-w-md">
              Registered clients and interior partners can sign in to view saved quotations, price lists, and submit measurement requests inside their profile.
            </p>
            <div className="pt-2">
              <Link
                to={currentUser ? "/profile" : "/login?redirect=/profile"}
                className="inline-flex items-center gap-2 text-sm font-semibold text-amber-600 dark:text-amber-400 hover:underline"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {currentUser ? "Go to Profile" : "Log in to Client Portal"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      </div>

      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label="Sample estimate preview"
          onClick={closePreview}
        >
          <div
            className="relative max-h-full max-w-4xl"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={closePreview}
              aria-label="Close preview"
              className="absolute right-2 top-2 z-10 rounded-full bg-neutral-900/85 px-3.5 py-1.5 text-sm text-white hover:bg-neutral-900"
            >
              Close
            </button>
            <img
              src={quotaionImageUrl}
              alt="Sample estimate full view"
              className="max-h-[90vh] max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
