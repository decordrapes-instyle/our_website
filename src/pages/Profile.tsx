import React, {
  Suspense,
  lazy,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { ElementType } from "react";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  CircleUserRound,
  History,
  Home,
  Loader2,
  Lock,
  Moon,
  Send,
  Sun,
  Tag,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import { database, onValue, push, ref, set } from "../config/firebase";
import { useAuth } from "../context/AuthContext";
import { ThemeContext } from "../context/ThemeContext";
import NotificationsPanel, {
  type NotificationItem,
  type NotificationTone,
} from "../components/profile/NotificationsPanel";
import HomeTab from "../components/profile/HomeTab";
import ProfileTab from "../components/profile/ProfileAccountTab";
import {
  OrderRequestSheetDetail,
  OrderRequestsPage,
} from "../components/profile/OrderRequestsViews";
import {
  AccessRestricted,
  AccessSkeleton,
  BrandLogo,
  type Category,
  getQuotationNumber,
  ORDER_STATUS_META,
} from "../components/profile/portalShared";
import "../components/profile/portal.css";
import type {
  OrderRequest,
  OrderRequestItem,
  PortalTab,
  ProfileForm,
  ProfileSection,
  ProfileUser,
  Proposal,
  ProposalBranding,
  Quotation,
} from "../types/proposal";
import {
  claimAlertSlot,
  initBrowserNotifications,
  showBrowserNotification,
} from "../utils/browserNotifications";
import {
  buildPriceSnapshot,
  diffPriceSnapshots,
  loadStoredPricelistEvents,
  loadStoredPriceSnapshot,
  type PricelistChangeEvent,
  savePricelistEvents,
  savePriceSnapshot,
} from "../utils/pricelistChanges";
import {
  createDefaultBranding,
  getBrandingCompleteness,
  getQuotationStatusGroup,
  PROPOSAL_STATUS_META,
  QUOTATION_STATUS_META,
} from "../utils/proposalMath";
import {
  deleteProposalRecord,
  saveProposalBranding,
  saveProposalRecord,
  subscribeProposalBranding,
  subscribeProposals,
} from "../utils/proposalStorage";
import { loadUserMatchedWarranties } from "../utils/warrantyLookup";
import type { WarrantyRecord } from "../types/warranty";

// Lazy-loaded heavy tabs & sheets so initial /profile bundle stays fast and small
const PriceListTab = lazy(() => import("../components/profile/PriceListTab"));
const QuotationsTab = lazy(() => import("../components/profile/QuotationsTab"));
const ProposalsTab = lazy(() => import("../components/profile/ProposalsTab"));
const WarrantyTab = lazy(() => import("../components/profile/WarrantyTab"));
const OrderRequestSheet = lazy(
  () => import("../components/profile/OrderRequestSheet")
);
const QuickForwardDialog = lazy(
  () => import("../components/profile/QuickForwardDialog")
);

type Tab = PortalTab;

const READ_NOTIFICATIONS_KEY = "portal-read-notifications";
const DISMISSED_NOTIFICATIONS_KEY = "portal-dismissed-notifications";

type RemoteNotice = {
  id: string;
  title: string;
  detail: string;
  time: number;
  tone: NotificationTone;
  href?: string;
};

const TabFallback = () => (
  <div className="flex items-center justify-center rounded-2xl border border-slate-200/80 bg-white py-20 text-xs text-slate-500 dark:border-neutral-800 dark:bg-neutral-900">
    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
    Loading…
  </div>
);

type AppTabProps = {
  icon: ElementType;
  label: string;
  active: boolean;
  locked?: boolean;
  mobileOnly?: boolean;
  desktopOnly?: boolean;
  badge?: number;
  dot?: boolean;
  onClick: () => void;
};

const AppTab = ({
  icon: Icon,
  label,
  active,
  locked,
  mobileOnly,
  desktopOnly,
  badge,
  dot,
  onClick,
}: AppTabProps) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? "page" : undefined}
    className={`nav-tab relative z-10 flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-[12px] transition-colors duration-150
      md:h-11 md:w-full md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:py-0 md:text-[13px]
      ${mobileOnly ? "md:hidden" : ""}
      ${desktopOnly ? "hidden md:flex" : ""}
      ${
        active
          ? "bg-slate-900 font-semibold text-white dark:bg-white dark:text-neutral-900 md:bg-transparent md:text-white dark:md:bg-transparent dark:md:text-neutral-900"
          : "font-medium text-slate-600 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white md:hover:bg-slate-100/80 dark:md:hover:bg-neutral-800/80"
      }`}
  >
    <Icon className="nav-icon h-4 w-4 shrink-0 md:h-[18px] md:w-[18px]" />
    <span className="truncate">{label}</span>
    {dot && !active && (
      <span className="hidden h-2 w-2 rounded-full bg-amber-500 md:ml-auto md:inline-block" />
    )}
    {typeof badge === "number" && badge > 0 && (
      <span
        className={`hidden md:ml-auto md:inline-flex md:h-5 md:min-w-5 md:items-center md:justify-center md:rounded-full md:px-1.5 md:text-[10px] md:font-semibold md:tabular-nums ${
          active
            ? "md:bg-white/20 md:text-white dark:md:bg-neutral-900/15 dark:md:text-neutral-900"
            : "md:bg-slate-100 md:text-slate-600 dark:md:bg-neutral-800 dark:text-neutral-300"
        }`}
      >
        {badge > 99 ? "99+" : badge}
      </span>
    )}
    {locked && (
      <Lock className="absolute right-2 top-1 h-3 w-3 opacity-60 md:static md:ml-auto" />
    )}
  </button>
);

const normalizeIdList = (raw: unknown): string[] => {
  if (Array.isArray(raw)) {
    return raw.filter(
      (item): item is string => typeof item === "string" && item.length > 0
    );
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, val]) => Boolean(val))
      .map(([key]) => key);
  }
  return [];
};

const readStoredIdList = (storageKey: string): string[] => {
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    return normalizeIdList(parsed);
  } catch {
    return [];
  }
};

