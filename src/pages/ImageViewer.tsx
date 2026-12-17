import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, ImageOff, Minus, Plus, RefreshCw, X } from "lucide-react";
import Spinner from "../components/common/Spinner";

const LOGO_CYCLE_MS = 650; // Fast single brand-logo draw stroke in Spinner.tsx before revealing image
const GRACE_MS = 120; // Image not ready by now? Only then show the logo loader.
const GRACE_SEEN_MS = 550; // Opened before on this device (likely cached): wait longer before showing the logo loader.
const REVEAL_MS = 260; // Fast snap-to-focus duration + tiny buffer before removing preview layer
const SEEN_KEY = "dd-iv-seen";

/* ------------------------------------------------------------------ */
/* "Seen before" hint: a reload of an already-viewed image feels instant */
/* ------------------------------------------------------------------ */

function readSeen(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

function markSeen(key: string) {
  try {
    const list = readSeen().filter((k) => k !== key);
    list.push(key);
    localStorage.setItem(SEEN_KEY, JSON.stringify(list.slice(-80)));
  } catch {
    /* storage unavailable: harmless */
  }
}

/* ------------------------------------------------------------------ */
/* Candidates: full image URL + a tiny preview of the same picture     */
/* ------------------------------------------------------------------ */

type Candidate = { url: string; preview: string | null };

function buildCloudinaryCandidates(rawId: string, cloudOverride: string | null): Candidate[] {
  const id = rawId.trim();
  if (!id) return [];

  if (
    id.startsWith("http://") ||
    id.startsWith("https://") ||
    id.startsWith("/") ||
    id.startsWith("data:")
  ) {
    return [{ url: id, preview: null }];
  }

  const cleanId = id.replace(/^\/+/, "");
  const envCloud = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || "").trim();
  const clouds = Array.from(
    new Set([cloudOverride?.trim(), envCloud, "dmiwq3l2s", "ds6um53cx"].filter(Boolean))
  ) as string[];

  const candidates: Candidate[] = [];
  for (const cloud of clouds) {
    const base = `https://res.cloudinary.com/${cloud}/image/upload`;
    // ~1-2 KB preview: arrives almost instantly and "develops" while the real file downloads
    const preview = `${base}/w_64,q_40,f_auto/${cleanId}`;
    candidates.push({ url: `${base}/q_auto:best,f_auto/${cleanId}`, preview });
    candidates.push({ url: `${base}/${cleanId}`, preview });
  }
  return candidates;
}

/* ------------------------------------------------------------------ */
/* Real loading: streamed download with byte-level progress            */
/* (progress drives how far the blurred preview has "developed")        */
/* ------------------------------------------------------------------ */

type LoadStage = "connecting" | "downloading" | "decoding" | "ready";
type LoadProgress = { stage: LoadStage; loaded: number; total: number };
type ImageSize = { width: number; height: number };
type LoadedImage = ImageSize & { src: string };

const INITIAL_PROGRESS: LoadProgress = { stage: "connecting", loaded: 0, total: 0 };

// 0..1. Never claims 100% until the file is downloaded AND decoded.
function progressFraction(p: LoadProgress): number {
  switch (p.stage) {
    case "ready":
      return 1;
    case "decoding":
      return 0.97;
    case "connecting":
      return 0.03;
    default:
      if (p.total > 0) return Math.min(0.95, 0.04 + 0.91 * (p.loaded / p.total));
      // Server didn't announce a size: ease toward 90% as bytes arrive, without lying
      return Math.min(0.9, 0.04 + 0.86 * (1 - Math.exp(-p.loaded / 600_000)));
  }
}

async function downloadImage(
  url: string,
  signal: AbortSignal,
  onProgress: (p: LoadProgress) => void
): Promise<Blob | null> {
  // force-cache: image URLs are immutable, so prefer the browser cache even on a page reload
  const response = await fetch(url, { mode: "cors", cache: "force-cache", signal });
  const contentType = response.headers.get("content-type") || "";
  if (!response.ok || (contentType && !contentType.startsWith("image/"))) return null;

  const total = Number(response.headers.get("content-length")) || 0;
  onProgress({ stage: "downloading", loaded: 0, total });

  if (!response.body) return response.blob();

  const reader = response.body.getReader();
  const chunks: BlobPart[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      loaded += value.byteLength;
      onProgress({ stage: "downloading", loaded, total });
    }
  }
  return new Blob(chunks, contentType ? { type: contentType } : undefined);
}

