import React, { useContext, useState, useRef, useEffect } from "react";
import { ThemeContext } from "../../context/ThemeContext";
import { Sun, Moon, Monitor, Check, ChevronDown } from "lucide-react";

type ThemeChoice = "light" | "dark" | "system";

const THEME_OPTIONS: Array<{
  value: ThemeChoice;
  label: string;
  hint: string;
  icon: React.ElementType;
  accentClass: string;
}> = [
  {
    value: "light",
    label: "Light",
    hint: "Bright daylight",
    icon: Sun,
    accentClass: "text-[#d97706] dark:text-[#fbbf24]",
  },
  {
    value: "dark",
    label: "Dark",
    hint: "Easy on eyes",
    icon: Moon,
    accentClass: "text-[#058dd0] dark:text-[#4db8ee]",
  },
  {
    value: "system",
    label: "System",
    hint: "Match device",
    icon: Monitor,
    accentClass: "text-neutral-600 dark:text-neutral-300",
  },
];

const ThemeToggle: React.FC = () => {
  const { theme, setTheme } = useContext(ThemeContext);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const active =
    THEME_OPTIONS.find((opt) => opt.value === theme) || THEME_OPTIONS[2];
  const ActiveIcon = active.icon;

  return (
    <>
      {/* Mobile: sleek segmented pill */}
      <div
        role="group"
        aria-label="Color theme"
        className="flex md:hidden items-center gap-0.5 rounded-full bg-neutral-100 p-1 dark:bg-neutral-800/90"
      >
        {THEME_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isActive = theme === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setTheme(opt.value)}
              aria-pressed={isActive}
              aria-label={`Use ${opt.label.toLowerCase()} theme`}
              title={opt.label}
              className={`flex h-7 w-8 items-center justify-center rounded-full transition-colors ${
                isActive
                  ? `bg-white shadow-xs dark:bg-neutral-900 ${opt.accentClass}`
                  : "text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          );
        })}
      </div>

      {/* Desktop: compact frosted dropdown */}
      <div className="hidden md:block relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Select theme"
          className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
            open
              ? "border-[#058dd0]/50 bg-[#058dd0]/5 text-neutral-900 dark:border-[#4db8ee]/50 dark:bg-[#058dd0]/10 dark:text-white"
              : "border-neutral-200/90 bg-white text-neutral-700 hover:border-neutral-300 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:border-neutral-700 dark:hover:text-white"
          }`}
        >
          <ActiveIcon className={`h-3.5 w-3.5 ${active.accentClass}`} />
          <span>{active.label}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-neutral-400 transition-transform duration-150 ${
              open ? "rotate-180 text-[#058dd0] dark:text-[#4db8ee]" : ""
            }`}
          />
        </button>

        {open && (
          <div
            role="menu"
            aria-label="Appearance options"
            className="absolute right-0 mt-2 w-48 overflow-hidden rounded-2xl bg-white/95 p-1.5 backdrop-blur-xl ring-1 ring-slate-900/[0.07] shadow-[0_18px_44px_-14px_rgba(15,23,42,0.24)] dark:bg-neutral-900/95 dark:ring-white/[0.08] dark:shadow-[0_20px_48px_-16px_rgba(0,0,0,0.82)] z-50 animate-fadeIn"
          >
            <p className="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-neutral-400 dark:text-neutral-500">
              Appearance
            </p>
            <div className="space-y-0.5">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isActive = theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    onClick={() => {
                      setTheme(opt.value);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                      isActive
                        ? "bg-[#058dd0]/[0.08] text-neutral-900 dark:bg-[#058dd0]/15 dark:text-white"
                        : "text-neutral-700 hover:bg-neutral-100/90 dark:text-neutral-300 dark:hover:bg-neutral-800/80"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        isActive
                          ? "bg-white shadow-xs dark:bg-neutral-800"
                          : "bg-neutral-100 dark:bg-neutral-800/70"
                      } ${opt.accentClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-semibold leading-tight">
                        {opt.label}
                      </span>
                      <span className="block text-[10px] text-neutral-500 dark:text-neutral-400 leading-tight mt-0.5">
                        {opt.hint}
                      </span>
                    </span>
                    {isActive && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#058dd0] dark:text-[#4db8ee]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default ThemeToggle;
