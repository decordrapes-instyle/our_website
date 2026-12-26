import type { Quotation } from "../types/proposal";

const QUOTATION_TEMPLATE_URL = "/quotation-template/quotation-full.html";
const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

const DEFAULT_COMPANY_FALLBACK = {
  companyName: "Decor Drapes Instyle",
  companyLogo:
    "https://res.cloudinary.com/dmiwq3l2s/image/upload/v1764768203/vfw82jmca7zl5p86czhy.png",
  companyLogoSquare: "/logos/instyle-emblem.png",
  companyAddress:
    "#23/2, CKC Garden, 2nd Main, Mission Road, Bengaluru, Karnataka 560027",
  companyEmail: "contact@decordrapesinstyle.com",
  companyPhone: "+91 97381 01408",
};

let cachedTemplatePromise: Promise<string> | null = null;

function loadTemplateHtml(): Promise<string> {
  if (!cachedTemplatePromise) {
    cachedTemplatePromise = fetch(QUOTATION_TEMPLATE_URL).then((res) => {
      if (!res.ok) {
        cachedTemplatePromise = null;
        throw new Error("Quotation template could not be loaded.");
      }
      return res.text();
    });
  }
  return cachedTemplatePromise;
}

function escapeForTemplateLiteral(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${")
    .replace(/<\/script/gi, "<\\/script");
}

function normalizeQuotationPayload(quotation: Quotation) {
  return {
    ...quotation,
    company: {
      ...DEFAULT_COMPANY_FALLBACK,
      ...(quotation.company || {}),
      companyName:
        quotation.company?.companyName || DEFAULT_COMPANY_FALLBACK.companyName,
      companyLogo:
        quotation.company?.companyLogo || DEFAULT_COMPANY_FALLBACK.companyLogo,
      companyLogoSquare:
        quotation.company?.companyLogoSquare ||
        DEFAULT_COMPANY_FALLBACK.companyLogoSquare,
      companyAddress:
        quotation.company?.companyAddress ||
        DEFAULT_COMPANY_FALLBACK.companyAddress,
      companyEmail:
        quotation.company?.companyEmail ||
        DEFAULT_COMPANY_FALLBACK.companyEmail,
      companyPhone:
        quotation.company?.companyPhone ||
        DEFAULT_COMPANY_FALLBACK.companyPhone,
    },
    customer: {
      ...(quotation.customer || {}),
      mobile: quotation.customer?.mobile || quotation.customer?.phone || "",
    },
    createdAt: quotation.createdAt
      ? new Date(quotation.createdAt).toISOString()
      : new Date().toISOString(),
    updatedAt: quotation.updatedAt
      ? new Date(quotation.updatedAt).toISOString()
      : undefined,
    items: Array.isArray(quotation.items) ? quotation.items : [],
  };
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();
}

/**
 * Renders the quotation into the actual HTML template string
 * (`public/quotation-template/quotation-full.html`).
 *
 * - `mode: "preview"` displays crisp centered A4 sheets on a subtle desk background.
 * - `mode: "export"` lays out clean borderless A4 pages ready for direct PDF capture.
 */
export async function buildQuotationTemplateHtml(
  quotation: Quotation,
  mode: "preview" | "export" = "preview"
): Promise<string> {
  const templateHtml = await loadTemplateHtml();
  const normalizedPayload = normalizeQuotationPayload(quotation);
  const json = escapeForTemplateLiteral(JSON.stringify(normalizedPayload));

  const modeStyles =
    mode === "preview"
      ? `<style data-portal-mode="preview">
          html, body {
            background: #eef2f6 !important;
            margin: 0 !important;
            padding: 20px 16px 32px !important;
            min-height: 100%;
          }
          #pagesContainer {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 20px;
          }
          .page {
            width: 794px !important;
            max-width: 794px !important;
            min-height: 1123px !important;
            margin: 0 auto !important;
            box-sizing: border-box !important;
            background: #ffffff !important;
            box-shadow: 0 10px 30px -14px rgba(15, 23, 42, 0.22), 0 0 0 1px rgba(15, 23, 42, 0.06) !important;
            border-radius: 4px;
            overflow: hidden;
          }
          .page-break { page-break-before: auto !important; }
        </style>`
      : `<style data-portal-mode="export">
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 794px !important;
          }
          #pagesContainer {
            display: block !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .page {
            width: 794px !important;
            max-width: 794px !important;
            min-height: 1123px !important;
            margin: 0 !important;
            box-sizing: border-box !important;
            background: #ffffff !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
        </style>`;

  // Ensure external images request CORS so direct canvas -> PDF export never taints.
  const corsHelperScript = `<script>
    (function() {
      var orig = document.getElementById("pagesContainer");
      if (!orig) return;
      var applyCors = function() {
        var imgs = orig.querySelectorAll("img");
        for (var i = 0; i < imgs.length; i++) {
          var src = imgs[i].getAttribute("src") || "";
          if (/^https?:\\/\\//i.test(src) && !src.startsWith(window.location.origin)) {
            imgs[i].setAttribute("crossorigin", "anonymous");
          }
        }
      };
      if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", applyCors);
      } else {
        applyCors();
      }
    })();
  </script>`;

  let rendered = templateHtml.replace("%%%DATA%%%", json);
  rendered = rendered.replace("</head>", `${modeStyles}</head>`);
  rendered = rendered.replace("</body>", `${corsHelperScript}</body>`);
  return rendered;
}

async function waitForFrameAssets(doc: Document, win: Window): Promise<void> {
  await new Promise<void>((resolve) => {
    const waitMedia = () => {
      const imgs = Array.from(doc.images || []);
      const imgPromises = imgs.map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise<void>((r) => {
          img.addEventListener("load", () => r(), { once: true });
          img.addEventListener("error", () => r(), { once: true });
          window.setTimeout(r, 3000);
        });
      });

      const fontPromise = doc.fonts?.ready
        ? Promise.race([
            doc.fonts.ready.catch(() => undefined),
            new Promise<void>((r) => window.setTimeout(r, 2500)),
          ])
        : Promise.resolve();

      Promise.all([...imgPromises, fontPromise]).then(() => {
        window.setTimeout(resolve, 160);
      });
    };

    if (doc.readyState === "complete") waitMedia();
    else {
      win.addEventListener("load", waitMedia, { once: true });
      window.setTimeout(waitMedia, 2000);
    }
  });
}