// Loads + decodes an image off-screen so the reveal never starts on a half-painted picture
function probeImage(src: string): Promise<ImageSize | null> {
  return new Promise((resolve) => {
    const probe = new Image();
    probe.onload = async () => {
      try {
        if (typeof probe.decode === "function") await probe.decode().catch(() => {});
      } catch {
        /* ignore */
      }
      resolve(probe.naturalWidth > 0 ? { width: probe.naturalWidth, height: probe.naturalHeight } : null);
    };
    probe.onerror = () => resolve(null);
    probe.src = src;
  });
}

async function resolveCandidate(
  url: string,
  signal: AbortSignal,
  onProgress: (p: LoadProgress) => void
): Promise<LoadedImage | null> {
  if (url.startsWith("http")) {
    try {
      const blob = await downloadImage(url, signal, onProgress);
      if (blob && blob.size > 0) {
        onProgress({ stage: "decoding", loaded: blob.size, total: blob.size });
        const objUrl = URL.createObjectURL(blob);
        const size = await probeImage(objUrl);
        if (size) return { src: objUrl, ...size };
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      if (signal.aborted) return null;
      // Fall through to the plain <img> preload test (covers servers without CORS headers)
    }
  }

  onProgress({ stage: "decoding", loaded: 0, total: 0 });
  const size = await probeImage(url);
  return size ? { src: url, ...size } : null;
}

/* ------------------------------------------------------------------ */
/* Visual helpers                                                      */
/* ------------------------------------------------------------------ */

// Fit the picture's aspect ratio inside the viewport (same 2rem gutter as before).
// Used by BOTH the loading preview and the final image, so nothing jumps at reveal time.
function frameStyle({ width, height }: ImageSize): CSSProperties {
  return {
    aspectRatio: `${width} / ${height}`,
    width: `min(calc(100vw - 2rem), calc((100dvh - 2rem) * ${width / height}))`,
  };
}

// The blurred preview "develops" as real bytes arrive: sharper, more colourful, more present.
// It ends exactly on GHOST_END, which is where the reveal picks it up.
function ghostStyle(p: number): CSSProperties {
  return {
    opacity: 0.12 + 0.36 * p,
    filter: `blur(${(18 - 10 * p).toFixed(1)}px) saturate(${(0.6 + 0.4 * p).toFixed(2)})`,
    transform: "scale(1.04)", // hides the soft edge a blur creates
    transition: "opacity 150ms ease-out, filter 150ms ease-out",
  };
}
const GHOST_END: CSSProperties = {
  opacity: 0.48,
  filter: "blur(8px) saturate(1)",
  transform: "scale(1.04)",
};

/**
 * Minimal, distraction-free full-screen image viewer opened from PDF hyperlinks.
 *
 * - Every load plays the same single reveal: the image comes into focus.
 * - Image cached / opened before: no logo loader and no wait, the reveal just plays straight away.
 * - Otherwise: the brand logo draws once while a blurred preview of the real photo develops
 *   behind it, then the sharp image resolves out of that blur.
 */
export default function ImageViewer() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const openedFromCatalogueDetail =
    Boolean(location.state) &&
    typeof location.state === "object" &&
    "fromCatalogueDetail" in location.state &&
    location.state.fromCatalogueDetail === true;
  const hasRouterHistory =
    typeof window !== "undefined" &&
    ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;
  const canClose = openedFromCatalogueDetail || hasRouterHistory;

  const closeViewer = useCallback(() => {
    if (!canClose) return;
    if (hasRouterHistory) {
      navigate(-1);
    } else {
      navigate("/catalogue");
    }
  }, [canClose, hasRouterHistory, navigate]);

  const pathFallbackId = useMemo(() => {
    const trimmed = location.pathname.replace(/^\/view\/?/, "").trim();
    return trimmed ? decodeURIComponent(trimmed) : "";
  }, [location.pathname]);

  const imageId = (params.get("id") || pathFallbackId).trim();
  const imageName = (params.get("name") || "").trim();
  const cloudParam = params.get("cloud");

  const candidates = useMemo(
    () => buildCloudinaryCandidates(imageId, cloudParam),
    [imageId, cloudParam]
  );

  const [attempt, setAttempt] = useState(0);
  const [image, setImage] = useState<LoadedImage | null>(null);
  const [preview, setPreview] = useState<LoadedImage | null>(null);
  const [progress, setProgress] = useState<LoadProgress>(INITIAL_PROGRESS);
  const [loading, setLoading] = useState<boolean>(true);
  const [showLoader, setShowLoader] = useState<boolean>(false);
  const [quick, setQuick] = useState<boolean>(false); // true = it was fast/cached, so no loader was shown
  const [failed, setFailed] = useState<boolean>(false);
  const [revealDone, setRevealDone] = useState<boolean>(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [hoveringOutsideImage, setHoveringOutsideImage] = useState(false);
  const imageFrameRef = useRef<HTMLDivElement>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{
    zoom: number;
    offset: { x: number; y: number };
    point: { x: number; y: number };
    distance: number;
    center: { x: number; y: number };
  } | null>(null);
  const tapRef = useRef<{
    pointerId: number;
    downX: number;
    downY: number;
    moved: boolean;
    multi: boolean;
  } | null>(null);

  useEffect(() => {
    document.title = imageName
      ? `${imageName} | Decor Drapes Instyle`
      : "Image Viewer | Decor Drapes Instyle";
  }, [imageName]);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    pointersRef.current.clear();
    gestureRef.current = null;
  }, [imageId]);

  useEffect(() => {
    if (!canClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeViewer();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canClose, closeViewer]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let settled = false;
    let createdBlobUrl = "";
    let lastEmit = 0;
    let graceTimer = 0;
    let loaderShown = false as boolean;
    let cycleDone: Promise<void> = Promise.resolve();

    // Chunks can arrive dozens of times a second; keep React renders to ~16/s
    const emit = (next: LoadProgress) => {
      if (!active) return;
      const now = performance.now();
      if (next.stage === "downloading" && now - lastEmit < 60) return;
      lastEmit = now;
      setProgress(next);
    };

    const resolveInBackground = async () => {
      if (candidates.length === 0) {
        if (active) {
          setImage(null);
          setFailed(true);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setShowLoader(false);
      setQuick(false);
      setFailed(false);
      setRevealDone(false);
      setImage(null);
      setPreview(null);
      setProgress(INITIAL_PROGRESS);

      // Only show the loader if the image isn't ready almost immediately (i.e. not cached).
      // Images opened before on this device get a longer grace period.
      const cacheKey = candidates[0].url;
      const grace = readSeen().includes(cacheKey) ? GRACE_SEEN_MS : GRACE_MS;
      graceTimer = window.setTimeout(() => {
        if (!active || settled) return;
        loaderShown = true;
        // The logo gets its one full stroke, starting from the moment it appears
        cycleDone = new Promise<void>((resolve) => window.setTimeout(resolve, LOGO_CYCLE_MS));
        setShowLoader(true);
      }, grace);

      const triedPreviews = new Set<string>();
      let previewShown = false;
      let found: LoadedImage | null = null;

      for (const candidate of candidates) {
        if (!active) return;
        emit(INITIAL_PROGRESS);

        // Fire the tiny preview in parallel with the real download
        const previewUrl = candidate.preview;
        if (previewUrl && !triedPreviews.has(previewUrl)) {
          triedPreviews.add(previewUrl);
          void probeImage(previewUrl).then((size) => {
            if (active && size && !previewShown) {
              previewShown = true;
              setPreview({ src: previewUrl, ...size });
            }
          });
        }

        const resolved = await resolveCandidate(candidate.url, controller.signal, emit);
        if (resolved) {
          if (resolved.src.startsWith("blob:")) createdBlobUrl = resolved.src;
          found = resolved;
          break;
        }
      }

      settled = true;
      window.clearTimeout(graceTimer);

      if (found) {
        emit({ stage: "ready", loaded: 1, total: 1 });
        markSeen(cacheKey);
      }

      await cycleDone; // resolves instantly when no loader was ever shown
      if (!active) {
        if (createdBlobUrl) URL.revokeObjectURL(createdBlobUrl);
        return;
      }

      if (found) {
        setQuick(!loaderShown);
        setImage(found);
        setLoading(false);
      } else {
        setFailed(true);
        setLoading(false);
      }
    };

    resolveInBackground();

    return () => {
      active = false;
      window.clearTimeout(graceTimer);
      controller.abort(); // stop downloading bytes nobody will see
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [candidates, attempt]);

  // Remove the temporary preview layer once the reveal has finished
  useEffect(() => {
    if (loading || !image || failed) return;
    const timer = window.setTimeout(() => setRevealDone(true), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [loading, image, failed]);

  const isBlankViewer = !imageId;
  const progressValue = progressFraction(progress);

  const clampOffset = (nextZoom: number, nextOffset: { x: number; y: number }) => {
    const frame = imageFrameRef.current;
    if (!frame) return nextOffset;
    const bounds = frame.getBoundingClientRect();
    const imageAspect = image ? image.width / image.height : 1;
    const frameAspect = bounds.width / bounds.height;
    const imageWidth = imageAspect > frameAspect ? bounds.width : bounds.height * imageAspect;
    const imageHeight = imageAspect > frameAspect ? bounds.width / imageAspect : bounds.height;
    const maxX = (imageWidth * (nextZoom - 1)) / 2;
    const maxY = (imageHeight * (nextZoom - 1)) / 2;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextOffset.x)),
      y: Math.max(-maxY, Math.min(maxY, nextOffset.y)),
    };
  };

  const zoomAt = (point: { x: number; y: number }, factor: number) => {
    const nextZoom = Math.max(1, Math.min(5, zoom * factor));
    const ratio = nextZoom / zoom;
    const nextOffset = nextZoom === 1
      ? { x: 0, y: 0 }
      : {
          x: point.x - (point.x - offset.x) * ratio,
          y: point.y - (point.y - offset.y) * ratio,
        };
    setZoom(nextZoom);
    setOffset(clampOffset(nextZoom, nextOffset));
  };

  const localPoint = (clientX: number, clientY: number, frame: HTMLElement) => {
    const bounds = frame.getBoundingClientRect();
    return {
      x: clientX - bounds.left - bounds.width / 2,
      y: clientY - bounds.top - bounds.height / 2,
    };
  };

  const isPointInsideRenderedImage = (clientX: number, clientY: number): boolean => {
    const frame = imageFrameRef.current;
    if (!frame || !image) return true;
    const bounds = frame.getBoundingClientRect();
    const imageAspect = image.width / image.height;
    const frameAspect = bounds.width / bounds.height;
    const baseW = imageAspect > frameAspect ? bounds.width : bounds.height * imageAspect;
    const baseH = imageAspect > frameAspect ? bounds.width / imageAspect : bounds.height;
    const halfW = (baseW * zoom) / 2;
    const halfH = (baseH * zoom) / 2;
    const centerX = bounds.left + bounds.width / 2 + offset.x;
    const centerY = bounds.top + bounds.height / 2 + offset.y;
    return Math.abs(clientX - centerX) <= halfW && Math.abs(clientY - centerY) <= halfH;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = localPoint(event.clientX, event.clientY, event.currentTarget);
    pointersRef.current.set(event.pointerId, point);
    if (pointersRef.current.size === 1) {
      tapRef.current = {
        pointerId: event.pointerId,
        downX: event.clientX,
        downY: event.clientY,
        moved: false,
        multi: false,
      };
    } else if (tapRef.current) {
      tapRef.current.multi = true;
    }

    if (pointersRef.current.size === 2) {
      const [first, second] = Array.from(pointersRef.current.values());
      const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      gestureRef.current = {
        zoom,
        offset,
        point,
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        center,
      };
    } else {
      gestureRef.current = { zoom, offset, point, distance: 0, center: point };
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && !pointersRef.current.has(event.pointerId)) {
      const outside = !isPointInsideRenderedImage(event.clientX, event.clientY);
      if (outside !== hoveringOutsideImage) {
        setHoveringOutsideImage(outside);
      }
    }
    if (!pointersRef.current.has(event.pointerId)) return;
    if (
      tapRef.current &&
      tapRef.current.pointerId === event.pointerId &&
      Math.hypot(event.clientX - tapRef.current.downX, event.clientY - tapRef.current.downY) > 6
    ) {
      tapRef.current.moved = true;
    }
    const point = localPoint(event.clientX, event.clientY, event.currentTarget);
    pointersRef.current.set(event.pointerId, point);
    const gesture = gestureRef.current;
    if (!gesture) return;

    if (pointersRef.current.size >= 2 && gesture.distance > 0) {
      const [first, second] = Array.from(pointersRef.current.values());
      const center = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const nextZoom = Math.max(1, Math.min(5, gesture.zoom * (distance / gesture.distance)));
      const ratio = nextZoom / gesture.zoom;
      const nextOffset = nextZoom === 1
        ? { x: 0, y: 0 }
        : {
            x: center.x - (gesture.center.x - gesture.offset.x) * ratio,
            y: center.y - (gesture.center.y - gesture.offset.y) * ratio,
          };
      setZoom(nextZoom);
      setOffset(clampOffset(nextZoom, nextOffset));
    } else if (pointersRef.current.size === 1 && gesture.zoom > 1) {
      setOffset(clampOffset(gesture.zoom, {
        x: gesture.offset.x + point.x - gesture.point.x,
        y: gesture.offset.y + point.y - gesture.point.y,
      }));
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId);
    const tap = tapRef.current;
    if (pointersRef.current.size === 1) {
      const [point] = Array.from(pointersRef.current.values());
      gestureRef.current = { zoom, offset, point, distance: 0, center: point };
    } else {
      gestureRef.current = null;
      tapRef.current = null;
    }

    if (
      event.type === "pointerup" &&
      canClose &&
      tap &&
      tap.pointerId === event.pointerId &&
      !tap.moved &&
      !tap.multi &&
      (event.pointerType !== "mouse" || event.button === 0) &&
      !isPointInsideRenderedImage(event.clientX, event.clientY)
    ) {
      closeViewer();
    }
  };

  return (
    <div
      className="iv-root fixed inset-0 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white flex items-center justify-center overflow-hidden select-none p-0"
      onClick={(event) => {
        if (canClose && event.target === event.currentTarget) {
          closeViewer();
        }
      }}
    >
      <style>{`
        /* Fast single brand logo stroke, holding cleanly at 100% without erasing out */
        @keyframes iv-logo-draw {
          0% { clip-path: inset(0 100% 0 0); opacity: 0.65; }
          85% { clip-path: inset(0 0% 0 0); opacity: 1; }
          100% { clip-path: inset(0 0% 0 0); opacity: 1; }
        }
        .iv-root .dd-logo-draw,
        .iv-root .dd-logo-draw * {
          animation: iv-logo-draw 650ms cubic-bezier(0.22, 1, 0.36, 1) 1 forwards !important;
        }

        /* The blurred preview fades in as soon as it arrives */
        @keyframes iv-ghost-in {
          from { opacity: 0; }
        }
        .iv-ghost-in {
          animation: iv-ghost-in 180ms ease-out both;
        }

        /* Fast snap into focus once the logo cycle completes (or immediately when cached) */
        @keyframes iv-resolve-in {
          0% { opacity: 0; filter: blur(6px); transform: scale(1.015); }
          100% { opacity: 1; filter: blur(0px); transform: scale(1); }
        }
        .iv-resolve {
          will-change: opacity, filter, transform;
          animation: iv-resolve-in 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        @keyframes iv-ghost-settle {
          from { transform: scale(1.04); }
          to { transform: scale(1); }
        }
        .iv-ghost-settle {
          animation: iv-ghost-settle 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @media (prefers-reduced-motion: reduce) {
          .iv-root .dd-logo-draw,
          .iv-root .dd-logo-draw *,
          .iv-ghost-in,
          .iv-resolve,
          .iv-ghost-settle {
            animation: none !important;
          }
          .iv-root .dd-logo-draw {
            clip-path: inset(0 0% 0 0) !important;
            opacity: 1 !important;
          }
        }
      `}</style>

      {/* Loader: only appears when the image genuinely takes a moment */}
      {loading && showLoader && (
        <>
          {/* Blurred preview of the real photo, developing as bytes arrive */}
          {preview && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div className="relative overflow-hidden" style={frameStyle(preview)}>
                <img
                  src={preview.src}
                  alt=""
                  className="iv-ghost-in absolute inset-0 h-full w-full object-cover"
                  style={ghostStyle(progressValue)}
                />
              </div>
            </div>
          )}

          <div className="relative z-10">
            <Spinner fullScreen={false} text="" size="md" />
          </div>
        </>
      )}

      {!loading && image && !failed && (
        <div
          ref={imageFrameRef}
          key={`${image.src}-${attempt}`}
          className="absolute inset-0 h-full w-full overflow-hidden"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={(event) => {
            event.preventDefault();
            zoomAt(
              localPoint(event.clientX, event.clientY, event.currentTarget),
              Math.exp(-event.deltaY * 0.001)
            );
          }}
          aria-label="Image viewer. Pinch or use the mouse wheel to zoom, drag to pan, click outside or press Escape to close."
          style={{
            touchAction: "none",
            cursor: hoveringOutsideImage && canClose ? "pointer" : zoom > 1 ? "grab" : "zoom-in",
          }}
        >
          {/* The preview stays underneath until the sharp image has fully resolved over it */}
          {!quick && preview && !revealDone && (
            <img
              aria-hidden="true"
              src={preview.src}
              alt=""
              className="iv-ghost-settle pointer-events-none absolute inset-0 h-full w-full object-cover"
              style={GHOST_END}
            />
          )}

          <img
            src={image.src}
            alt={imageName || "Product View"}
            decoding="async"
            onError={() => setFailed(true)}
            className={`absolute inset-0 block h-full w-full object-contain ${
              revealDone ? "" : "iv-resolve"
            }`}
            draggable={false}
            style={{
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
              transformOrigin: "center",
              pointerEvents: "none",
            }}
          />
        </div>
      )}

      {!loading && image && !failed && (
        <div className="absolute right-4 top-4 z-20 flex items-center gap-1 rounded-full bg-black/70 p-1 text-white shadow-lg">
          <button
            type="button"
            onClick={() => zoomAt({ x: 0, y: 0 }, 1 / 1.5)}
            aria-label="Zoom out"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-40"
            disabled={zoom <= 1}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffset({ x: 0, y: 0 });
            }}
            aria-label={`Reset zoom, currently ${Math.round(zoom * 100)} percent`}
            className="flex h-9 min-w-12 items-center justify-center rounded-full px-1 text-xs tabular-nums hover:bg-white/20"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => zoomAt({ x: 0, y: 0 }, 1.5)}
            aria-label="Zoom in"
            className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-40"
            disabled={zoom >= 5}
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      )}

      {canClose && (
        <button
          type="button"
          onClick={closeViewer}
          aria-label="Close image and return to catalogue detail"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-white shadow-lg transition-colors hover:bg-black/90"
        >
          <X className="h-5 w-5" />
        </button>
      )}

      {!loading && (failed || !image) && (
        <div className="w-full max-w-sm text-center">
          <ImageOff className="mx-auto mb-3.5 w-6 h-6 text-neutral-400 dark:text-neutral-500" />

          <h1 className="font-display text-lg font-semibold text-neutral-900 dark:text-white">
            {isBlankViewer ? "No image selected" : "Image unavailable"}
          </h1>

          <p className="mt-2 text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
            {isBlankViewer
              ? "Open any photo link from our PDF catalogue to view it here, or explore our collections."
              : `We couldn't load${imageName ? ` "${imageName}"` : " this image"}. The link may be broken or offline.`}
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {!isBlankViewer && (
              <button
                type="button"
                onClick={() => setAttempt((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-900 dark:text-neutral-100 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            )}

            <Link
              to="/catalogue"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-200 transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
              <span>Open Catalogue</span>
            </Link>

            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white border border-neutral-300 dark:border-neutral-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}