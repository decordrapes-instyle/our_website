import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  DECOR_DRAPES_WORDMARK_SVG,
  extractPricelistColumns,
  formatPricelistFieldName,
  formatPricelistFieldValue,
} from "../../utils/pricelistPdf";
import type { Category, Product } from "./portalShared";

export type PaperTheme = "light" | "dark";

export interface PricelistPaperSection {
  name: string;
  category: Category;
  products: Product[];
}

const A4_W = 794;
const A4_MIN_H = 1123;
const DESK_PAD = 32;

const WORDMARK_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  DECOR_DRAPES_WORDMARK_SVG
)}`;

function formatFullDate(ts?: number): string {
  if (!ts) return "";
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

interface PaperPage {
  sectionName: string;
  lastUpdated?: number;
  columns: string[];
  rows: Product[];
  includeTerms: boolean;
  termsOnly?: boolean;
}

function paginateSections(
  sections: PricelistPaperSection[],
  hasTerms: boolean
): PaperPage[] {
  const allPages: PaperPage[] = [];

  for (const section of sections) {
    const rawCols = extractPricelistColumns(section.products);
    const columns = ["serial", ...rawCols];
    const maxPerPage = section.products.length > 15 ? 18 : 15;

    if (section.products.length === 0) {
      allPages.push({
        sectionName: section.name,
        lastUpdated: section.category.lastUpdated,
        columns,
        rows: [],
        includeTerms: hasTerms,
      });
      continue;
    }

    const sectionPages: PaperPage[] = [];
    for (let i = 0; i < section.products.length; i += maxPerPage) {
      sectionPages.push({
        sectionName: section.name,
        lastUpdated: section.category.lastUpdated,
        columns,
        rows: section.products.slice(i, i + maxPerPage),
        includeTerms: false,
      });
    }

    const last = sectionPages[sectionPages.length - 1];
    if (hasTerms && last.rows.length > 13) {
      sectionPages.push({
        sectionName: section.name,
        lastUpdated: section.category.lastUpdated,
        columns,
        rows: [],
        includeTerms: true,
        termsOnly: true,
      });
    } else if (hasTerms) {
      last.includeTerms = true;
    }

    allPages.push(...sectionPages);
  }

  return allPages;
}

const PAPER_PALETTES = {
  light: {
    deskBg: "#eef2f6",
    deskBorder: "#e2e8f0",
    paperBg: "#ffffff",
    paperShadow:
      "0 12px 32px -14px rgba(15, 23, 42, 0.2), 0 0 0 1px rgba(15, 23, 42, 0.06)",
    heading: "#1e293b",
    muted: "#64748b",
    divider: "#e2e8f0",
    tableBg: "#ffffff",
    tableHeadBg: "#f1f5f9",
    tableHeadText: "#475569",
    tableRowText: "#2d3748",
    termsText: "#334155",
    pageLabel: "#94a3b8",
  },
  dark: {
    deskBg: "#09090b",
    deskBorder: "#27272a",
    paperBg: "#141416",
    paperShadow:
      "0 18px 44px -16px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.09)",
    heading: "#f8fafc",
    muted: "#a1a1aa",
    divider: "#27272a",
    tableBg: "#18181b",
    tableHeadBg: "#202026",
    tableHeadText: "#cbd5e1",
    tableRowText: "#e4e4e7",
    termsText: "#d4d4d8",
    pageLabel: "#71717a",
  },
} as const;

interface PricelistPaperViewProps {
  sections: PricelistPaperSection[];
  terms: string[];
  paperTheme: PaperTheme;
}

/**
 * Renders one or all pricelist categories as real A4 paper sheets matching `pricelistPdf.ts`.
 * Follows the universal app light/dark theme passed via `paperTheme`.
 */
export const PricelistPaperView: React.FC<PricelistPaperViewProps> = ({
  sections,
  terms,
  paperTheme,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [stackH, setStackH] = useState(A4_MIN_H);

  const palette = PAPER_PALETTES[paperTheme];
  const pages = useMemo(
    () => paginateSections(sections, terms.length > 0),
    [sections, terms.length]
  );

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const update = () => {
      const avail = Math.max(320, el.clientWidth - DESK_PAD * 2);
      setScale(avail >= A4_W ? 1 : avail / A4_W);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    const measure = () => setStackH(el.scrollHeight || A4_MIN_H);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pages, paperTheme]);

  if (pages.length === 0) {
    return (
      <div
        className="rounded-2xl border border-dashed p-12 text-center text-sm"
        style={{
          borderColor: palette.deskBorder,
          color: palette.muted,
          backgroundColor: palette.paperBg,
        }}
      >
        No matching price list items found.
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="overflow-x-hidden rounded-2xl border p-6 transition-colors duration-200 sm:p-8"
      style={{
        backgroundColor: palette.deskBg,
        borderColor: palette.deskBorder,
      }}
    >
      <div
        className="relative mx-auto"
        style={{
          width: Math.round(A4_W * scale),
          height: Math.round(stackH * scale),
        }}
      >
        <div
          ref={stackRef}
          className="origin-top-left space-y-6"
          style={{
            width: A4_W,
            transform: `scale(${scale})`,
          }}
        >
          {pages.map((page, pageIdx) => {
            const dateText = formatFullDate(page.lastUpdated);
            return (
              <article
                key={`${page.sectionName}-${pageIdx}`}
                id={
                  pageIdx === 0 ||
                  pages[pageIdx - 1]?.sectionName !== page.sectionName
                    ? `pl-cat-${encodeURIComponent(page.sectionName)}`
                    : undefined
                }
                className="flex flex-col rounded-[4px] px-12 py-12 transition-colors duration-200"
                style={{
                  width: A4_W,
                  minHeight: A4_MIN_H,
                  backgroundColor: palette.paperBg,
                  color: palette.tableRowText,
                  boxShadow: palette.paperShadow,
                  fontFamily:
                    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, sans-serif',
                }}
              >
                {/* Exact .pdf-header from pricelistPdf.ts */}
                <div
                  className="flex items-start justify-between gap-6 border-b pb-6"
                  style={{ borderColor: palette.divider }}
                >
                  <a
                    href="https://www.decordrapesinstyle.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 transition-opacity hover:opacity-85"
                    title="Decor Drapes Instyle"
                  >
                    <img
                      src={WORDMARK_DATA_URI}
                      alt="Decor Drapes Instyle"
                      className="h-[74px] w-auto select-none object-contain"
                    />
                  </a>

                  <div className="min-w-0 text-right">
                    <h2
                      className="text-[20px] font-bold leading-tight tracking-tight"
                      style={{ color: palette.heading }}
                    >
                      {page.sectionName} Price List
                    </h2>
                    {dateText && (
                      <p
                        className="mt-1.5 text-[12px]"
                        style={{ color: palette.muted }}
                      >
                        Last updated: {dateText}
                      </p>
                    )}
                    <div
                      className="mt-2 space-y-0.5 text-[10px] leading-[1.35]"
                      style={{ color: palette.muted }}
                    >
                      <p>Basement Floor, 76, Canera Bank, Mission Road</p>
                      <p>Bangalore, Karnataka - 560027</p>
                      <p>
                        <a
                          href="tel:+919738101408"
                          className="hover:underline"
                          style={{ color: palette.muted }}
                        >
                          +91 9738101408
                        </a>{" "}
                        •{" "}
                        <a
                          href="mailto:contact@decordrapesinstyle.com"
                          className="hover:underline"
                          style={{ color: palette.muted }}
                        >
                          contact@decordrapesinstyle.com
                        </a>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Exact .pdf-table rounded card */}
                {!page.termsOnly && (
                  <div
                    className="mt-5 overflow-hidden rounded-[8px] border"
                    style={{
                      borderColor: palette.divider,
                      backgroundColor: palette.tableBg,
                    }}
                  >
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr
                          className="border-b"
                          style={{
                            borderColor: palette.divider,
                            backgroundColor: palette.tableHeadBg,
                            color: palette.tableHeadText,
                          }}
                        >
                          {page.columns.map((key) => {
                            const lower = key.toLowerCase();
                            const label =
                              lower === "serial"
                                ? "Serial"
                                : formatPricelistFieldName(key);
                            return (
                              <th
                                key={key}
                                className={`whitespace-nowrap px-3 py-2.5 text-left font-semibold ${
                                  page.columns.length > 6
                                    ? "text-[10.5px]"
                                    : "text-[11.5px]"
                                } ${lower === "serial" ? "w-[58px]" : ""}`}
                                style={{ color: palette.tableHeadText }}
                              >
                                {label}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {page.rows.length === 0 ? (
                          <tr>
                            <td
                              colSpan={page.columns.length}
                              className="px-4 py-10 text-center text-[12px]"
                              style={{ color: palette.muted }}
                            >
                              No items published in this category.
                            </td>
                          </tr>
                        ) : (
                          page.rows.map((row, ri) => (
                            <tr
                              key={`${pageIdx}-${ri}`}
                              className={
                                ri < page.rows.length - 1 ? "border-b" : ""
                              }
                              style={{
                                borderColor: palette.divider,
                                color: palette.tableRowText,
                              }}
                            >
                              {page.columns.map((key) => {
                                const lower = key.toLowerCase();
                                const val =
                                  lower === "serial"
                                    ? String(row.serial ?? "-")
                                    : formatPricelistFieldValue(key, row[key]);
                                return (
                                  <td
                                    key={key}
                                    className={`px-3 py-2.5 align-middle text-[11.5px] leading-[1.35] tabular-nums ${
                                      lower === "product name" ||
                                      lower === "media"
                                        ? "font-medium"
                                        : ""
                                    }`}
                                    style={{ color: palette.tableRowText }}
                                  >
                                    {val}
                                  </td>
                                );
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Exact .pdf-terms block */}
                {page.includeTerms && terms.length > 0 && (
                  <div
                    className="mt-6 border-t pt-4"
                    style={{ borderColor: palette.divider }}
                  >
                    <h3
                      className="text-[14px] font-bold"
                      style={{ color: palette.heading }}
                    >
                      Terms &amp; Conditions
                    </h3>
                    <ul
                      className="mt-2.5 list-disc space-y-1.5 pl-5 text-[10.5px] leading-[1.45]"
                      style={{ color: palette.termsText }}
                    >
                      {terms.map((term, idx) => (
                        <li key={idx}>{term}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {pages.length > 1 && (
                  <div
                    className="mt-auto pt-6 text-right text-[10px] tabular-nums"
                    style={{ color: palette.pageLabel }}
                  >
                    Page {pageIdx + 1} of {pages.length}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default PricelistPaperView;