/**
 * Exports all `.page` elements inside an already-rendered quotation template iframe
 * directly to a downloadable multi-page A4 PDF file — with NO browser print dialog.
 */
export async function exportQuotationPdfFromFrame(
  iframe: HTMLIFrameElement,
  quotation: Quotation
): Promise<void> {
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    throw new Error("Quotation preview frame is not ready.");
  }

  await waitForFrameAssets(doc, win);

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);

  const rawPages = Array.from(doc.querySelectorAll<HTMLElement>(".page"));
  const targets =
    rawPages.length > 0
      ? rawPages
      : [
          doc.getElementById("pagesContainer") ||
            (doc.body as HTMLElement),
        ];

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
    compress: true,
  });

  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < targets.length; i++) {
    const pageEl = targets[i];
    // Temporarily strip preview shadows/borders so PDF pages stay crisp and edge-clean
    const prevShadow = pageEl.style.boxShadow;
    const prevRadius = pageEl.style.borderRadius;
    const prevMargin = pageEl.style.margin;
    pageEl.style.boxShadow = "none";
    pageEl.style.borderRadius = "0";
    pageEl.style.margin = "0";

    let canvas: HTMLCanvasElement;
    try {
      canvas = await html2canvas(pageEl, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        logging: false,
        width: A4_WIDTH_PX,
        windowWidth: A4_WIDTH_PX,
        height: Math.max(pageEl.scrollHeight, A4_HEIGHT_PX),
        windowHeight: Math.max(pageEl.scrollHeight, A4_HEIGHT_PX),
      });
    } finally {
      pageEl.style.boxShadow = prevShadow;
      pageEl.style.borderRadius = prevRadius;
      pageEl.style.margin = prevMargin;
    }

    const imgData = canvas.toDataURL("image/jpeg", 0.94);
    const ratio = canvas.height / canvas.width;
    let drawW = pdfW;
    let drawH = pdfW * ratio;
    let offsetX = 0;
    const offsetY = 0;

    if (drawH > pdfH) {
      drawH = pdfH;
      drawW = pdfH / ratio;
      offsetX = (pdfW - drawW) / 2;
    }

    if (i > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(imgData, "JPEG", offsetX, offsetY, drawW, drawH, undefined, "FAST");
  }

  const fileLabel = sanitizeFileName(
    `${quotation.quotationNumber || "Quotation"} - ${quotation.customer?.name || "Customer"}`
  );
  pdf.save(`${fileLabel || "Quotation"}.pdf`);
}

/**
 * Generates and directly downloads the quotation PDF using the exact HTML template
 * in an offscreen same-origin iframe — zero print dialog.
 */
export async function downloadQuotationFromTemplate(
  quotation: Quotation
): Promise<void> {
  const renderedHtml = await buildQuotationTemplateHtml(quotation, "export");

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = `${A4_WIDTH_PX}px`;
  iframe.style.height = `${A4_HEIGHT_PX}px`;
  iframe.style.border = "0";
  iframe.style.pointerEvents = "none";
  iframe.style.opacity = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    const win = iframe.contentWindow;
    if (!doc || !win) {
      throw new Error("Could not initialize quotation renderer.");
    }

    doc.open();
    doc.write(renderedHtml);
    doc.close();

    await waitForFrameAssets(doc, win);
    await exportQuotationPdfFromFrame(iframe, quotation);
  } finally {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 300);
  }
}