const parseRemoteNotices = (
  raw: unknown,
  prefix: string,
  defaultTone: NotificationTone
): RemoteNotice[] => {
  if (!raw || typeof raw !== "object") return [];
  const entries = Array.isArray(raw)
    ? raw.map((val, idx) => [String(idx), val] as const)
    : Object.entries(raw as Record<string, unknown>);
  return entries
    .map(([key, value]): RemoteNotice | null => {
      if (!value || typeof value !== "object") return null;
      const obj = value as Record<string, unknown>;
      const title = typeof obj.title === "string" ? obj.title.trim() : "";
      const detail =
        typeof obj.detail === "string"
          ? obj.detail.trim()
          : typeof obj.body === "string"
          ? obj.body.trim()
          : typeof obj.message === "string"
          ? obj.message.trim()
          : "";
      if (!title && !detail) return null;
      const rawTime = obj.createdAt ?? obj.timestamp ?? obj.time;
      const time = typeof rawTime === "number" ? rawTime : Number(rawTime) || 0;
      const rawHref = obj.url ?? obj.link ?? obj.href;
      const href =
        typeof rawHref === "string" && /^https?:\/\//i.test(rawHref.trim())
          ? rawHref.trim()
          : undefined;
      const rawTone = obj.tone;
      const tone: NotificationTone =
        rawTone === "order" ||
        rawTone === "quote" ||
        rawTone === "proposal" ||
        rawTone === "system" ||
        rawTone === "announcement"
          ? rawTone
          : defaultTone;
      return {
        id: `${prefix}-${key}`,
        title:
          title || (defaultTone === "announcement" ? "Announcement" : "Update"),
        detail: detail || "",
        time,
        tone,
        href,
      };
    })
    .filter((item): item is RemoteNotice => Boolean(item));
};

const buildPortalPath = (
  nextTab: Tab,
  category: string | null = null,
  quotation: string | null = null,
  proposalId: string | null = null,
  nextProfileSection: ProfileSection = "list",
  warrantyId: string | null = null
): string => {
  if (nextTab === "home") return "/profile";
  if (nextTab === "pricelist") {
    return category
      ? `/profile/pricelist/category/${encodeURIComponent(category)}`
      : "/profile/pricelist";
  }
  if (nextTab === "quotations") {
    return quotation
      ? `/profile/quotations/${encodeURIComponent(quotation)}`
      : "/profile/quotations";
  }
  if (nextTab === "proposals") {
    return proposalId
      ? `/profile/proposals/${encodeURIComponent(proposalId)}`
      : "/profile/proposals";
  }
  if (nextTab === "warranty") {
    return warrantyId
      ? `/profile/warranty/${encodeURIComponent(warrantyId)}`
      : "/profile/warranty";
  }
  if (nextProfileSection === "settings") return "/profile/setting";
  if (nextProfileSection === "personal") return "/profile/account/personal";
  if (nextProfileSection === "company") return "/profile/account/company";
  return "/profile/account";
};

const safeDecodeSegment = (raw: string): string => {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
};

