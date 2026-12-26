import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  Package,
  Plus,
  Search,
  X,
} from "lucide-react";
import type { OrderRequest, OrderRequestStatus } from "../../types/proposal";
import TabHeader from "./TabHeader";
import {
  Chip,
  EmptyState,
  formatDate,
  formatShortDate,
  getQuotationNumber,
  ORDER_STATUS_META,
  useSwipeToClose,
} from "./portalShared";

export const OrderRequestTracker = ({
  status,
  compact = false,
}: {
  status: OrderRequestStatus;
  compact?: boolean;
}) => {
  const steps: {
    key: OrderRequestStatus;
    label: string;
    icon: React.ElementType;
  }[] = [
    { key: "not-reviewed", label: "Received", icon: Clock },
    { key: "viewed", label: "Reviewed", icon: Search },
    { key: "quote-prepared", label: "Quote", icon: FileText },
    { key: "prepared", label: "Prepared", icon: CheckCircle2 },
  ];
  const activeIndex = Math.max(
    0,
    steps.findIndex((step) => step.key === status)
  );

  return (
    <div
      className={
        compact
          ? "mt-3 px-1 py-1"
          : "mt-4 rounded-2xl bg-slate-50 px-3 py-4 dark:bg-neutral-800/70"
      }
    >
      <div className="flex items-start">
        {steps.map((step, index) => {
          const complete = index <= activeIndex;
          const Icon = step.icon;
          return (
            <React.Fragment key={step.key}>
              <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                <div
                  className={`flex ${compact ? "h-6 w-6" : "h-8 w-8"} items-center justify-center rounded-full ${
                    complete
                      ? step.key === "prepared"
                        ? "bg-emerald-500 text-white"
                        : step.key === "quote-prepared"
                        ? "bg-indigo-500 text-white"
                        : step.key === "viewed"
                        ? "bg-amber-500 text-white"
                        : "bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900"
                      : "bg-slate-200 text-slate-400 dark:bg-neutral-700 dark:text-neutral-500"
                  }`}
                >
                  <Icon className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
                </div>
                <p
                  className={`${
                    compact ? "mt-1 text-[8px]" : "mt-2 text-[10px]"
                  } font-semibold ${
                    complete ? "text-slate-800 dark:text-white" : "text-slate-400"
                  }`}
                >
                  {step.label}
                </p>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`${compact ? "mt-3" : "mt-4"} h-px min-w-4 flex-1 ${
                    index < activeIndex
                      ? activeIndex === 3
                        ? "bg-emerald-400"
                        : activeIndex === 2
                        ? "bg-indigo-400"
                        : activeIndex === 1
                        ? "bg-amber-400"
                        : "bg-slate-400"
                      : "bg-slate-200 dark:bg-neutral-700"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const OrderRequestCard = ({
  request,
  variant = "list",
  onOpen,
  onOpenQuotation,
}: {
  request: OrderRequest;
  variant?: "list" | "slide";
  onOpen: () => void;
  onOpenQuotation: (quotationNumber: string) => void;
}) => {
  const meta = ORDER_STATUS_META[request.status];
  const quotationNumber = getQuotationNumber(request);
  const items = request.items || [];
  const fabricCodes = Array.from(
    new Set(items.map((item) => item.fabricCode).filter(Boolean))
  ) as string[];

  return (
    <article
      className={`${
        variant === "slide"
          ? "w-[86vw] min-w-[270px] max-w-[330px] shrink-0 snap-start lg:w-auto lg:min-w-0 lg:max-w-none"
          : "w-full"
      } overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition dark:border-neutral-800 dark:bg-neutral-900`}
    >
      <button
        type="button"
        onClick={onOpen}
        className="w-full p-4 text-left transition active:scale-[.995]"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${meta?.className}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta?.dot}`} />
            {meta?.label || request.status}
          </span>
          <span className="shrink-0 text-[10px] font-medium text-slate-400">
            {formatShortDate(request.createdAt)}
          </span>
        </div>

        <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
          Order request
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-neutral-400">
          {meta?.note}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <Chip
            icon={Package}
            text={`${items.length} item${items.length === 1 ? "" : "s"}`}
          />
          {fabricCodes.slice(0, 2).map((code) => (
            <Chip key={code} icon={Layers} text={code} />
          ))}
          {fabricCodes.length > 2 && <Chip text={`+${fabricCodes.length - 2}`} />}
        </div>

        {!!items.length && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {items.slice(0, variant === "slide" ? 2 : 4).map((item, index) => (
              <span
                key={index}
                className="rounded-lg bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-500 dark:bg-neutral-800 dark:text-neutral-300"
              >
                {item.width ?? "—"} {item.widthUnit} × {item.height ?? "—"}{" "}
                {item.heightUnit}
              </span>
            ))}
            {items.length > (variant === "slide" ? 2 : 4) && (
              <span className="self-center text-[10px] font-semibold text-slate-400">
                +{items.length - (variant === "slide" ? 2 : 4)} more
              </span>
            )}
          </div>
        )}

        <OrderRequestTracker
          status={request.status}
          compact={variant === "slide"}
        />
      </button>

      {quotationNumber ? (
        <button
          type="button"
          onClick={() => onOpenQuotation(quotationNumber)}
          className="flex w-full items-center justify-between gap-2 border-t border-slate-100 bg-indigo-50/60 px-4 py-3 text-left transition active:bg-indigo-100 dark:border-neutral-800 dark:bg-indigo-950/30"
        >
          <span className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" />
            <span className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                Linked quotation
              </span>
              <span className="block truncate text-xs font-bold text-indigo-700 dark:text-indigo-300">
                {quotationNumber}
              </span>
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-indigo-500" />
        </button>
      ) : (
        <div className="border-t border-slate-100 px-4 py-2.5 text-[10px] font-medium text-slate-400 dark:border-neutral-800 dark:text-neutral-500">
          Quotation not generated yet
        </div>
      )}
    </article>
  );
};

export const OrderRequestSheetDetail = ({
  request,
  onClose,
  onOpenQuotation,
}: {
  request: OrderRequest;
  onClose: () => void;
  onOpenQuotation: (quotationNumber: string) => void;
}) => {
  const swipe = useSwipeToClose(onClose);
  const meta = ORDER_STATUS_META[request.status];
  const quotationNumber = getQuotationNumber(request);

  return (
    <div
      {...swipe}
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="app-sheet w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-neutral-900 sm:rounded-3xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Order request
            </p>
            <p className="mt-1 text-base font-bold">
              {formatDate(request.createdAt)}
            </p>
            <span
              className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${meta?.className}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${meta?.dot}`} />
              {meta?.label || request.status}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <OrderRequestTracker status={request.status} />

        <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Items ({request.items?.length || 0})
        </p>
        <div className="mt-2 space-y-2">
          {(request.items || []).map((item, index) => (
            <div
              key={index}
              className="rounded-xl border border-slate-200 px-3 py-2.5 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {item.label || `Item ${index + 1}`}
                    {item.qty && item.qty > 1 ? ` × ${item.qty}` : ""}
                  </p>
                  {item.fabricCode && (
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      Fabric {item.fabricCode}
                      {item.fabricProductName ? ` · ${item.fabricProductName}` : ""}
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 dark:bg-neutral-800 dark:text-neutral-200">
                  {item.width} {item.widthUnit} × {item.height} {item.heightUnit}
                </span>
              </div>
              {(item.pelmet || item.direction) && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.pelmet && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                      {item.pelmet.replace("-", " ")}
                    </span>
                  )}
                  {item.direction && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600 dark:bg-neutral-800 dark:text-neutral-300">
                      {item.direction}
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {quotationNumber ? (
          <button
            type="button"
            onClick={() => onOpenQuotation(quotationNumber)}
            className="mt-5 flex w-full items-center justify-between gap-2 rounded-2xl bg-indigo-600 px-4 py-3 text-left text-white"
          >
            <span className="min-w-0">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
                Linked quotation
              </span>
              <span className="block truncate text-sm font-bold">
                {quotationNumber}
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold">
              <FileText className="h-4 w-4" />
              Open
            </span>
          </button>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-slate-300 px-4 py-3 text-center text-xs text-slate-500 dark:border-neutral-700">
            A quotation will be linked here once it is prepared.
          </p>
        )}
      </div>
    </div>
  );
};

export const OrderRequestsPage = ({
  orderRequests,
  selectedRequestId,
  onSelectRequest,
  onBack,
  onNewOrder,
  onOpenQuotation,
}: {
  orderRequests: OrderRequest[];
  selectedRequestId: string | null;
  onSelectRequest: (id: string | null) => void;
  onBack: () => void;
  onNewOrder: () => void;
  onOpenQuotation: (quotationNumber: string) => void;
}) => {
  const [filter, setFilter] = useState<"all" | OrderRequestStatus>("all");
  const selected = selectedRequestId
    ? orderRequests.find((request) => request.id === selectedRequestId) || null
    : null;
  const visible =
    filter === "all"
      ? orderRequests
      : orderRequests.filter((request) => request.status === filter);

  return (
    <div className="space-y-6">
      <TabHeader
        eyebrow="Home"
        title="Order requests"
        onBack={onBack}
        mobileOnlyBack={false}
        extra={
          <button
            type="button"
            onClick={onNewOrder}
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3.5 py-2 text-xs font-bold text-white dark:bg-white dark:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            New request
          </button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <p className="text-sm text-slate-500 dark:text-neutral-400">
          Track every request and open its quotation directly.
        </p>
        <Chip
          icon={Package}
          text={`${orderRequests.length} request${orderRequests.length === 1 ? "" : "s"}`}
        />
      </div>

      <div className="app-bleed no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ["all", "All"],
            ...Object.entries(ORDER_STATUS_META).map(([key, value]) => [
              key,
              value.label,
            ]),
          ] as [string, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key as "all" | OrderRequestStatus)}
            className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-bold transition ${
              filter === key
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                : "border border-slate-200 bg-white text-slate-600 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="stagger grid gap-3 lg:grid-cols-2">
        {visible.length ? (
          visible.map((request) => (
            <OrderRequestCard
              key={request.id}
              request={request}
              onOpen={() => onSelectRequest(request.id || null)}
              onOpenQuotation={onOpenQuotation}
            />
          ))
        ) : (
          <EmptyState text="No requests in this status." />
        )}
      </div>

      {selected && (
        <OrderRequestSheetDetail
          request={selected}
          onClose={() => onSelectRequest(null)}
          onOpenQuotation={onOpenQuotation}
        />
      )}
    </div>
  );
};
