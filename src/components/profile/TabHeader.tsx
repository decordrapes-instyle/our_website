import React, { useState, useEffect } from "react";
import { ChevronLeft, Search, X } from "lucide-react";

export interface TabHeaderProps {
  eyebrow: string;
  title: string;
  meta?: React.ReactNode;
  search?: string;
  setSearch?: (value: string) => void;
  placeholder?: string;
  extra?: React.ReactNode;
  onBack?: () => void;
  /** When true (default), hides the back arrow on desktop (>= md) while keeping it on mobile to return to Home. */
  mobileOnlyBack?: boolean;
  /** optional overrides shown from md (tablet/desktop) upward — mobile keeps eyebrow/title */
  deskEyebrow?: string;
  deskTitle?: string;
  deskMeta?: React.ReactNode;
}

export const TabHeader: React.FC<TabHeaderProps> = ({
  eyebrow,
  title,
  meta,
  search,
  setSearch,
  placeholder,
  extra,
  onBack,
  mobileOnlyBack = true,
  deskEyebrow,
  deskTitle,
  deskMeta,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const hasSearch = typeof setSearch === "function";
  const hasDeskTitle = !!deskTitle;

  useEffect(() => {
    setSearchOpen(false);
  }, [title]);

  return (
    <header className="desk-header app-header-sticky app-bleed rounded-t-none rounded-b-2xl bg-white px-5 py-3.5 shadow-xs dark:bg-neutral-900 sm:rounded-t-none sm:rounded-b-2xl sm:px-7 sm:py-4 md:rounded-none md:border-0 md:border-b md:border-slate-200/80 md:bg-[#f7f9fb]/95 md:px-0 md:py-5 md:shadow-none md:backdrop-blur-md dark:md:border-neutral-800 dark:md:bg-neutral-950/95">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5 md:gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white ${
                mobileOnlyBack ? "md:hidden" : ""
              }`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <div className={`min-w-0 flex-col justify-center ${hasDeskTitle ? "flex md:hidden" : "flex"}`}>
            {!!eyebrow && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                {eyebrow}
              </p>
            )}
            <h1 className={`truncate text-xl font-bold tracking-tight text-slate-900 dark:text-white md:text-[22px] ${eyebrow ? "mt-0.5" : ""}`}>
              {title}
            </h1>
          </div>

          {hasDeskTitle && (
            <div className="hidden min-w-0 flex-col justify-center md:flex">
              {!!deskEyebrow && (
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                  {deskEyebrow}
                </p>
              )}
              <h1 className="truncate text-[22px] font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
                {deskTitle}
              </h1>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {extra}

          {hasSearch && (
            <>
              {/* tablet / desktop: search is always visible */}
              <div className="desk-search group hidden h-9 w-60 items-center gap-2 rounded-lg border border-slate-200/90 bg-white px-3 transition focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/5 lg:w-72 md:flex dark:border-neutral-800 dark:bg-neutral-900 dark:focus-within:border-neutral-600 dark:focus-within:ring-white/10">
                <Search className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-focus-within:text-slate-600 dark:group-focus-within:text-neutral-300" />
                <input
                  value={search}
                  onChange={(event) => setSearch!(event.target.value)}
                  placeholder={placeholder}
                  aria-label={placeholder || "Search"}
                  className="min-w-0 flex-1 bg-transparent text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:outline-none focus-visible:outline-none dark:text-white"
                />
                {!!search && (
                  <button type="button" onClick={() => setSearch!("")} aria-label="Clear search" className="rounded-full p-0.5 text-slate-400 hover:text-slate-700">
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* mobile: tap to expand */}
              <button
                type="button"
                onClick={() => setSearchOpen((current) => !current)}
                aria-label={searchOpen ? "Close search" : "Search"}
                className={`flex h-10 w-10 touch-manipulation items-center justify-center rounded-full transition active:scale-95 md:hidden ${
                  searchOpen
                    ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                    : "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
                }`}
              >
                {searchOpen ? <X className="h-4 w-4" /> : <Search className="h-4 w-4" />}
              </button>
            </>
          )}
        </div>
      </div>

      {meta}

      {!!deskMeta && (
        <div className={`mt-2.5 hidden flex-wrap items-center gap-2 md:flex ${onBack && !mobileOnlyBack ? "md:pl-10" : ""}`}>
          {deskMeta}
        </div>
      )}

      {hasSearch && searchOpen && (
        <div className="group mt-3 flex h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 transition focus-within:border-slate-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-slate-900/5 md:hidden dark:border-neutral-800 dark:bg-neutral-800 dark:focus-within:border-neutral-600 dark:focus-within:bg-neutral-900 dark:focus-within:ring-white/10">
          <Search className="h-4 w-4 shrink-0 text-slate-400 transition-colors group-focus-within:text-slate-600 dark:group-focus-within:text-neutral-300" />
          <input
            autoFocus
            value={search}
            onChange={(event) => setSearch!(event.target.value)}
            placeholder={placeholder}
            aria-label={placeholder || "Search"}
            className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:outline-none focus-visible:outline-none dark:text-white"
          />
          {!!search && (
            <button type="button" onClick={() => setSearch!("")} className="rounded-full p-1 text-slate-400">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </header>
  );
};

export default TabHeader;
