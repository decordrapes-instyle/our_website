import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  BellRing,
  Building2,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Home,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Moon,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  Sun,
  User,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import toast from "react-hot-toast";
import { uploadToCloudinary } from "../../config/cloudinary";
import type {
  ProfileForm,
  ProfileSection,
  ProfileUser,
  ProposalBranding,
} from "../../types/proposal";
import {
  type BrowserNotificationPermission,
  getNotificationPermission,
  isDesktopAlertsEnabled,
  PORTAL_NOTIF_STATE_EVENT,
  setDesktopAlertsEnabled,
  showBrowserNotification,
} from "../../utils/browserNotifications";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import TabHeader from "./TabHeader";
import { AdminContactCard } from "./portalShared";

const LazySettingsTab = lazy(() => import("./SettingsTab"));

/* ------------------------------------------------------------------ */
/* Browser Notification Permission Control inside Profile              */
/* ------------------------------------------------------------------ */

const BrowserNotificationsCard = ({
  restricted = false,
  onGoHome,
}: {
  restricted?: boolean;
  onGoHome?: () => void;
}) => {
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    () => getNotificationPermission()
  );
  const [enabled, setEnabled] = useState<boolean>(() =>
    isDesktopAlertsEnabled()
  );

  useEffect(() => {
    const syncState = () => {
      setPermission(getNotificationPermission());
      setEnabled(isDesktopAlertsEnabled());
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncState();
    };
    window.addEventListener(PORTAL_NOTIF_STATE_EVENT, syncState);
    window.addEventListener("storage", syncState);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(PORTAL_NOTIF_STATE_EVENT, syncState);
      window.removeEventListener("storage", syncState);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleToggle = (checked: boolean) => {
    setDesktopAlertsEnabled(checked);
    setEnabled(checked);
    toast(checked ? "Alerts resumed" : "Alerts paused");
  };

  const handleTest = async () => {
    const ok = await showBrowserNotification({
      title: "Test notification",
      body: "Decor Drapes alerts are working on this device.",
      tag: `portal-test-${Date.now()}`,
      routePath: restricted ? "/profile" : "/profile/quotations",
    });
    if (!ok) {
      toast.error("Could not show notification. Check browser permissions.");
    } else {
      toast.success("Test notification sent");
    }
  };

  const badge =
    permission === "unsupported"
      ? {
          label: "Unavailable",
          className:
            "bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400",
        }
      : permission === "denied"
      ? {
          label: "Blocked",
          className:
            "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        }
      : permission === "granted" && enabled
      ? {
          label: "Active",
          className:
            "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
        }
      : permission === "granted"
      ? {
          label: "Paused",
          className:
            "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        }
      : {
          label: "Off",
          className:
            "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300",
        };

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
            {permission === "granted" && enabled ? (
              <BellRing className="h-4 w-4" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Browser notifications
              </p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
              >
                {badge.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
              {permission === "unsupported"
                ? "This browser does not support desktop or push alerts."
                : permission === "denied"
                ? restricted
                  ? "Blocked by your browser. Allow notifications in site settings for warranty and portal alerts."
                  : "Blocked by your browser. Allow notifications in site settings for price list and quotation alerts."
                : permission === "granted"
                ? restricted
                  ? "Pause or resume browser alerts for warranty updates and portal notices."
                  : "Pause or resume browser alerts for price list updates, new quotations, status changes, and order updates."
                : restricted
                ? "Turn on notifications from Home to receive alerts. You can pause them here anytime once allowed."
                : "Turn on notifications from Home so you never miss price list or quotation updates. You can pause them here anytime."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          {permission === "default" && onGoHome && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onGoHome}
            >
              Go to Home
            </Button>
          )}
          {permission === "granted" && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTest}
              >
                Test
              </Button>
              <Switch
                checked={enabled}
                onCheckedChange={handleToggle}
                aria-label="Pause or resume browser notifications"
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
};

/* ------------------------------------------------------------------ */
/* Shared Menu / Detail / Input rows                                   */
/* ------------------------------------------------------------------ */

const MenuItem = ({
  icon: Icon,
  title,
  description,
  onClick,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="group flex w-full items-center gap-3 py-3.5 text-left transition"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition group-hover:bg-slate-900 group-hover:text-white dark:bg-neutral-800 dark:text-neutral-300 dark:group-hover:bg-white dark:group-hover:text-slate-900">
      <Icon className="h-5 w-5" />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-semibold text-slate-900 dark:text-white">
        {title}
      </span>
      <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-neutral-400">
        {description}
      </span>
    </span>
    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-500 dark:text-neutral-600 dark:group-hover:text-neutral-300" />
  </button>
);

const DetailRow = ({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value?: string;
}) => (
  <div className="flex items-start gap-3 py-3.5">
    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400">
      <Icon className="h-4 w-4" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p
        className={`mt-0.5 break-words text-sm ${
          value ? "font-semibold text-slate-900 dark:text-white" : "text-slate-400"
        }`}
      >
        {value || "Not added yet"}
      </p>
    </div>
  </div>
);

const FieldInput = ({
  icon: Icon,
  label,
  value,
  onChange,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <label className="block text-sm font-medium text-slate-700 dark:text-neutral-200">
    <span className="mb-1 flex items-center gap-1.5 text-slate-600 dark:text-neutral-300">
      <Icon className="h-3.5 w-3.5 text-slate-400 dark:text-neutral-500" />
      {label}
    </span>
    <input
      value={value}
      onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
        onChange(event.target.value)
      }
      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-600 dark:focus:border-neutral-500 dark:focus:ring-neutral-800"
    />
  </label>
);

/* ------------------------------------------------------------------ */
/* Avatar cropper                                                      */
/* ------------------------------------------------------------------ */

const AVATAR_OUTPUT_PX = 512;
const AVATAR_MAX_BYTES = 150 * 1024;
const AVATAR_QUALITY_STEPS = [0.86, 0.76, 0.66, 0.56];

const canvasToBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", quality)
  );

const renderAvatar = async (
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number
): Promise<Blob> => {
  let outSize = Math.min(AVATAR_OUTPUT_PX, Math.round(sw));
  let best: Blob | null = null;
  for (let pass = 0; pass < 3; pass++) {
    const canvas = document.createElement("canvas");
    canvas.width = outSize;
    canvas.height = outSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, outSize, outSize);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, sw, sw, 0, 0, outSize, outSize);
    for (const quality of AVATAR_QUALITY_STEPS) {
      const blob = await canvasToBlob(canvas, quality);
      if (!blob) throw new Error("Could not encode image");
      best = blob;
      if (blob.size <= AVATAR_MAX_BYTES) return blob;
    }
    outSize = Math.round(outSize * 0.75);
  }
  if (!best) throw new Error("Could not encode image");
  return best;
};

const AvatarCropModal = ({
  file,
  busy,
  onCancel,
  onConfirm,
}: {
  file: File;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void | Promise<void>;
}) => {
  const [src, setSrc] = useState("");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [size] = useState(() =>
    Math.max(220, Math.min(300, window.innerWidth - 72))
  );
  const [exporting, setExporting] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const working = busy || exporting;

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !working) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [working, onCancel]);

  const base = natural ? size / Math.min(natural.w, natural.h) : 1;
  const scale = base * zoom;
  const dispW = natural ? natural.w * scale : size;
  const dispH = natural ? natural.h * scale : size;

  const clampOffset = (value: { x: number; y: number }, nextZoom: number) => {
    if (!natural) return value;
    const maxX = Math.max(0, (natural.w * base * nextZoom - size) / 2);
    const maxY = Math.max(0, (natural.h * base * nextZoom - size) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, value.x)),
      y: Math.min(maxY, Math.max(-maxY, value.y)),
    };
  };

  const applyZoom = (value: number) => {
    const next = Math.min(4, Math.max(1, value));
    setZoom(next);
    setOffset((current) => clampOffset(current, next));
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      pinch.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom,
      };
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, current);
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = Array.from(pointers.current.values());
      applyZoom(
        pinch.current.zoom *
          (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist)
      );
      return;
    }
    setOffset((o) =>
      clampOffset(
        { x: o.x + current.x - previous.x, y: o.y + current.y - previous.y },
        zoom
      )
    );
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    pinch.current = null;
  };

  const confirm = async () => {
    const img = imgRef.current;
    if (!img || !natural || working) return;
    setExporting(true);
    try {
      const sw = size / scale;
      const sx = Math.max(
        0,
        Math.min(natural.w - sw, (dispW / 2 - size / 2 - offset.x) / scale)
      );
      const sy = Math.max(
        0,
        Math.min(natural.h - sw, (dispH / 2 - size / 2 - offset.y) / scale)
      );
      const blob = await renderAvatar(img, sx, sy, sw);
      await onConfirm(blob);
    } catch {
      toast.error("Couldn't process this photo. Try a different image.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Adjust profile photo"
      onClick={() => {
        if (!working) onCancel();
      }}
    >
      <div
        className="w-full rounded-t-3xl bg-white px-5 pt-5 shadow-2xl sm:max-w-sm sm:rounded-3xl dark:bg-neutral-900"
        style={{ paddingBottom: "calc(var(--safe-bottom) + 20px)" }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold">Adjust your photo</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
              Drag to reposition, pinch or use the slider to zoom.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-neutral-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="relative mx-auto mt-4 cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-slate-900 active:cursor-grabbing"
          style={{ width: size, height: size }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={(event) => applyZoom(zoom - event.deltaY * 0.002)}
        >
          {src && (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(event) =>
                setNatural({
                  w: event.currentTarget.naturalWidth,
                  h: event.currentTarget.naturalHeight,
                })
              }
              onError={() => {
                toast.error(
                  "This image format isn't supported. Try a JPG or PNG."
                );
                onCancel();
              }}
              className="pointer-events-none absolute left-1/2 top-1/2 select-none"
              style={{
                width: dispW,
                height: dispH,
                maxWidth: "none",
                opacity: natural ? 1 : 0,
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
              }}
            />
          )}
          {!natural && (
            <div className="absolute inset-0 flex items-center justify-center text-white/70">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
          <div
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-white/80"
            style={{ boxShadow: "0 0 0 999px rgba(15,23,42,.6)" }}
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <ZoomOut className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(event) => applyZoom(Number(event.target.value))}
            disabled={!natural}
            aria-label="Zoom"
            className="h-1.5 w-full cursor-pointer accent-slate-900 dark:accent-white"
          />
          <ZoomIn className="h-4 w-4 shrink-0 text-slate-400" />
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={working}
            className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50 dark:bg-neutral-800 dark:text-neutral-200"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={!natural || working}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"
          >
            {working ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4" />
            )}
            {working ? "Saving..." : "Save photo"}
          </button>
        </div>
        <p className="mt-3 text-center text-[11px] text-slate-400">
          Photos are resized and compressed automatically.
        </p>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Main Profile Tab (Account + lazy-loaded Forwarding & PDF tab)       */
/* ------------------------------------------------------------------ */

export const ProfileTab = ({
  user,
  branding,
  onSaveBranding,
  brandingStatus,
  quotationsCount,
  proposalsCount,
  section,
  setSection,
  form,
  saving,
  updateField,
  resetForm,
  save,
  logout,
  theme,
  setTheme,
  unreadCount,
  onOpenNotifications,
  onGoHome,
  onUpdateProfileImage,
  role,
  restricted,
  onRequestEdit,
  editIntent,
  onEditIntentHandled,
  onOpenWarranty,
}: {
  onRequestEdit: (section: ProfileSection) => void;
  editIntent: boolean;
  onEditIntentHandled: () => void;
  role?: string | null;
  restricted: boolean;
  user: ProfileUser;
  branding: ProposalBranding;
  onSaveBranding: (next: ProposalBranding) => Promise<void>;
  brandingStatus: { percent: number; isComplete: boolean; missing: string[] };
  quotationsCount: number;
  proposalsCount: number;
  section: ProfileSection;
  setSection: (value: ProfileSection) => void;
  form: ProfileForm;
  saving: boolean;
  updateField: (field: keyof ProfileForm, value: string) => void;
  resetForm: () => void;
  save: (event: React.FormEvent) => Promise<boolean>;
  logout: () => void;
  theme: "light" | "dark";
  setTheme: (value: "light" | "dark") => void;
  unreadCount: number;
  onOpenNotifications: () => void;
  onGoHome?: () => void;
  onUpdateProfileImage: (url: string) => Promise<void>;
  onOpenWarranty?: () => void;
}) => {
  const [editing, setEditing] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsAnchorRef = useRef<HTMLElement>(null);
  const [showContact, setShowContact] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const hasCompany = !!user.company?.trim();

  useEffect(() => {
    setEditing(editIntent && section !== "list" && section !== "settings");
    if (editIntent) onEditIntentHandled();
  }, [section, editIntent, onEditIntentHandled]);

  useEffect(() => {
    if (section === "settings" && !restricted) {
      const timer = window.setTimeout(() => {
        settingsAnchorRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [section, restricted]);

  const goBack = () => {
    resetForm();
    setEditing(false);
    setSection("list");
  };

  const handleImageSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setUploadError("Please choose an image file.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError("Image must be under 15MB.");
      return;
    }
    setUploadError(null);
    setCropFile(file);
  };

  const handleCropConfirm = async (blob: Blob) => {
    setUploadingImage(true);
    try {
      const file = new File([blob], `avatar-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const url = await uploadToCloudinary(file);
      await onUpdateProfileImage(url);
      setCropFile(null);
    } catch {
      toast.error("Couldn't upload your photo. Try again.");
    } finally {
      setUploadingImage(false);
    }
  };

  const themeToggle = (
    <button
      type="button"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-label="Switch theme"
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-600 transition active:scale-95 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
    >
      {theme === "dark" ? (
        <Sun className="h-4 w-4" />
      ) : (
        <Moon className="h-4 w-4" />
      )}
    </button>
  );

  const profileHeaderExtra = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onOpenNotifications}
        aria-label="Notifications"
        className="relative flex h-9 w-9 touch-manipulation items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition active:scale-95 hover:bg-slate-50 md:hidden dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-neutral-900">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      <Link
        to="/"
        className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-700 transition active:scale-95 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
        title="Return to main website"
      >
        <Home className="h-3.5 w-3.5 text-slate-500" />
        <span className="hidden sm:inline">Website</span>
      </Link>
      {themeToggle}
    </div>
  );

  if (section === "list" || section === "settings") {
    const checklist = restricted
      ? [!!user.profileImage, !!user.displayName?.trim(), !!user.phone?.trim()]
      : [
          !!user.profileImage,
          !!user.displayName?.trim(),
          !!user.phone?.trim(),
          hasCompany,
          !!user.address?.trim(),
        ];
    const completeness = Math.round(
      (checklist.filter(Boolean).length / checklist.length) * 100
    );

    const menuItems = restricted
      ? [
          {
            key: "personal",
            icon: User,
            title: "Personal information",
            description: user.phone ? user.phone : "Name, phone and bio",
            onClick: () => setSection("personal"),
          },
          ...(hasCompany
            ? [
                {
                  key: "company",
                  icon: Building2,
                  title: "Business details",
                  description: user.company || "Company, GST and address",
                  onClick: () => setSection("company"),
                },
              ]
            : []),
          {
            key: "warranty",
            icon: ShieldCheck,
            title: "Warranty certificates",
            description: "Official product coverage & certificates",
            onClick: () => {
              if (onOpenWarranty) onOpenWarranty();
              else if (onGoHome) onGoHome();
            },
          },
        ]
      : [
          {
            key: "personal",
            icon: User,
            title: "Personal information",
            description: user.phone ? user.phone : "Name, phone and bio",
            onClick: () => setSection("personal"),
          },
          {
            key: "company",
            icon: Building2,
            title: "Company information",
            description: user.company || "Company, GST and address",
            onClick: () => setSection("company"),
          },
          {
            key: "warranty",
            icon: ShieldCheck,
            title: "Warranty certificates",
            description: "Official product coverage & certificates",
            onClick: () => {
              if (onOpenWarranty) onOpenWarranty();
              else if (onGoHome) onGoHome();
            },
          },
        ];

    return (
      <div className="space-y-8">
        <TabHeader
          eyebrow=""
          title="Profile"
          onBack={restricted ? undefined : onGoHome}
          extra={profileHeaderExtra}
        />

        {/* Compact Identity Header */}
        <section className="flex flex-col items-start justify-between gap-5 rounded-2xl border border-slate-200/80 bg-white p-5 sm:flex-row sm:items-center sm:p-6 dark:border-neutral-800 dark:bg-neutral-900">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImage}
                aria-label="Change profile photo"
                className="group relative block h-16 w-16 overflow-hidden rounded-full ring-2 ring-slate-100 sm:h-20 sm:w-20 dark:ring-neutral-800"
              >
                {user.profileImage ? (
                  <img
                    src={user.profileImage}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center bg-slate-100 dark:bg-neutral-800">
                    <User className="h-7 w-7 text-slate-400 dark:text-neutral-500" />
                  </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Camera className="h-4 w-4" />
                </span>
              </button>
              <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white ring-2 ring-white dark:bg-white dark:text-slate-900 dark:ring-neutral-900">
                {uploadingImage ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Camera className="h-3 w-3" />
                )}
              </span>
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-lg font-semibold text-slate-900 sm:text-xl dark:text-white">
                {user.displayName || "User"}
              </h3>
              <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                {user.email}
              </p>
              {user.company && (
                <p className="mt-0.5 truncate text-xs text-slate-400 dark:text-neutral-500">
                  {user.company}
                </p>
              )}
              {uploadError && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                restricted
                  ? "bg-slate-100 text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
                  : "bg-slate-900 text-white dark:bg-white dark:text-neutral-900"
              }`}
            >
              <ShieldCheck className="h-3 w-3" />
              {restricted
                ? "Customer"
                : role === "admin"
                ? "Admin"
                : "Partner"}
            </span>
            <span
              title={
                completeness === 100
                  ? "Profile complete"
                  : `Profile ${completeness}% complete`
              }
              className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold tabular-nums text-slate-600 dark:bg-neutral-800 dark:text-neutral-300"
            >
              {completeness}%
            </span>
          </div>
        </section>

        {/* Overview KPIs or Warranty highlight */}
        {restricted ? (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-200">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Warranty certificates
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                    Access registered guarantees, validity dates, and link new
                    certificates.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onOpenWarranty) onOpenWarranty();
                }}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200"
              >
                Open warranties
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Quotations
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {quotationsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Proposals
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {proposalsCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 dark:border-neutral-800 dark:bg-neutral-900">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Branding
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
                {brandingStatus.percent}%
              </p>
            </div>
          </section>
        )}

        {/* Identity, Business & Records */}
        <section className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-neutral-500">
              Identity &amp; business
            </p>
            <div className="mt-1.5 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white px-4 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
              {menuItems
                .filter((item) => item.key === "personal" || item.key === "company")
                .map((item) => (
                  <MenuItem
                    key={item.key}
                    icon={item.icon}
                    title={item.title}
                    description={item.description}
                    onClick={item.onClick}
                  />
                ))}
            </div>
          </div>

          <div>
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-neutral-500">
              Records
            </p>
            <div className="mt-1.5 divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white px-4 dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
              {menuItems
                .filter((item) => item.key === "warranty")
                .map((item) => (
                  <MenuItem
                    key={item.key}
                    icon={item.icon}
                    title={item.title}
                    description={item.description}
                    onClick={item.onClick}
                  />
                ))}
            </div>
          </div>
        </section>

        {/* Merged Settings & Forwarding directly inline — no tabs */}
        {!restricted ? (
          <section
            ref={settingsAnchorRef}
            id="settings-forwarding"
            className="scroll-mt-24 space-y-3"
          >
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-neutral-500">
              Settings &amp; forwarding
            </p>
            <Suspense
              fallback={
                <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-16 text-xs text-slate-500 dark:border-neutral-800 dark:bg-neutral-900">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading settings &amp; forwarding…
                </div>
              }
            >
              <LazySettingsTab
                branding={branding}
                onSaveBranding={onSaveBranding}
                theme={theme}
                setTheme={setTheme}
                notificationsSlot={
                  <BrowserNotificationsCard
                    restricted={false}
                    onGoHome={onGoHome}
                  />
                }
              />
            </Suspense>
          </section>
        ) : (
          <section className="space-y-3">
            <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400 dark:text-neutral-500">
              Preferences
            </p>
            <BrowserNotificationsCard
              restricted={true}
              onGoHome={onGoHome}
            />
            <div className="px-0.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                <button
                  type="button"
                  onClick={() =>
                    hasCompany
                      ? setShowContact((v) => !v)
                      : onRequestEdit("company")
                  }
                  className="inline-flex items-center gap-1 font-medium text-slate-500 transition hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white"
                >
                  {hasCompany ? (
                    <>
                      Partner access pending review for{" "}
                      <span className="font-semibold text-slate-700 dark:text-neutral-200">
                        {user.company}
                      </span>{" "}
                      · Contact team →
                    </>
                  ) : (
                    <>Interior designer or dealer? Request partner access →</>
                  )}
                </button>
              </div>
              {hasCompany && (
                <div
                  className="grid transition-[grid-template-rows] duration-300 ease-out"
                  style={{ gridTemplateRows: showContact ? "1fr" : "0fr" }}
                >
                  <div
                    className={`overflow-hidden ${showContact ? "" : "invisible"}`}
                    aria-hidden={!showContact}
                  >
                    <div className="pt-3">
                      <AdminContactCard
                        userName={user.displayName}
                        company={user.company}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Session */}
        <section className="border-t border-slate-200/80 pt-6 dark:border-neutral-800">
          <div className="flex items-center justify-between gap-4 px-0.5">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Sign out
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                End your current portal session.
              </p>
            </div>
            <button
              onClick={logout}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </section>

        {cropFile && (
          <AvatarCropModal
            file={cropFile}
            busy={uploadingImage}
            onCancel={() => {
              if (!uploadingImage) setCropFile(null);
            }}
            onConfirm={handleCropConfirm}
          />
        )}
      </div>
    );
  }

  const personal = section === "personal";

  const headerExtra = !editing ? (
    <button
      type="button"
      onClick={() => setEditing(true)}
      className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition active:scale-95 hover:bg-slate-50 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
    >
      <Pencil className="h-3.5 w-3.5" />
      Edit
    </button>
  ) : undefined;

  const header = (
    <TabHeader
      eyebrow={personal ? "Personal information" : "Company information"}
      title={personal ? "About you" : "Your business"}
      onBack={goBack}
      mobileOnlyBack={false}
      extra={headerExtra}
    />
  );

  if (!editing) {
    return (
      <div className="space-y-6">
        {header}
        <p className="px-0.5 text-sm text-slate-500 dark:text-neutral-400">
          Select edit to change these details.
        </p>
        <section className="divide-y divide-slate-100 dark:divide-neutral-800">
          {personal ? (
            <>
              <DetailRow icon={User} label="Full name" value={user.displayName} />
              <DetailRow icon={Mail} label="Email" value={user.email} />
              <DetailRow icon={Phone} label="Phone" value={user.phone} />
              <DetailRow icon={FileText} label="Bio" value={user.bio} />
            </>
          ) : (
            <>
              <DetailRow
                icon={Building2}
                label="Company name"
                value={user.company}
              />
              <DetailRow
                icon={MapPin}
                label="Company address"
                value={user.address}
              />
              <DetailRow
                icon={ShieldCheck}
                label="GST number"
                value={user.gst}
              />
            </>
          )}
        </section>
      </div>
    );
  }

  return (
    <form
      className="space-y-6"
      onSubmit={async (event) => {
        const ok = await save(event);
        if (ok) {
          setEditing(false);
          if (restricted && !personal && form.company.trim()) setSection("list");
        }
      }}
    >
      {header}
      <p className="px-0.5 text-sm text-slate-500 dark:text-neutral-400">
        Update your details below and save when you&apos;re done.
      </p>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {personal ? (
            <>
              <FieldInput
                icon={User}
                label="Full name"
                value={form.displayName}
                onChange={(value) => updateField("displayName", value)}
              />
              <FieldInput
                icon={Phone}
                label="Phone"
                value={form.phone}
                onChange={(value) => updateField("phone", value)}
              />
              <FieldInput
                icon={FileText}
                label="Bio"
                value={form.bio}
                onChange={(value) => updateField("bio", value)}
              />
            </>
          ) : (
            <>
              <FieldInput
                icon={Building2}
                label="Company name"
                value={form.company}
                onChange={(value) => updateField("company", value)}
              />
              <FieldInput
                icon={MapPin}
                label="Company address"
                value={form.address}
                onChange={(value) => updateField("address", value)}
              />
              <FieldInput
                icon={ShieldCheck}
                label="GST number"
                value={form.gst}
                onChange={(value) => updateField("gst", value)}
              />
            </>
          )}
        </div>
        <div className="flex gap-2 pt-1">
          <button
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-slate-900"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setEditing(false);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:bg-neutral-800 dark:text-neutral-200"
          >
            <X className="h-4 w-4" />
            Cancel
          </button>
        </div>
      </div>
    </form>
  );
};

export default ProfileTab;
