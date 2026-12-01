import React, { useRef, useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Heart, ArrowUpRight, Mail, X } from "lucide-react";
import { database, ref, runTransaction } from "../../config/firebase";
import { SiteSettings } from "../../types";

const LIKE_PATH = "like/fromFooter";
const LOCAL_QUEUE_KEY = "footer-like-queue";

/* ── Custom Added Apps (1 or 2 items only) ── */
interface CustomApp {
  id: string;
  name: string;
  url: string;
  favicon: string;
  isExternal: boolean;
}

const CUSTOM_APPS: CustomApp[] = [
  {
    id: "biblion",
    name: "Biblion",
    url: "https://biblion.in",
    favicon: "https://biblion.in/favicon.ico",
    isExternal: true,
  },
];

export default function FooterMadeWith(props: {
  settings?: SiteSettings[];
}) {
  void props.settings;
  const [open, setOpen] = useState(false);
  const [hasLiked, setHasLiked] = useState(false);

  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const bufferRef = useRef(0);
  const flushTimeout = useRef<NodeJS.Timeout | null>(null);

  /* Load like state from localStorage */
  useEffect(() => {
    try {
      if (localStorage.getItem("hasLiked") === "true") {
        setHasLiked(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  /* Close on outside click or Escape */
  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  /* Flush like buffer to Firebase */
  const flushBuffer = () => {
    if (bufferRef.current === 0) return;
    const toAdd = bufferRef.current;
    bufferRef.current = 0;
    try {
      localStorage.setItem(LOCAL_QUEUE_KEY, "0");
      if (database) {
        const likeRef = ref(database, LIKE_PATH);
        runTransaction(likeRef, (currentData) => {
          if (currentData === null) return { count: toAdd };
          return { count: (currentData.count || 0) + toAdd };
        }).catch(() => {});
      }
    } catch {
      /* ignore */
    }
  };

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasLiked) return;

    setHasLiked(true);
    try {
      localStorage.setItem("hasLiked", "true");
      bufferRef.current += 1;
      localStorage.setItem(LOCAL_QUEUE_KEY, String(bufferRef.current));
      if (flushTimeout.current) clearTimeout(flushTimeout.current);
      flushTimeout.current = setTimeout(flushBuffer, 100);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="relative inline-flex items-center select-none">
      {/* ── Footer Trigger: Made with ❤️ by Pankaj ── */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="group inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer py-1"
        aria-expanded={open}
        aria-label="Open creator popover"
      >
        <span>Made with</span>
        <span
          onClick={handleLike}
          title="Send a like"
          className="inline-flex items-center cursor-pointer p-0.5"
        >
          <Heart
            className={`w-3.5 h-3.5 transition-transform duration-200 group-hover:scale-110 ${
              hasLiked
                ? "fill-red-500 text-red-500"
                : "fill-red-500/20 text-red-500 group-hover:fill-red-500/60"
            }`}
          />
        </span>
        <span>by</span>
        <span className="font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 underline underline-offset-4 decoration-neutral-300 dark:decoration-neutral-700 transition-colors">
          Pankaj
        </span>
      </button>

      {/* ── Mobile Dimmer Backdrop (matches Footer md:flex-row breakpoint) ── */}
      {open && (
        <div
          className="fixed inset-0 bg-neutral-950/45 dark:bg-black/65 z-40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* ── Responsive Popover (Centered bottom sheet < md, Corner popover >= md) ── */}
      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Creator details and projects"
          className="
            fixed inset-x-4 bottom-4 mx-auto max-w-[340px]
            md:absolute md:inset-auto md:bottom-full md:right-0 md:mb-2.5 md:mx-0 md:w-[300px] md:max-w-none
            z-50
            rounded-2xl
            bg-white dark:bg-neutral-900
            border border-neutral-200/90 dark:border-neutral-800
            shadow-2xl shadow-neutral-900/20 dark:shadow-black/70
            animate-sheet-up md:animate-popover-in
            text-left
            p-4 md:p-3.5
          "
        >
          {/* Top Section: Initials Avatar + Name + Contact Mail + Close */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                aria-hidden
                className="w-9 h-9 rounded-full bg-gradient-to-br from-neutral-900 to-neutral-700 dark:from-neutral-100 dark:to-neutral-300 text-white dark:text-neutral-900 flex items-center justify-center font-bold text-sm ring-2 ring-neutral-200 dark:ring-neutral-700/80 flex-shrink-0 select-none"
              >
                P
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 leading-tight truncate">
                  Pankaj
                </h4>

                <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                  {/* Contact Mail Pill */}
                  <a
                    href="mailto:pankajsah1@proton.me"
                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-neutral-700 border border-neutral-200/60 dark:border-neutral-700/60 transition-colors"
                    title="Send an email to pankajsah1@proton.me"
                  >
                    <Mail className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                    <span>Email</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded-full text-neutral-400 hover:text-neutral-700 dark:text-neutral-500 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors flex-shrink-0"
              aria-label="Close"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* ── Separator: "More by me" ── */}
          <div className="relative my-3 flex items-center gap-2">
            <div className="h-px flex-1 bg-neutral-200/80 dark:bg-neutral-800" />
            <span className="text-[10px] font-bold tracking-widest uppercase text-neutral-400 dark:text-neutral-500 select-none">
              More by me
            </span>
            <div className="h-px flex-1 bg-neutral-200/80 dark:bg-neutral-800" />
          </div>

          {/* ── Apps Section: Favicon, Name, and Visit Icon in same row ── */}
          <div className="space-y-1.5">
            {CUSTOM_APPS.map((app) => {
              const rowContent = (
                <div className="flex items-center justify-between p-2 rounded-xl bg-neutral-50/70 dark:bg-neutral-800/40 hover:bg-neutral-100/90 dark:hover:bg-neutral-800/90 border border-neutral-200/60 dark:border-neutral-800/80 hover:border-neutral-300 dark:hover:border-neutral-700 transition-all duration-200 group/item cursor-pointer">
                  {/* Left: Favicon + App Name */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-700/70 p-0.5 shadow-2xs overflow-hidden">
                      <img
                        src={app.favicon}
                        alt=""
                        className="w-full h-full object-contain"
                        loading="lazy"
                        onError={(e) => {
                          const target = e.target as HTMLElement;
                          target.style.display = "none";
                          if (target.parentElement) {
                            target.parentElement.innerText = app.name.charAt(0);
                            target.parentElement.className =
                              "w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200";
                          }
                        }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 group-hover/item:text-neutral-950 dark:group-hover/item:text-white transition-colors truncate">
                      {app.name}
                    </span>
                  </div>

                  {/* Right: Visit Icon */}
                  <ArrowUpRight className="w-3.5 h-3.5 text-neutral-400 group-hover/item:text-amber-600 dark:group-hover/item:text-amber-400 transition-all duration-200 group-hover/item:translate-x-0.5 group-hover/item:-translate-y-0.5 flex-shrink-0" />
                </div>
              );

              if (app.isExternal) {
                return (
                  <a
                    key={app.id}
                    href={app.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block focus:outline-none"
                  >
                    {rowContent}
                  </a>
                );
              }

              return (
                <Link
                  key={app.id}
                  to={app.url}
                  onClick={() => setOpen(false)}
                  className="block focus:outline-none"
                >
                  {rowContent}
                </Link>
              );
            })}
          </div>

          {/* Pointer Triangle Arrow (Desktop only, connects popover to trigger) */}
          <div className="hidden sm:block absolute -bottom-1.5 right-6 w-3 h-3 bg-white dark:bg-neutral-900 border-r border-b border-neutral-200/90 dark:border-neutral-800 rotate-45 transform z-10" />
        </div>
      )}
    </div>
  );
}
