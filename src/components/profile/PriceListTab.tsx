import { useContext, useState } from "react";
import { ChevronRight, FileDown, Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { ThemeContext } from "../../context/ThemeContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import TabHeader from "./TabHeader";
import PricelistPaperView from "./PricelistPaperView";
import {
  type Category,
  EmptyState,
  formatDate,
  formatShortDate,
  type Product,
} from "./portalShared";

const HIDDEN_FIELDS = [
  "product name",
  "media",
  "serial",
  "gst",
  "id",
  "imageurl",
  "image",
];
const CURRENCY_FIELD_KEYS = new Set([
  "greenweb",
  "with pelmet",
  "roller",
  "catalogue",
  "demo",
]);

const FALLBACK_PRICELIST_TERMS = [
  "Please add 6 to 10 inches extra to the height for Roller, PVC , Zebra and Monsoon blinds",
  "Taxes, Packing & Forwarding Charges will be additional as applicable",
  "A minimum chargeable area of 11 sq. ft. applies to each blind",
  "Full payment (100%) in advance is required to confirm the order",
  "A motorized item will have 5 years warranty",
];

const ALL_CATEGORIES_VALUE = "__all__";

const isCurrencyField = (key: string) => {
  const lower = key.toLowerCase().trim();
  return (
    lower.includes("price") ||
    lower.includes("rate") ||
    lower === "cost" ||
    CURRENCY_FIELD_KEYS.has(lower)
  );
};

const formatFieldName = (key: string) => {
  const lower = key.toLowerCase().trim();
  if (lower === "product name") return "Product";
  if (lower === "simple price") return "Price";
  if (lower === "preimum price" || lower === "premium price") return "Premium";
  if (lower === "with pelmet") return "With Pelmet";
  if (lower === "regular print") return "Regular Print";
  if (lower === "uv print") return "UV Print";
  if (lower === "gst") return "GST";
  return key.replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatFieldValue = (key: string, value: unknown) => {
  if (value === undefined || value === null || value === "" || value === 0) {
    return "—";
  }
  if (isCurrencyField(key)) {
    const cleaned = String(value).replace(/[₹,\s]/g, "");
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      const num = Number(cleaned);
      if (num === 0) return "—";
      return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
    }
  }
  return String(value).trim() || "—";
};

const formatGst = (value: unknown) => {
  if (value === undefined || value === null || value === "") return null;
  const num =
    typeof value === "number"
      ? value
      : parseFloat(String(value).replace("%", ""));
  if (Number.isNaN(num)) return String(value);
  const percent = num > 0 && num <= 1 ? num * 100 : num;
  return `${Math.round(percent * 100) / 100}%`;
};

const getVisibleProductFields = (product: Product) =>
  Object.entries(product).filter(([key, value]) => {
    if (HIDDEN_FIELDS.includes(key.toLowerCase().trim())) return false;
    if (value === undefined || value === null || value === "") return false;
    if (typeof value === "string" && value.trim() === "") return false;
    return true;
  });

const getFieldGridClass = (count: number) => {
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-2";
  if (count === 3) return "grid-cols-3";
  if (count === 4) return "grid-cols-2 sm:grid-cols-4";
  if (count === 5) return "grid-cols-2 sm:grid-cols-5";
  return "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6";
};

const CategoryCard = ({
  index,
  name,
  category,
  products,
  onClick,
}: {
  index: number;
  name: string;
  category: Category;
  products: Product[];
  onClick: () => void;
}) => {
  const updated = category.lastUpdated
    ? formatShortDate(category.lastUpdated)
    : null;
  const count = products.length;

  return (
    <button
      type="button"
      onClick={onClick}
      className="pricelist-dir-item group flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors"
    >
      <span className="pricelist-dir-idx flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-semibold tabular-nums transition-colors">
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="min-w-0 flex-1">
        <h3 className="text-[14px] font-semibold leading-snug tracking-tight text-slate-900 dark:text-white">
          {name}
        </h3>
        <p className="mt-0.5 truncate text-[11px] tabular-nums text-slate-400 dark:text-neutral-500">
          {count} {count === 1 ? "item" : "items"}
          {updated ? ` · Updated ${updated}` : ""}
        </p>
      </div>

      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-neutral-600" />
    </button>
  );
};

const ProductCard = ({ product }: { product: Product }) => {
  const name = String(product["product name"] || product.media || "Product");
  const gst = formatGst(product.gst);
  const fields = getVisibleProductFields(product);
  const onlyPrice =
    fields.length === 1 && isCurrencyField(fields[0]?.[0] || "");

  return (
    <article className="rounded-xl border border-slate-200/75 bg-white px-4 py-3.5 dark:border-neutral-800 dark:bg-neutral-900">
      <div className="flex min-w-0 items-baseline justify-between gap-3">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
          {name}
        </p>
        {gst && (
          <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-neutral-500">
            GST {gst}
          </span>
        )}
      </div>

      {onlyPrice ? (
        <div className="mt-2.5 flex items-baseline justify-between gap-4 border-t border-slate-100 pt-2.5 dark:border-neutral-800">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 dark:text-neutral-500">
            {formatFieldName(fields[0][0])}
          </span>
          <span className="text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatFieldValue(fields[0][0], fields[0][1])}
          </span>
        </div>
      ) : fields.length ? (
        <div
          className={`mt-3 grid w-full ${getFieldGridClass(
            fields.length
          )} gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3 dark:border-neutral-800`}
        >
          {fields.map(([key, value]) => {
            const isPrice = isCurrencyField(key);
            const text = formatFieldValue(key, value);
            return (
              <div key={key} className="min-w-0">
                <span className="block truncate text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                  {formatFieldName(key)}
                </span>
                <span
                  title={text}
                  className={`mt-0.5 block truncate text-sm tabular-nums text-slate-800 dark:text-neutral-100 ${
                    isPrice ? "font-semibold" : "font-medium"
                  }`}
                >
                  {text}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-xs text-slate-400 dark:text-neutral-500">
          No pricing details listed.
        </p>
      )}
    </article>
  );
};

export const PriceListTab = ({
  priceList,
  terms,
  selected,
  setSelected,
  search,
  setSearch,
  onGoHome,
}: {
  priceList: Record<string, Category>;
  terms: string[];
  selected: string | null;
  setSelected: (value: string | null) => void;
  search: string;
  setSearch: (value: string) => void;
  onGoHome?: () => void;
}) => {
  // Uses the universal portal light/dark mode directly (no separate toggle)
  const { resolvedTheme } = useContext(ThemeContext);
  const paperTheme = resolvedTheme === "dark" ? "dark" : "light";
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const query = search.trim().toLowerCase();
  const activeTerms = terms.length > 0 ? terms : FALLBACK_PRICELIST_TERMS;

  const allCategoryNames = Object.keys(priceList);

  const categories = Object.entries(priceList)
    .map(([name, category]) => {
      const nameMatches = !!query && name.toLowerCase().includes(query);
      const allProducts = Object.values(category.products || {}).sort(
        (a, b) => (Number(a.serial) || 0) - (Number(b.serial) || 0)
      );
      const products =
        query && !nameMatches
          ? allProducts.filter((product) =>
              JSON.stringify(product).toLowerCase().includes(query)
            )
          : allProducts;
      return { name, category, products };
    })
    .filter(
      (item) =>
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.products.length > 0
    );

  const current = categories.find((item) => item.name === selected) || null;
  const visibleSections = current ? [current] : categories;
  const totalProducts = visibleSections.reduce(
    (count, item) => count + item.products.length,
    0
  );

  const handleDownloadPdf = async () => {
    if (downloadingPdf || visibleSections.length === 0) return;
    setDownloadingPdf(true);
    try {
      const { exportAllPricelistPdf, exportCategoryPricelistPdf } =
        await import("../../utils/pricelistPdf");
      if (current) {
        await exportCategoryPricelistPdf(
          current.name,
          current.category,
          activeTerms
        );
        toast.success(`${current.name} price list PDF downloaded`);
      } else {
        await exportAllPricelistPdf(priceList, activeTerms);
        toast.success("Full price list PDF downloaded");
      }
    } catch (err) {
      console.error("Pricelist PDF export error:", err);
      toast.error("Failed to generate price list PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const desktopHeaderControls = (
    <div className="flex items-center gap-2">
      {allCategoryNames.length > 1 && (
        <div className="hidden w-48 md:block">
          <Select
            value={selected || ALL_CATEGORIES_VALUE}
            onValueChange={(value) =>
              setSelected(value === ALL_CATEGORIES_VALUE ? null : value)
            }
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_CATEGORIES_VALUE}>
                All categories ({allCategoryNames.length})
              </SelectItem>
              {allCategoryNames.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {visibleSections.length > 0 && (
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloadingPdf}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          aria-label="Download price list PDF"
        >
          {downloadingPdf ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileDown className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">
            {downloadingPdf
              ? "Saving..."
              : current
              ? "Export PDF"
              : "Full PDF"}
          </span>
          <span className="sm:hidden">{downloadingPdf ? "..." : "PDF"}</span>
        </button>
      )}
    </div>
  );

  const mobileLastUpdated = current
    ? formatDate(current.category.lastUpdated)
    : null;

  return (
    <div className="space-y-5">
      <TabHeader
        eyebrow=""
        title="Price list"
        deskEyebrow={current ? "Price list" : ""}
        deskTitle={current ? current.name : "Price list"}
        onBack={current ? () => window.history.back() : onGoHome}
        mobileOnlyBack={!current}
        extra={desktopHeaderControls}
        search={search}
        setSearch={setSearch}
        placeholder={
          current ? "Search products..." : "Search categories or products..."
        }
      />

      {/* Desktop: immediately displays the real A4 paper price list (all categories, or filtered category) */}
      <div className="hidden space-y-3 md:block">
        {visibleSections.length > 0 && (
          <p className="px-0.5 text-xs text-slate-400 dark:text-neutral-500">
            {current
              ? `${current.products.length} item${
                  current.products.length === 1 ? "" : "s"
                }${mobileLastUpdated ? ` · Updated ${mobileLastUpdated}` : ""}`
              : `${visibleSections.length} categor${
                  visibleSections.length === 1 ? "y" : "ies"
                } · ${totalProducts} item${totalProducts === 1 ? "" : "s"}`}
          </p>
        )}
        <PricelistPaperView
          sections={visibleSections}
          terms={activeTerms}
          paperTheme={paperTheme}
        />
      </div>

      {/* Mobile: category directory -> cards */}
      <div className="md:hidden">
        {current ? (
          <div className="space-y-4">
            <div className="px-0.5">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                {current.name}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400 dark:text-neutral-500">
                {current.products.length} product
                {current.products.length === 1 ? "" : "s"}
                {mobileLastUpdated ? ` · Updated ${mobileLastUpdated}` : ""}
              </p>
            </div>

            {current.products.length ? (
              <div className="stagger space-y-2">
                {current.products.map((product, index) => (
                  <ProductCard key={index} product={product} />
                ))}
              </div>
            ) : (
              <EmptyState text="No products match your search." />
            )}

            {activeTerms.length > 0 && (
              <section className="border-t border-slate-200/75 pt-5 dark:border-neutral-800">
                <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400 dark:text-neutral-500">
                  Terms &amp; Conditions
                </p>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-slate-500 dark:text-neutral-400">
                  {activeTerms.map((term, idx) => (
                    <li key={idx}>{term}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        ) : categories.length ? (
          <div className="space-y-3">
            <p className="px-0.5 text-xs text-slate-400 dark:text-neutral-500">
              {categories.length} categor{categories.length === 1 ? "y" : "ies"}{" "}
              · {totalProducts} item{totalProducts === 1 ? "" : "s"}
            </p>
            <div className="stagger pricelist-dir">
              {categories.map((item, idx) => (
                <CategoryCard
                  key={item.name}
                  index={idx}
                  name={item.name}
                  category={item.category}
                  products={item.products}
                  onClick={() => setSelected(item.name)}
                />
              ))}
            </div>
          </div>
        ) : (
          <EmptyState text="No categories found." />
        )}
      </div>
    </div>
  );
};

export default PriceListTab;