const Profile: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, updateProfile, logout } = useAuth();
  const user = currentUser as ProfileUser | null;
  const { resolvedTheme, setTheme } = useContext(ThemeContext);

  const [tab, setTab] = useState<Tab>("home");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [readNotifications, setReadNotifications] = useState<string[]>(() =>
    readStoredIdList(READ_NOTIFICATIONS_KEY)
  );
  const [dismissedNotifications, setDismissedNotifications] = useState<string[]>(
    () => readStoredIdList(DISMISSED_NOTIFICATIONS_KEY)
  );
  const [remoteNotifications, setRemoteNotifications] = useState<RemoteNotice[]>(
    []
  );
  const [announcements, setAnnouncements] = useState<RemoteNotice[]>([]);
  const [pricelistChanges, setPricelistChanges] = useState<
    PricelistChangeEvent[]
  >(() => loadStoredPricelistEvents());

  const orderStatusMapRef = useRef<Map<string, string>>(new Map());
  const orderInitRef = useRef(false);
  const quoteStatusMapRef = useRef<Map<string, string>>(new Map());
  const quoteInitRef = useRef(false);
  const noticeIdsRef = useRef<Set<string>>(new Set());
  const noticeInitRef = useRef(false);
  const applyRouteRef = useRef<
    | ((
        nextTab: Tab,
        category?: string | null,
        quotation?: string | null,
        replace?: boolean,
        proposalId?: string | null,
        nextProfileSection?: ProfileSection,
        warrantyId?: string | null
      ) => void)
    | null
  >(null);

  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [warranties, setWarranties] = useState<WarrantyRecord[]>([]);
  const [warrantiesLoading, setWarrantiesLoading] = useState(false);
  const [activeWarrantyId, setActiveWarrantyId] = useState<string | null>(null);
  const [selectedQuotationNumber, setSelectedQuotationNumber] = useState<
    string | null
  >(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [quickForwardQuotation, setQuickForwardQuotation] =
    useState<Quotation | null>(null);
  const [branding, setBranding] = useState<ProposalBranding>(() =>
    createDefaultBranding(user)
  );
  const [orderRequests, setOrderRequests] = useState<OrderRequest[]>([]);
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [orderRequestsOpen, setOrderRequestsOpen] = useState(false);
  const [selectedOrderRequestId, setSelectedOrderRequestId] = useState<
    string | null
  >(null);
  const [quickViewRequestId, setQuickViewRequestId] = useState<string | null>(
    null
  );
  const [priceList, setPriceList] = useState<Record<string, Category>>({});
  const [pricelistTerms, setPricelistTerms] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [profileSection, setProfileSection] = useState<ProfileSection>("list");
  const [editIntent, setEditIntent] = useState(false);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProfileForm>({
    displayName: "",
    phone: "",
    address: "",
    company: "",
    gst: "",
    bio: "",
  });

  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName || "",
      phone: user.phone || "",
      address: user.address || "",
      company: user.company || "",
      gst: user.gst || "",
      bio: user.bio || "",
    });
  }, [user]);

  // Register notification SW quietly if permission was previously granted
  useEffect(() => {
    void initBrowserNotifications();
  }, []);

  // Listen for Service Worker notification click routing messages
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const handler = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | undefined;
      if (data?.type !== "PORTAL_NOTIFICATION_CLICK" || !data.url) return;
      if (data.url.startsWith("/profile")) {
        navigate(data.url);
        return;
      }
      const hashIdx = data.url.indexOf("#");
      if (hashIdx >= 0) {
        const legacy = data.url.slice(hashIdx + 1);
        const mapped = legacy.startsWith("settings") || legacy === "profile/settings"
          ? "/profile/setting"
          : `/profile/${legacy}`;
        navigate(mapped);
      }
    };
    navigator.serviceWorker.addEventListener("message", handler);
    return () =>
      navigator.serviceWorker.removeEventListener("message", handler);
  }, [navigate]);

  const [role, setRole] = useState<string | null | undefined>(undefined);
  const uid = user?.uid || user?.id;
  useEffect(() => {
    if (!user) return;
    if (!uid) {
      setRole(user.role ?? null);
      return;
    }
    return onValue(
      ref(database, `users/${uid}/role`),
      (snap) => setRole(snap.val() ?? null),
      () => setRole(user.role ?? null)
    );
  }, [uid]);

  const roleLoading = role === undefined;
  const canView = role === "viewer" || role === "admin";

  // Reset live alert tracking refs on user/role switch
  useEffect(() => {
    orderStatusMapRef.current = new Map();
    orderInitRef.current = false;
    quoteStatusMapRef.current = new Map();
    quoteInitRef.current = false;
    noticeIdsRef.current = new Set();
    noticeInitRef.current = false;
  }, [uid, canView]);

  const applyRoute = useCallback(
    (
      nextTab: Tab,
      category: string | null = null,
      quotation: string | null = null,
      replace = false,
      proposalId: string | null = null,
      nextProfileSection: ProfileSection = "list",
      warrantyId: string | null = null
    ) => {
      setTab(nextTab);
      setSelectedCategory(category);
      setSelectedQuotationNumber(quotation);
      setActiveProposalId(proposalId);
      setActiveWarrantyId(warrantyId);
      setSearch("");
      setProfileSection(nextProfileSection);
      setOrderRequestsOpen(false);
      setSelectedOrderRequestId(null);
      setQuickViewRequestId(null);
      setNotificationOpen(false);
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
      const targetPath = buildPortalPath(
        nextTab,
        category,
        quotation,
        proposalId,
        nextProfileSection,
        warrantyId
      );
      if (location.pathname !== targetPath || location.hash) {
        navigate(targetPath, { replace });
      }
    },
    [location.pathname, location.hash, navigate]
  );

  applyRouteRef.current = applyRoute;

  const openTab = useCallback(
    (nextTab: Tab) => applyRoute(nextTab),
    [applyRoute]
  );

  const handleProfileSectionChange = useCallback(
    (nextSection: ProfileSection) => {
      applyRoute("profile", null, null, false, null, nextSection);
    },
    [applyRoute]
  );

  const openQuotationRef = useRef<((quotationNumber: string) => void) | null>(
    null
  );
  const openQuotation = useCallback(
    (quotationNumber: string) => {
      applyRoute("quotations", null, quotationNumber);
    },
    [applyRoute]
  );
  openQuotationRef.current = openQuotation;

  // Load matched warranty certificates for Home cards (both partners and customers)
  useEffect(() => {
    if (!user) return;
    let active = true;
    setWarrantiesLoading(true);
    loadUserMatchedWarranties({
      uid,
      email: user.email,
      phone: user.phone,
    })
      .then((list) => {
        if (active) setWarranties(list);
      })
      .catch(() => {
        if (active) setWarranties([]);
      })
      .finally(() => {
        if (active) setWarrantiesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [uid, user?.email, user?.phone]);

  // Subscriptions: proposals & branding (viewer/admin only)
  useEffect(() => {
    if (!uid || !canView) {
      setProposals([]);
      setBranding(createDefaultBranding(user));
      return;
    }
    const unsubProposals = subscribeProposals(uid, setProposals);
    const unsubBranding = subscribeProposalBranding(uid, user, setBranding);
    return () => {
      unsubProposals();
      unsubBranding();
    };
  }, [
    uid,
    canView,
    user?.email,
    user?.company,
    user?.phone,
    user?.address,
    user?.gst,
  ]);

  // Sync read & dismissed notification IDs with Firebase RTDB
  useEffect(() => {
    if (!uid) return;
    const unsubRead = onValue(
      ref(database, `users/${uid}/readNotifications`),
      (snap) => {
        const remote = normalizeIdList(snap.val());
        if (!remote.length) return;
        setReadNotifications((prev) =>
          Array.from(new Set([...prev, ...remote])).slice(-300)
        );
      },
      () => {}
    );
    const unsubDismissed = onValue(
      ref(database, `users/${uid}/dismissedNotifications`),
      (snap) => {
        const remote = normalizeIdList(snap.val());
        if (!remote.length) return;
        setDismissedNotifications((prev) =>
          Array.from(new Set([...prev, ...remote])).slice(-300)
        );
      },
      () => {}
    );
    return () => {
      unsubRead();
      unsubDismissed();
    };
  }, [uid]);

  // Optional user notices & admin broadcasts (push real browser notifications on newly arriving notices)
  useEffect(() => {
    if (!uid) {
      setRemoteNotifications([]);
      return;
    }
    return onValue(
      ref(database, `notifications/${uid}`),
      (snap) => {
        const parsed = parseRemoteNotices(snap.val(), "notice", "system");
        if (noticeInitRef.current) {
          for (const n of parsed) {
            if (!noticeIdsRef.current.has(n.id)) {
              if (!claimAlertSlot(`event:${n.id}`, 15000)) continue;
              toast(n.title);
              void showBrowserNotification({
                title: n.title,
                body: n.detail || "New portal update",
                tag: n.id,
                routePath: "/profile/account",
              });
            }
          }
        }
        noticeIdsRef.current = new Set(parsed.map((n) => n.id));
        noticeInitRef.current = true;
        setRemoteNotifications(parsed);
      },
      () => setRemoteNotifications([])
    );
  }, [uid]);

  useEffect(() => {
    if (!user) {
      setAnnouncements([]);
      return;
    }
    return onValue(
      ref(database, "settings/announcements"),
      (snap) =>
        setAnnouncements(
          parseRemoteNotices(snap.val(), "announce", "announcement")
        ),
      () => setAnnouncements([])
    );
  }, [user?.uid]);

  // Quotations listener + real-time toast + real OS/browser notifications
  useEffect(() => {
    if (!user?.email) return;
    if (!canView) {
      setQuotations([]);
      return;
    }
    return onValue(ref(database, "quotations/quotationList"), (snapshot) => {
      const own = Object.values(snapshot.val() || {}).filter(
        (item) => (item as Quotation).customer?.email === user.email
      ) as Quotation[];
      const sorted = own.sort((a, b) => b.createdAt - a.createdAt);

      if (quoteInitRef.current) {
        for (const q of sorted) {
          const prevStatus = quoteStatusMapRef.current.get(q.quotationNumber);
          const nextStatus = q.status || "";
          const grp = getQuotationStatusGroup(nextStatus);
          const label = QUOTATION_STATUS_META[grp].label;
          const totalText = `₹${Math.round(Number(q.grandTotal || 0)).toLocaleString("en-IN")}`;

          if (prevStatus !== undefined && prevStatus !== nextStatus) {
            const eventTag = `quote-${q.quotationNumber}-${nextStatus}`;
            if (!claimAlertSlot(`event:${eventTag}`, 15000)) continue;
            const prevLabel =
              QUOTATION_STATUS_META[getQuotationStatusGroup(prevStatus)].label;
            toast(`Quotation ${q.quotationNumber} · ${label}`);
            void showBrowserNotification({
              title: `Quotation ${q.quotationNumber} · ${label}`,
              body: `Status changed from ${prevLabel} to ${label} (${totalText})`,
              tag: eventTag,
              routePath: `/profile/quotations/${encodeURIComponent(q.quotationNumber)}`,
              onClick: () => openQuotationRef.current?.(q.quotationNumber),
            });
          } else if (prevStatus === undefined) {
            const eventTag = `quote-new-${q.quotationNumber}`;
            if (!claimAlertSlot(`event:${eventTag}`, 15000)) continue;
            toast(`New quotation ${q.quotationNumber}`);
            void showBrowserNotification({
              title: `New quotation ${q.quotationNumber}`,
              body: `${label} · ${totalText}`,
              tag: eventTag,
              routePath: `/profile/quotations/${encodeURIComponent(q.quotationNumber)}`,
              onClick: () => openQuotationRef.current?.(q.quotationNumber),
            });
          }
        }
      }

      const nextMap = new Map<string, string>();
      sorted.forEach((q) => nextMap.set(q.quotationNumber, q.status || ""));
      quoteStatusMapRef.current = nextMap;
      quoteInitRef.current = true;
      setQuotations(sorted);
    });
  }, [user?.email, canView]);

  // Order requests listener (gated on canView) + real OS/browser notifications
  useEffect(() => {
    if (!user?.email) return;
    if (!canView) {
      setOrderRequests([]);
      return;
    }
    return onValue(ref(database, "orderRequest"), (snapshot) => {
      const value = snapshot.val() || {};
      const own = Object.entries(value)
        .map(([id, entry]) => ({ id, ...(entry as OrderRequest) }))
        .filter((item) => item.customer?.email === user.email)
        .sort((a, b) => b.createdAt - a.createdAt);

      if (orderInitRef.current) {
        for (const req of own) {
          if (!req.id) continue;
          const prevStatus = orderStatusMapRef.current.get(req.id);
          if (prevStatus !== undefined && prevStatus !== req.status) {
            const eventTag = `order-${req.id}-${req.status}`;
            if (!claimAlertSlot(`event:${eventTag}`, 15000)) continue;
            const meta = ORDER_STATUS_META[req.status];
            const label = meta?.label || req.status;
            const quoteNo = getQuotationNumber(req);
            toast(`Order request updated · ${label}`);
            void showBrowserNotification({
              title: `Order request · ${label}`,
              body: quoteNo
                ? `Quotation ${quoteNo} is now linked to your request.`
                : meta?.note || "Your order request status changed.",
              tag: eventTag,
              routePath: quoteNo
                ? `/profile/quotations/${encodeURIComponent(quoteNo)}`
                : `/profile/request/${encodeURIComponent(req.id)}`,
            });
          }
        }
      }

      const nextMap = new Map<string, string>();
      own.forEach((req) => {
        if (req.id) nextMap.set(req.id, req.status);
      });
      orderStatusMapRef.current = nextMap;
      orderInitRef.current = true;
      setOrderRequests(own);
    });
  }, [user?.email, canView]);

  // Pricelist listener (viewer/admin only) + price change notifications
  useEffect(() => {
    if (!canView) {
      setPriceList({});
      setPricelistTerms([]);
      return;
    }
    const unsubList = onValue(ref(database, "pricelist"), (snapshot) => {
      const nextList = (snapshot.val() || {}) as Record<string, Category>;
      setPriceList(nextList);

      const nextSnapshot = buildPriceSnapshot(nextList);
      if (Object.keys(nextSnapshot).length === 0) return;

      const prevSnapshot = loadStoredPriceSnapshot();
      if (!prevSnapshot) {
        // First visit on this device: establish baseline silently without spamming alerts
        savePriceSnapshot(nextSnapshot);
        return;
      }

      const detected = diffPriceSnapshots(prevSnapshot, nextSnapshot);
      savePriceSnapshot(nextSnapshot);
      if (detected.length === 0) return;

      setPricelistChanges((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const fresh = detected.filter((item) => !seen.has(item.id));
        if (!fresh.length) return prev;
        const merged = [...fresh, ...prev].slice(0, 15);
        savePricelistEvents(merged);
        return merged;
      });

      for (const change of detected) {
        if (!claimAlertSlot(`event:${change.id}`, 15000)) continue;
        toast(change.title);
        const routePath = change.category
          ? `/profile/pricelist/category/${encodeURIComponent(change.category)}`
          : "/profile/pricelist";
        void showBrowserNotification({
          title: change.title,
          body: change.detail,
          tag: change.id,
          routePath,
          onClick: () =>
            applyRouteRef.current?.("pricelist", change.category || null),
        });
      }
    });
    const unsubTerms = onValue(
      ref(database, "quotations/meta/termsAndConditions"),
      (snapshot) => {
        const val = snapshot.val();
        setPricelistTerms(
          Array.isArray(val)
            ? val.filter((t): t is string => typeof t === "string" && !!t.trim())
            : []
        );
      },
      () => setPricelistTerms([])
    );
    return () => {
      unsubList();
      unsubTerms();
    };
  }, [canView]);

  // Persist read & dismissed notification IDs locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        READ_NOTIFICATIONS_KEY,
        JSON.stringify(readNotifications.slice(-300))
      );
    } catch {
      /* ignore */
    }
  }, [readNotifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISMISSED_NOTIFICATIONS_KEY,
        JSON.stringify(dismissedNotifications.slice(-300))
      );
    } catch {
      /* ignore */
    }
  }, [dismissedNotifications]);

  const persistReadIds = (next: string[]) => {
    const trimmed = Array.from(new Set(next)).slice(-300);
    setReadNotifications(trimmed);
    if (uid) {
      set(ref(database, `users/${uid}/readNotifications`), trimmed).catch(
        () => {}
      );
    }
  };

  const persistDismissedIds = (next: string[]) => {
    const trimmed = Array.from(new Set(next)).slice(-300);
    setDismissedNotifications(trimmed);
    if (uid) {
      set(ref(database, `users/${uid}/dismissedNotifications`), trimmed).catch(
        () => {}
      );
    }
  };

  // Nested path routing under /profile/* (with automatic upgrade from legacy #hash URLs)
  useEffect(() => {
    const rawHash = (location.hash || "").replace(/^#/, "").trim();
    const knownTabs: Tab[] = [
      "home",
      "pricelist",
      "quotations",
      "proposals",
      "warranty",
      "profile",
    ];

    const subPath = location.pathname
      .replace(/^\/profile\/?/i, "")
      .replace(/\/+$/, "");

    let rawTab = "";
    let rawPart = "";
    let rest: string[] = [];
    let isLegacyHash = false;

    if (rawHash) {
      const [hTab, hPart = "", ...hRest] = rawHash.split("/");
      if (
        knownTabs.includes(hTab as Tab) ||
        hTab === "history" ||
        hTab === "settings" ||
        hTab === "setting"
      ) {
        isLegacyHash = true;
        rawTab = hTab;
        rawPart = hPart;
        rest = hRest;
      }
    }

    if (!isLegacyHash) {
      const [pTab = "", pPart = "", ...pRest] = subPath
        ? subPath.split("/")
        : [];
      rawTab = pTab;
      rawPart = pPart;
      rest = pRest;
    }

    const normalizedRaw =
      rawTab === "history"
        ? "quotations"
        : rawTab === "setting" || rawTab === "settings" || rawTab === "branding"
        ? "settings"
        : rawTab === "account"
        ? "profile"
        : rawTab;

    const isRequests =
      normalizedRaw === "requests" ||
      (normalizedRaw === "home" && rawPart === "requests");
    const isQuickRequest =
      normalizedRaw === "request" ||
      (normalizedRaw === "home" && rawPart === "request");

    const parsedTab: Tab =
      isRequests || isQuickRequest
        ? "home"
        : normalizedRaw === "settings"
        ? "profile"
        : knownTabs.includes(normalizedRaw as Tab)
        ? (normalizedRaw as Tab)
        : "home";

    const isNarrow =
      typeof window !== "undefined" && window.innerWidth < 768;
    const nextTab: Tab =
      parsedTab === "proposals" && isNarrow ? "quotations" : parsedTab;

    const category =
      nextTab === "pricelist" && rawPart === "category"
        ? safeDecodeSegment(rest.join("/"))
        : nextTab === "pricelist" && rawPart
        ? safeDecodeSegment([rawPart, ...rest].join("/"))
        : null;
    const quotation =
      nextTab === "quotations" && rawPart
        ? safeDecodeSegment([rawPart, ...rest].join("/"))
        : null;
    const proposalId =
      nextTab === "proposals" && rawPart
        ? safeDecodeSegment([rawPart, ...rest].join("/"))
        : null;
    const warrantyId =
      nextTab === "warranty" && rawPart
        ? safeDecodeSegment([rawPart, ...rest].join("/"))
        : null;

    const nextProfileSection: ProfileSection =
      normalizedRaw === "settings" ||
      (nextTab === "profile" &&
        (rawPart === "setting" ||
          rawPart === "settings" ||
          rawPart === "branding"))
        ? "settings"
        : nextTab === "profile" && rawPart === "personal"
        ? "personal"
        : nextTab === "profile" && rawPart === "company"
        ? "company"
        : "list";

    const requestId = isRequests
      ? normalizedRaw === "requests"
        ? safeDecodeSegment([rawPart, ...rest].filter(Boolean).join("/")) || null
        : safeDecodeSegment(rest.join("/")) || null
      : null;
    const quickRequestId = isQuickRequest
      ? normalizedRaw === "request"
        ? safeDecodeSegment([rawPart, ...rest].filter(Boolean).join("/")) || null
        : safeDecodeSegment(rest.join("/")) || null
      : null;

    setOrderSheetOpen(false);
    setOrderRequestsOpen(isRequests);
    setSelectedOrderRequestId(requestId);
    setQuickViewRequestId(quickRequestId);
    setTab(nextTab);
    setSelectedCategory(category);
    setSelectedQuotationNumber(quotation);
    setActiveProposalId(proposalId);
    setActiveWarrantyId(warrantyId);
    setSearch("");
    setProfileSection(nextProfileSection);

    if (isLegacyHash) {
      const upgraded = isRequests
        ? requestId
          ? `/profile/requests/${encodeURIComponent(requestId)}`
          : "/profile/requests"
        : isQuickRequest && quickRequestId
        ? `/profile/request/${encodeURIComponent(quickRequestId)}`
        : buildPortalPath(
            nextTab,
            category,
            quotation,
            proposalId,
            nextProfileSection,
            warrantyId
          );
      navigate(upgraded, { replace: true });
    } else if (rawTab === "settings" || rawTab === "branding" || (rawTab === "profile" && rawPart === "settings")) {
      navigate("/profile/setting", { replace: true });
    }
  }, [location.pathname, location.hash, navigate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (orderSheetOpen) setOrderSheetOpen(false);
      else if (quickViewRequestId) window.history.back();
      else if (selectedOrderRequestId) setSelectedOrderRequestId(null);
      else if (orderRequestsOpen) setOrderRequestsOpen(false);
      else if (selectedQuotationNumber) applyRoute("quotations");
      else if (selectedCategory) applyRoute("pricelist");
      else if (notificationOpen) setNotificationOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    orderSheetOpen,
    quickViewRequestId,
    selectedOrderRequestId,
    orderRequestsOpen,
    selectedQuotationNumber,
    selectedCategory,
    notificationOpen,
    applyRoute,
  ]);

  const openOrderRequestsPage = useCallback((requestId?: string) => {
    setOrderRequestsOpen(true);
    setSelectedOrderRequestId(requestId || null);
    setQuickViewRequestId(null);
    setNotificationOpen(false);
    setOrderSheetOpen(false);
    navigate(
      requestId
        ? `/profile/requests/${encodeURIComponent(requestId)}`
        : "/profile/requests"
    );
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [navigate]);

  const openOrderRequestQuickView = useCallback((requestId: string) => {
    setTab("home");
    setOrderRequestsOpen(false);
    setSelectedOrderRequestId(null);
    setQuickViewRequestId(requestId);
    setNotificationOpen(false);
    setOrderSheetOpen(false);
    navigate(`/profile/request/${encodeURIComponent(requestId)}`);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [navigate]);

  const brandingStatus = getBrandingCompleteness(branding);

  const allNotifications: NotificationItem[] = useMemo(() => {
    const list: NotificationItem[] = [];

    if (canView) {
      pricelistChanges.slice(0, 10).forEach((change) => {
        list.push({
          id: change.id,
          title: change.title,
          detail: change.detail,
          time: change.time,
          tone: "pricelist",
          onClick: () => applyRoute("pricelist", change.category || null),
        });
      });

      orderRequests.slice(0, 12).forEach((request) => {
        const meta = ORDER_STATUS_META[request.status];
        const quotationNumber = getQuotationNumber(request);
        list.push({
          id: `order-${request.id}-${request.status}-${quotationNumber || "none"}`,
          title: `Order request · ${meta?.label || request.status}`,
          detail: quotationNumber
            ? `Quotation ${quotationNumber} is linked to this request`
            : meta?.note || "Your order request",
          time: request.createdAt,
          tone: "order",
          onClick: () =>
            quotationNumber
              ? openQuotation(quotationNumber)
              : request.id
              ? openOrderRequestQuickView(request.id)
              : openOrderRequestsPage(),
        });
      });

      quotations.slice(0, 12).forEach((quotation) => {
        const grp = getQuotationStatusGroup(quotation.status);
        list.push({
          id: `quote-${quotation.quotationNumber}-${quotation.status}`,
          title: `Quotation ${quotation.quotationNumber}`,
          detail: `${QUOTATION_STATUS_META[grp].label} · ₹${Number(
            quotation.grandTotal || 0
          ).toLocaleString("en-IN")}`,
          time: quotation.createdAt,
          tone: "quote",
          onClick: () => openQuotation(quotation.quotationNumber),
        });
      });

      proposals
        .filter((p) => p.status !== "draft")
        .slice(0, 10)
        .forEach((p) => {
          const statusLabel = PROPOSAL_STATUS_META[p.status]?.label || p.status;
          const clientLabel = p.client?.name || p.client?.company || "Client";
          list.push({
            id: `proposal-${p.id}-${p.status}`,
            title: `Proposal ${p.proposalNumber} · ${statusLabel}`,
            detail: `${clientLabel} · ₹${Math.round(
              Number(p.grandTotal || 0)
            ).toLocaleString("en-IN")}`,
            time: p.updatedAt || p.createdAt,
            tone: "proposal",
            onClick: () => applyRoute("proposals", null, null, false, p.id),
          });
        });

      if (!brandingStatus.isComplete) {
        list.push({
          id: `system-branding-${brandingStatus.missing.join("-")}`,
          title: "Complete your proposal branding",
          detail: `Add ${brandingStatus.missing.join(", ")} to forward quotes with your studio details.`,
          time: Date.now() - 1000,
          tone: "system",
          onClick: () =>
            applyRoute("profile", null, null, false, null, "settings"),
        });
      }
    }

    const toAction = (notice: RemoteNotice): NotificationItem => ({
      ...notice,
      onClick: () => {
        if (notice.href) {
          window.open(notice.href, "_blank", "noopener,noreferrer");
        }
      },
    });

    remoteNotifications.forEach((n) => list.push(toAction(n)));
    announcements.forEach((n) => list.push(toAction(n)));

    return list
      .filter((item) => !dismissedNotifications.includes(item.id))
      .sort((a, b) => b.time - a.time);
  }, [
    canView,
    pricelistChanges,
    orderRequests,
    quotations,
    proposals,
    brandingStatus.isComplete,
    brandingStatus.missing,
    remoteNotifications,
    announcements,
    dismissedNotifications,
    openQuotation,
    openOrderRequestQuickView,
    openOrderRequestsPage,
    applyRoute,
  ]);

  const unreadNotifications = useMemo(
    () => allNotifications.filter((item) => !readNotifications.includes(item.id)),
    [allNotifications, readNotifications]
  );
  const readNotificationItems = useMemo(
    () => allNotifications.filter((item) => readNotifications.includes(item.id)),
    [allNotifications, readNotifications]
  );

  const markNotificationRead = (id: string) => {
    if (readNotifications.includes(id)) return;
    persistReadIds([...readNotifications, id]);
  };
  const markAllNotificationsRead = () => {
    persistReadIds([
      ...readNotifications,
      ...allNotifications.map((item) => item.id),
    ]);
  };
  const clearReadNotifications = () => {
    const readIds = readNotificationItems.map((item) => item.id);
    if (!readIds.length) return;
    persistDismissedIds([...dismissedNotifications, ...readIds]);
    toast.success("Read notifications cleared");
  };

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Please log in to view your profile.
      </div>
    );
  }

  const quickViewRequest = quickViewRequestId
    ? orderRequests.find((request) => request.id === quickViewRequestId) || null
    : null;

  const restricted = !roleLoading && !canView;
  const hasCompany = !!user.company?.trim();
  const activeTab: Tab =
    restricted && tab !== "home" && tab !== "warranty" && tab !== "profile"
      ? "home"
      : tab;

  const openProfileEdit = (section: ProfileSection = "company") => {
    applyRoute("profile", null, null, false, null, section);
    setEditIntent(true);
  };

  const updateProfileImage = async (url: string) => {
    await updateProfile(user.displayName || "", undefined, {
      profileImage: url,
    });
    toast.success("Profile photo updated");
  };

  const updateField = (field: keyof ProfileForm, value: string) =>
    setForm((current) => ({ ...current, [field]: value }));

  const resetForm = () =>
    setForm({
      displayName: user.displayName || "",
      phone: user.phone || "",
      address: user.address || "",
      company: user.company || "",
      gst: user.gst || "",
      bio: user.bio || "",
    });

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateProfile(form.displayName, undefined, {
        phone: form.phone,
        address: form.address,
        company: form.company,
        gst: form.gst,
        bio: form.bio,
      });
      toast.success("Profile updated successfully");
      return true;
    } catch {
      toast.error("Could not update your profile");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const submitOrderRequest = async (items: OrderRequestItem[]) => {
    const newRef = push(ref(database, "orderRequest"));
    await set(newRef, {
      items,
      customer: {
        name: user.displayName || "",
        email: user.email || "",
        phone: user.phone || "",
        address: user.address || "",
        company: user.company || "",
      },
      status: "not-reviewed",
      quotationNumber: "",
      createdAt: Date.now(),
    });
  };

  const handleSaveProposal = async (proposal: Proposal) => {
    const result = await saveProposalRecord(uid, proposal);
    setProposals((prev) => {
      const exists = prev.some((p) => p.id === proposal.id);
      const next = exists
        ? prev.map((p) =>
            p.id === proposal.id ? { ...proposal, updatedAt: Date.now() } : p
          )
        : [{ ...proposal, updatedAt: Date.now() }, ...prev];
      return next.sort(
        (a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt)
      );
    });
    if (!result.syncedRemote) {
      toast("Saved locally on this device", { icon: "💾" });
    }
  };

  const handleDeleteProposal = async (id: string) => {
    await deleteProposalRecord(uid, id);
    setProposals((prev) => prev.filter((p) => p.id !== id));
    if (activeProposalId === id) {
      applyRoute("proposals");
    }
  };

  const handleSaveBranding = async (next: ProposalBranding) => {
    const result = await saveProposalBranding(uid, next);
    setBranding(next);
    if (!result.syncedRemote) {
      toast("Branding saved locally on this device", { icon: "💾" });
    }
  };

  const openProposalById = (proposalId: string) => {
    applyRoute("proposals", null, null, false, proposalId);
  };

  const openSettings = () => {
    applyRoute("profile", null, null, false, null, "settings");
  };

  const openWarranty = (warrantyId?: string) => {
    applyRoute("warranty", null, null, false, null, "list", warrantyId || null);
  };

  const forwardedQuotationSet = new Set(
    proposals.map((p) => p.sourceQuotationNumber).filter(Boolean) as string[]
  );

  // Warranty has NO sidebar tab — accessed directly from Home (cards + Manage link) or Profile.
  const desktopItems: {
    tab: Tab;
    icon: ElementType;
    label: string;
    badge?: number;
    dot?: boolean;
    locked?: boolean;
  }[] = restricted
    ? [{ tab: "home", icon: Home, label: "Home" }]
    : [
        { tab: "home", icon: Home, label: "Home" },
        { tab: "pricelist", icon: Tag, label: "Pricelist" },
        { tab: "quotations", icon: History, label: "Quotations" },
        {
          tab: "proposals",
          icon: Send,
          label: "Proposals",
          badge: proposals.length || undefined,
        },
      ];
  const mobileItems: { tab: Tab; icon: ElementType; label: string }[] =
    restricted
      ? [{ tab: "profile", icon: CircleUserRound, label: "Profile" }]
      : [
          { tab: "pricelist", icon: Tag, label: "Pricelist" },
          { tab: "quotations", icon: History, label: "History" },
        ];
  const desktopIdx = desktopItems.findIndex((item) => item.tab === activeTab);
  const profileActive = activeTab === "profile";
  const isHome = activeTab === "home";

  return (
    <div
      className="portal-surface app-shell min-h-screen bg-[#f7f9fb] text-[14px] text-slate-900 antialiased dark:bg-neutral-950 dark:text-white"
      style={{
        fontFamily:
          "'Bricolage Grotesque', ui-sans-serif, system-ui, -apple-system, sans-serif",
      }}
    >
      <div className="app-status-scrim" aria-hidden="true" />

      <main
        className={`app-main mx-auto max-w-[1440px] px-5 sm:px-8 md:ml-[248px] md:max-w-none md:px-10 lg:px-12 ${
          restricted ? "restricted" : ""
        }`}
      >
        {roleLoading ? (
          <AccessSkeleton />
        ) : restricted &&
          (tab === "pricelist" ||
            tab === "quotations" ||
            tab === "proposals") ? (
          <AccessRestricted
            feature={
              tab === "pricelist"
                ? "Price list"
                : tab === "proposals"
                ? "Proposals"
                : "Quotations"
            }
            hasCompany={hasCompany}
            company={user.company}
            userName={user.displayName}
            onAddCompany={() => openProfileEdit("company")}
            onGoProfile={() => openTab("profile")}
          />
        ) : orderRequestsOpen && !restricted ? (
          <OrderRequestsPage
            orderRequests={orderRequests}
            selectedRequestId={selectedOrderRequestId}
            onSelectRequest={setSelectedOrderRequestId}
            onBack={() => {
              if (window.history.length > 1) window.history.back();
              else {
                setOrderRequestsOpen(false);
                setSelectedOrderRequestId(null);
              }
            }}
            onNewOrder={() => setOrderSheetOpen(true)}
            onOpenQuotation={openQuotation}
          />
        ) : (
          <Suspense fallback={<TabFallback />}>
            {activeTab === "home" && (
              <HomeTab
                user={user}
                restricted={restricted}
                warranties={warranties}
                warrantiesLoading={warrantiesLoading}
                quotations={quotations}
                forwardedSet={forwardedQuotationSet}
                proposalsCount={proposals.length}
                brandingStatus={brandingStatus}
                orderRequests={orderRequests}
                unreadCount={unreadNotifications.length}
                theme={resolvedTheme}
                setTheme={setTheme}
                onNewOrder={() => setOrderSheetOpen(true)}
                onViewAllRequests={() => openOrderRequestsPage()}
                onOpenRequest={(id) =>
                  id ? openOrderRequestQuickView(id) : openOrderRequestsPage()
                }
                onOpenQuotation={openQuotation}
                onOpenNotifications={() => setNotificationOpen(true)}
                onOpenWarranty={openWarranty}
                onOpenProfile={() => openTab("profile")}
                onOpenSettings={openSettings}
                onOpenProposals={() => openTab("proposals")}
                onOpenPricelist={() => openTab("pricelist")}
                onOpenHistory={() => openTab("quotations")}
              />
            )}
            {tab === "home" && !restricted && quickViewRequest && (
              <OrderRequestSheetDetail
                request={quickViewRequest}
                onClose={() => navigate("/profile")}
                onOpenQuotation={openQuotation}
              />
            )}
            {tab === "pricelist" && (
              <PriceListTab
                priceList={priceList}
                terms={pricelistTerms}
                selected={selectedCategory}
                setSelected={setSelectedCategory}
                search={search}
                setSearch={setSearch}
                onGoHome={() => openTab("home")}
              />
            )}
            {tab === "quotations" && (
              <QuotationsTab
                quotations={quotations}
                proposals={proposals}
                search={search}
                setSearch={setSearch}
                selectedQuotationNumber={selectedQuotationNumber}
                onOpenQuotation={openQuotation}
                onCloseQuotation={() => applyRoute("quotations")}
                onForwardQuotation={(q) => setQuickForwardQuotation(q)}
                onOpenProposal={openProposalById}
                onGoHome={() => openTab("home")}
              />
            )}
            {tab === "proposals" && !restricted && (
              <ProposalsTab
                proposals={proposals}
                quotations={quotations}
                branding={branding}
                activeProposalId={activeProposalId}
                onSelectProposal={(id) =>
                  applyRoute("proposals", null, null, false, id)
                }
                onSaveProposal={handleSaveProposal}
                onDeleteProposal={handleDeleteProposal}
                onForwardQuotation={(q) => setQuickForwardQuotation(q)}
                onOpenSettings={openSettings}
                onGoHome={() => openTab("home")}
              />
            )}
            {activeTab === "warranty" && (
              <WarrantyTab
                user={user}
                initialWarrantyId={activeWarrantyId}
                onInitialHandled={() => setActiveWarrantyId(null)}
                onGoHome={() => openTab("home")}
              />
            )}
            {activeTab === "profile" && (
              <ProfileTab
                role={role}
                restricted={restricted}
                onRequestEdit={openProfileEdit}
                editIntent={editIntent}
                onEditIntentHandled={() => setEditIntent(false)}
                onUpdateProfileImage={updateProfileImage}
                user={user}
                branding={branding}
                onSaveBranding={handleSaveBranding}
                brandingStatus={brandingStatus}
                quotationsCount={quotations.length}
                proposalsCount={proposals.length}
                section={profileSection}
                setSection={handleProfileSectionChange}
                form={form}
                saving={saving}
                updateField={updateField}
                resetForm={resetForm}
                save={save}
                logout={logout}
                theme={resolvedTheme}
                setTheme={setTheme}
                unreadCount={unreadNotifications.length}
                onOpenNotifications={() => setNotificationOpen(true)}
                onGoHome={() => openTab("home")}
                onOpenWarranty={() => openWarranty()}
              />
            )}
          </Suspense>
        )}
      </main>

      {notificationOpen && (
        <NotificationsPanel
          unread={unreadNotifications}
          read={readNotificationItems}
          onOpenItem={(item) => {
            markNotificationRead(item.id);
            setNotificationOpen(false);
            item.onClick();
          }}
          onMarkRead={markNotificationRead}
          onMarkAllRead={markAllNotificationsRead}
          onClearRead={clearReadNotifications}
          onClose={() => setNotificationOpen(false)}
        />
      )}

      {/* Mobile: floating 2-tab pill + separate animated Home droplet */}
      <div
        className="pointer-events-none fixed inset-x-0 z-30 flex items-center justify-center gap-3 px-4 md:hidden"
        style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)" }}
      >
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto flex items-center gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.28)] backdrop-blur-xl dark:border-neutral-800 dark:bg-neutral-900/90"
        >
          {mobileItems.map((item) => (
            <AppTab
              key={`m-${item.tab}`}
              icon={item.icon}
              label={item.label}
              active={activeTab === item.tab}
              onClick={() => openTab(item.tab)}
            />
          ))}
        </nav>

        <button
          key={isHome ? "droplet-on" : "droplet-off"}
          type="button"
          aria-label="Home"
          aria-current={isHome ? "page" : undefined}
          onClick={() => openTab("home")}
          className={`pointer-events-auto relative flex h-[54px] w-[54px] shrink-0 touch-manipulation items-center justify-center rounded-full border shadow-[0_14px_34px_-12px_rgba(15,23,42,0.32)] backdrop-blur-xl transition-colors duration-200 active:scale-90 ${
            isHome
              ? "home-droplet-active border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
              : "border-slate-200/80 bg-white/90 text-slate-700 hover:bg-white dark:border-neutral-800 dark:bg-neutral-900/90 dark:text-neutral-200"
          }`}
        >
          <Home className="h-5 w-5" />
        </button>
      </div>

      {/* Desktop: docked solid edge-to-edge sidebar */}
      <nav
        aria-label="Portal sidebar"
        className="fixed bottom-0 left-0 top-0 z-30 hidden w-[248px] flex-col border-r border-slate-200/80 bg-white px-4 py-6 dark:border-neutral-800 dark:bg-neutral-900 md:flex"
      >
        <div className="flex items-center justify-between gap-2 px-2 pb-5">
          <Link
            to="/"
            className="group flex min-w-0 items-center gap-3 transition hover:opacity-85"
            title="Go to Decor Drapes Instyle website"
          >
            <BrandLogo />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                Decor Drapes
              </p>
              <p className="text-[11px] text-slate-400">
                {restricted ? "Customer portal" : "Partner portal"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setNotificationOpen(true)}
            aria-label="Notifications"
            title="Notifications"
            className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <Bell className="h-4 w-4" />
            {unreadNotifications.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold tabular-nums text-white ring-2 ring-white dark:ring-neutral-900">
                {unreadNotifications.length > 9
                  ? "9+"
                  : unreadNotifications.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 px-1.5 pb-4">
          <Link
            to="/"
            className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="truncate">Main website</span>
          </Link>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
            aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
            title={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50/70 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-neutral-800 dark:bg-neutral-800/40 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <div className="relative grid grid-cols-1 gap-1">
          <span
            aria-hidden="true"
            className="nav-indicator"
            style={{
              ["--idx" as string]: Math.max(desktopIdx, 0),
              ["--on" as string]: desktopIdx < 0 ? 0 : 1,
            }}
          />
          {desktopItems.map((item) => (
            <AppTab
              key={`d-${item.tab}`}
              icon={item.icon}
              label={item.label}
              badge={item.badge}
              dot={item.dot}
              locked={item.locked}
              desktopOnly
              active={activeTab === item.tab}
              onClick={() => openTab(item.tab)}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={() => openTab("profile")}
          aria-current={profileActive ? "page" : undefined}
          className={`mt-auto flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
            profileActive
              ? "border-slate-900 bg-slate-50 dark:border-white dark:bg-neutral-800"
              : "border-slate-200/80 hover:bg-slate-50 dark:border-neutral-800 dark:hover:bg-neutral-800"
          }`}
        >
          {user.profileImage ? (
            <img
              src={user.profileImage}
              alt=""
              className="h-9 w-9 rounded-full object-cover"
            />
          ) : (
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 dark:bg-neutral-800">
              <User className="h-4 w-4 text-slate-500" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5">
              <span className="block truncate text-xs font-bold">
                {user.displayName || "Account"}
              </span>
              {!restricted && !brandingStatus.isComplete && (
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                  title="Proposal branding incomplete"
                />
              )}
            </span>
            <span className="block truncate text-[11px] text-slate-400">
              {role === "admin"
                ? "Admin"
                : restricted
                ? "Customer"
                : "Partner"}
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      </nav>

      <Suspense fallback={null}>
        {orderSheetOpen && (
          <OrderRequestSheet
            onClose={() => setOrderSheetOpen(false)}
            onSubmit={submitOrderRequest}
          />
        )}

        {quickForwardQuotation && (
          <QuickForwardDialog
            quotation={quickForwardQuotation}
            branding={branding}
            existingCount={proposals.length}
            onClose={() => setQuickForwardQuotation(null)}
            onSaveProposal={handleSaveProposal}
            onOpenAdvanced={(proposalId) =>
              applyRoute("proposals", null, null, false, proposalId)
            }
            onOpenSettings={openSettings}
          />
        )}
      </Suspense>
    </div>
  );
};

export default Profile;
