import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

const PDF_A4_WIDTH = 794;
const PDF_A4_HEIGHT = 1123;

/**
 * Rasterizes an HTMLImageElement onto an offscreen canvas pre-fitted to its
 * target container box (avoiding html2canvas object-fit stretching/distortion).
 */
function rasterizeForTargetBox(
  sourceImg: HTMLImageElement,
  targetW: number,
  targetH: number,
  mode: 'contain' | 'cover',
  bgHex: string | null
): Promise<string> {
  const renderToCanvas = (el: HTMLImageElement): string => {
    const nw = el.naturalWidth || targetW || 640;
    const nh = el.naturalHeight || targetH || 480;
    const boxW = Math.max(Math.round(targetW * 2), 120);
    const boxH = Math.max(Math.round(targetH * 2), 120);

    const canvas = document.createElement('canvas');
    canvas.width = boxW;
    canvas.height = boxH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return el.src;

    const isPngAsset = /\.png(\?|#|$)/i.test(el.src) || bgHex === null;
    if (bgHex !== null) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, boxW, boxH);
    }

    const scaleX = boxW / nw;
    const scaleY = boxH / nh;
    const scale = mode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    const drawW = nw * scale;
    const drawH = nh * scale;
    const dx = (boxW - drawW) / 2;
    const dy = (boxH - drawH) / 2;

    ctx.drawImage(el, dx, dy, drawW, drawH);
    return canvas.toDataURL(isPngAsset ? 'image/png' : 'image/jpeg', 0.9);
  };

  return new Promise((resolve) => {
    if (!sourceImg.complete || sourceImg.naturalWidth === 0) {
      const waitImg = new Image();
      waitImg.crossOrigin = 'anonymous';
      waitImg.onload = () => {
        try {
          resolve(renderToCanvas(waitImg));
        } catch {
          resolve(sourceImg.src);
        }
      };
      waitImg.onerror = () => resolve(sourceImg.src);
      waitImg.src = sourceImg.src;
      return;
    }

    try {
      resolve(renderToCanvas(sourceImg));
    } catch {
      resolve(sourceImg.src);
    }
  });
}

const PDF_STATIC_A4_CSS = `
  .pdf-stage, .pdf-stage * {
    box-sizing: border-box !important;
  }
  .pdf-stage .sheet {
    position: relative !important;
    container-type: normal !important;
    content-visibility: visible !important;
    width: ${PDF_A4_WIDTH}px !important;
    height: ${PDF_A4_HEIGHT}px !important;
    margin: 0 !important;
    background: #ffffff !important;
    color: #111111 !important;
    box-shadow: none !important;
    overflow: hidden !important;
    --ink: #111111 !important;
    --muted: #6b7280 !important;
    --line: #e5e7eb !important;
    --desk: #ffffff !important;
    --sheet-bg: #ffffff !important;
    color-scheme: light !important;
  }
  .pdf-stage .in {
    position: relative !important;
    z-index: 2 !important;
    height: 100% !important;
    width: 100% !important;
    padding: 40px 46px !important;
    display: flex !important;
    flex-direction: column !important;
    justify-content: space-between !important;
    gap: 18px !important;
    font-family: 'Inter', system-ui, -apple-system, sans-serif !important;
    font-size: 13.5px !important;
    line-height: 1.45 !important;
    color: #111111 !important;
  }
  .pdf-stage .hd,
  .pdf-stage .ft {
    display: flex !important;
    justify-content: space-between !important;
    align-items: center !important;
    height: 22px !important;
    font-size: 12px !important;
    line-height: 1.2 !important;
    color: #6b7280 !important;
    flex-shrink: 0 !important;
    font-weight: 500 !important;
  }
  .pdf-stage .sheet-hd-brand {
    display: inline-flex !important;
    align-items: center !important;
    gap: 6px !important;
  }
  .pdf-stage .sheet-hd-logo {
    width: 18px !important;
    height: 18px !important;
    display: block !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .sheet-hd-name {
    color: #111111 !important;
    font-weight: 700 !important;
    font-size: 12px !important;
  }
  .pdf-stage .sheet-hd-sub {
    color: #52525b !important;
    font-weight: 600 !important;
    font-size: 11px !important;
  }
  .pdf-stage .sheet-hd-sep {
    color: #a1a1aa !important;
  }

  /* Hide interactive View Specifications CTA in PDF */
  .pdf-stage .pr,
  .pdf-stage .view-cta {
    display: none !important;
  }

  /* Category Sheets: 2 equal rows, aligned uniform columns */
  .pdf-stage .bd {
    flex: 1 !important;
    display: flex !important;
    flex-direction: column !important;
    justify-content: space-between !important;
    gap: 24px !important;
    min-height: 0 !important;
  }
  .pdf-stage .card {
    display: grid !important;
    grid-template-columns: 360px 314px !important;
    gap: 28px !important;
    height: 468px !important;
    align-items: stretch !important;
    width: 100% !important;
  }
  .pdf-stage .card:nth-child(2) {
    grid-template-columns: 314px 360px !important;
  }
  .pdf-stage .card:nth-child(2) .media {
    order: 2 !important;
  }
  .pdf-stage .card:nth-child(2) .tx {
    order: 1 !important;
  }
  .pdf-stage .media {
    display: flex !important;
    flex-direction: column !important;
    gap: 8px !important;
    width: 360px !important;
    height: 468px !important;
  }
  .pdf-stage .ph {
    width: 360px !important;
    flex: 1 1 0% !important;
    min-height: 360px !important;
    border-radius: 12px !important;
    background: #f4f4f6 !important;
    overflow: hidden !important;
    margin: 0 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  .pdf-stage .ph img {
    width: 100% !important;
    height: 100% !important;
    display: block !important;
  }
  /* Single horizontal swatch row (never wraps or pushes hero box) */
  .pdf-stage .th {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    gap: 6px !important;
    width: 360px !important;
    height: 60px !important;
    max-height: 60px !important;
    overflow: hidden !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .th > img {
    width: 46px !important;
    height: 60px !important;
    border-radius: 6px !important;
    background: #f4f4f6 !important;
    display: block !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .th-overflow-img {
    display: none !important;
  }
  .pdf-stage .th-count-badge {
    position: relative !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    width: 46px !important;
    height: 60px !important;
    border-radius: 6px !important;
    overflow: hidden !important;
    background: #18181b !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .th-count-badge img {
    position: absolute !important;
    inset: 0 !important;
    width: 46px !important;
    height: 60px !important;
    opacity: 0.42 !important;
    display: block !important;
  }
  .pdf-stage .th-count-label {
    position: relative !important;
    z-index: 2 !important;
    color: #ffffff !important;
    font-family: 'JetBrains Mono', monospace !important;
    font-size: 12px !important;
    font-weight: 700 !important;
    line-height: 1 !important;
  }
  .pdf-stage .tx {
    display: flex !important;
    flex-direction: column !important;
    justify-content: center !important;
    gap: 7px !important;
    width: 314px !important;
    height: 468px !important;
    overflow: hidden !important;
  }
  .pdf-stage .tx .k {
    font-size: 11px !important;
    line-height: 1.3 !important;
    color: #6b7280 !important;
    letter-spacing: 0.04em !important;
    text-transform: uppercase !important;
    margin: 0 !important;
  }
  .pdf-stage .tx h3 {
    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
    font-size: 25px !important;
    line-height: 1.18 !important;
    font-weight: 700 !important;
    letter-spacing: -0.02em !important;
    color: #111111 !important;
    margin: 2px 0 !important;
    text-decoration: none !important;
    overflow: visible !important;
  }
  /* Avoid -webkit-line-clamp bug in html2canvas that hides/clips copy */
  .pdf-stage .tx-summary {
    display: block !important;
    -webkit-line-clamp: unset !important;
    -webkit-box-orient: initial !important;
    overflow: visible !important;
    font-size: 12.5px !important;
    line-height: 1.45 !important;
    color: #3f3f46 !important;
    margin: 2px 0 !important;
  }
  .pdf-stage .tx ul {
    margin: 4px 0 !important;
    padding: 0 !important;
    list-style: none !important;
  }
  .pdf-stage .tx li {
    padding: 4px 0 !important;
    font-size: 12px !important;
    line-height: 1.35 !important;
    border-bottom: 1px solid #e5e7eb !important;
    color: #111111 !important;
  }
  .pdf-stage .sp {
    display: flex !important;
    gap: 16px !important;
    margin-top: 6px !important;
  }
  .pdf-stage .sp div {
    display: flex !important;
    flex-direction: column !important;
    gap: 2px !important;
    min-width: 0 !important;
  }
  .pdf-stage .sp .k {
    font-size: 10px !important;
    line-height: 1.2 !important;
    color: #6b7280 !important;
  }
  .pdf-stage .sp b {
    font-size: 12.5px !important;
    line-height: 1.25 !important;
    font-weight: 700 !important;
    color: #111111 !important;
  }

  /* Product Detail Sheet 1 */
  .pdf-stage .dh {
    display: flex !important;
    justify-content: space-between !important;
    align-items: flex-end !important;
    gap: 20px !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .dh .k {
    font-size: 11.5px !important;
    line-height: 1.3 !important;
    color: #6b7280 !important;
    margin: 0 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.04em !important;
  }
  .pdf-stage .dh h1 {
    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
    font-size: 33px !important;
    line-height: 1.18 !important;
    letter-spacing: -0.025em !important;
    font-weight: 700 !important;
    color: #111111 !important;
    margin: 4px 0 8px !important;
  }
  .pdf-stage .hero {
    width: 702px !important;
    height: 435px !important;
    padding: 16px !important;
    flex: none !important;
    position: relative !important;
    border-radius: 12px !important;
    background: #f6f7f9 !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    overflow: visible !important;
  }
  .pdf-stage .hero-frame {
    width: 302px !important;
    height: 403px !important;
    position: relative !important;
    border-radius: 10px !important;
    background: #ffffff !important;
    overflow: hidden !important;
    box-shadow:
      0 16px 36px -8px rgba(15, 23, 42, 0.24),
      0 4px 12px -4px rgba(15, 23, 42, 0.14) !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .hero-frame img,
  .pdf-stage .hero img {
    width: 302px !important;
    height: 403px !important;
    position: relative !important;
    display: block !important;
  }
  .pdf-stage .two {
    display: grid !important;
    grid-template-columns: 368px 302px !important;
    gap: 32px !important;
    align-items: start !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .two-desc {
    display: flex !important;
    flex-direction: column !important;
    gap: 8px !important;
  }
  .pdf-stage .overview-label,
  .pdf-stage .specs-label {
    font-size: 10.5px !important;
    line-height: 1.2 !important;
    font-weight: 600 !important;
    text-transform: uppercase !important;
    letter-spacing: 0.08em !important;
    color: #6b7280 !important;
  }
  .pdf-stage .desc-body {
    display: block !important;
    overflow: visible !important;
    font-size: 13px !important;
    line-height: 1.5 !important;
    color: #27272a !important;
    margin: 0 !important;
  }
  .pdf-stage .chips {
    display: flex !important;
    flex-wrap: wrap !important;
    gap: 6px !important;
    list-style: none !important;
    padding: 0 !important;
    margin-top: 4px !important;
  }
  .pdf-stage .chips li {
    padding: 4px 10px !important;
    border: 1px solid #e5e7eb !important;
    background: #f4f4f5 !important;
    border-radius: 99px !important;
    font-size: 11px !important;
    line-height: 1.25 !important;
    font-weight: 500 !important;
    color: #111111 !important;
  }
  .pdf-stage .two-specs {
    display: flex !important;
    flex-direction: column !important;
    gap: 4px !important;
  }
  .pdf-stage .s div {
    display: flex !important;
    justify-content: space-between !important;
    gap: 12px !important;
    padding: 5px 0 !important;
    border-bottom: 1px solid #e5e7eb !important;
    font-size: 12.5px !important;
    line-height: 1.3 !important;
  }
  .pdf-stage .s dt {
    color: #6b7280 !important;
  }
  .pdf-stage .s dd {
    margin: 0 !important;
    font-weight: 600 !important;
    color: #111111 !important;
    text-align: right !important;
  }

  /* Product Detail Sheet 2+: Uniform 2x2 Quad Grid */
  .pdf-stage .gallery-spread {
    display: grid !important;
    grid-template-columns: 341px 341px !important;
    grid-template-rows: 468px 468px !important;
    gap: 20px !important;
    width: 702px !important;
    height: 956px !important;
    flex: none !important;
  }
  .pdf-stage .gallery-card {
    display: flex !important;
    flex-direction: column !important;
    gap: 8px !important;
    width: 341px !important;
    height: 468px !important;
    overflow: visible !important;
  }
  .pdf-stage .gallery-card-media {
    position: relative !important;
    width: 341px !important;
    height: 382px !important;
    flex: none !important;
    border-radius: 11px !important;
    overflow: hidden !important;
    background: #f4f4f6 !important;
  }
  .pdf-stage .gallery-card-media img {
    width: 341px !important;
    height: 382px !important;
    position: relative !important;
    display: block !important;
  }
  .pdf-stage .gallery-card-info {
    display: flex !important;
    flex-direction: column !important;
    align-items: flex-start !important;
    gap: 4px !important;
    height: auto !important;
    min-height: 74px !important;
    flex-shrink: 0 !important;
    overflow: visible !important;
  }
  .pdf-stage .gallery-card-info h2 {
    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif !important;
    font-size: 13px !important;
    line-height: 1.3 !important;
    font-weight: 700 !important;
    color: #111111 !important;
    margin: 0 !important;
    white-space: normal !important;
    overflow: visible !important;
    text-overflow: clip !important;
    max-width: 100% !important;
  }
  .pdf-stage .gallery-card-specs {
    display: flex !important;
    gap: 14px !important;
    flex-wrap: wrap !important;
    overflow: visible !important;
  }
  .pdf-stage .gallery-spec-row {
    display: flex !important;
    flex-direction: column !important;
    font-size: 10px !important;
    line-height: 1.2 !important;
    flex-shrink: 0 !important;
  }
  .pdf-stage .gallery-spec-row .k {
    color: #6b7280 !important;
    font-size: 8.5px !important;
  }
  .pdf-stage .gallery-spec-row b {
    color: #111111 !important;
    font-weight: 600 !important;
  }
  .pdf-stage .series-code-badge {
    position: absolute !important;
    top: 10px !important;
    left: 10px !important;
    z-index: 10 !important;
    font-family: 'JetBrains Mono', monospace !important;
    font-size: 11px !important;
    line-height: 1.2 !important;
    font-weight: 700 !important;
    padding: 4px 10px !important;
    border-radius: 9999px !important;
    background: #111827 !important;
    color: #ffffff !important;
    border: 1px solid rgba(255, 255, 255, 0.25) !important;
    backdrop-filter: none !important;
    box-shadow: none !important;
  }
`;

/**
 * Exports all A4 sheets inside #catalogue or #detail using a dedicated, zoom-free
 * 794x1123 offscreen Light Mode A4 stage so downloaded PDFs match native print wireframes.
 */
export async function exportCatalogueToPdf(
  catalogueSlug: string,
  catalogueTitle: string,
  onProgress?: (progressText: string) => void,
  containerSelector = '#catalogue'
): Promise<void> {
  const sourceSheets = Array.from(
    document.querySelectorAll<HTMLElement>(`${containerSelector} .sheet`)
  );
  if (!sourceSheets || sourceSheets.length === 0) {
    throw new Error('No catalogue pages found to export.');
  }

  onProgress?.('Preparing layout...');
  if (document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  // Build isolated offscreen Light Mode stage so viewport width, zoom, dark theme,
  // and content-visibility never distort exported A4 geometry
  const stage = document.createElement('div');
  stage.className = 'pdf-stage';
  stage.style.cssText = `position:fixed;left:-12000px;top:0;width:${PDF_A4_WIDTH}px;background:#ffffff;z-index:-1;pointer-events:none;`;

  const styleEl = document.createElement('style');
  styleEl.textContent = PDF_STATIC_A4_CSS;
  stage.appendChild(styleEl);
  document.body.appendChild(stage);

  try {
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    for (let i = 0; i < sourceSheets.length; i++) {
      onProgress?.(`Page ${i + 1}/${sourceSheets.length}`);

      const clone = sourceSheets[i].cloneNode(true) as HTMLElement;
      clone.classList.remove('dark');
      clone.querySelectorAll('.dark').forEach((el) => el.classList.remove('dark'));
      stage.appendChild(clone);

      // Force browser layout on stage clone, then rasterize each image cleanly to its target box
      const cloneImgs = Array.from(clone.querySelectorAll<HTMLImageElement>('img'));
      await Promise.all(
        cloneImgs.map(async (img) => {
          const isLogo = img.classList.contains('sheet-hd-logo');
          const isGalleryCard = Boolean(img.closest('.gallery-card-media'));
          const isThumb = Boolean(img.closest('.th'));
          const isHero = Boolean(img.closest('.hero'));
          const mediaHasThumbs = Boolean(img.closest('.media')?.querySelector('.th'));

          const w = isLogo
            ? 18
            : isThumb
            ? 46
            : isHero
            ? 302
            : isGalleryCard
            ? 341
            : 360;
          const h = isLogo
            ? 18
            : isThumb
            ? 60
            : isHero
            ? 403
            : isGalleryCard
            ? 382
            : mediaHasThumbs
            ? 400
            : 468;

          const dataUrl = await rasterizeForTargetBox(
            img,
            w,
            h,
            isGalleryCard || isHero ? 'cover' : 'contain',
            isLogo ? null : isHero ? '#ffffff' : '#f4f4f6'
          );
          img.removeAttribute('width');
          img.removeAttribute('height');
          img.src = dataUrl;
          img.loading = 'eager';
          if (img.decode) {
            await img.decode().catch(() => {});
          }
        })
      );

      const canvas = await html2canvas(clone, {
        scale: 1.8,
        width: PDF_A4_WIDTH,
        height: PDF_A4_HEIGHT,
        windowWidth: PDF_A4_WIDTH,
        windowHeight: PDF_A4_HEIGHT,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDoc) => {
          clonedDoc.documentElement.classList.remove('dark');
          clonedDoc.body.classList.remove('dark');
          const clonedStage = clonedDoc.querySelector<HTMLElement>('.pdf-stage');
          if (clonedStage) {
            clonedStage.style.position = 'static';
            clonedStage.style.left = '0px';
            clonedStage.style.top = '0px';
          }
        },
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.88);
      if (i > 0) {
        pdf.addPage('a4', 'portrait');
      }
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');

      stage.removeChild(clone);
    }

    const safeTitle = (catalogueTitle || catalogueSlug || 'catalogue')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    pdf.save(`${safeTitle}-catalogue.pdf`);
  } finally {
    document.body.removeChild(stage);
  }
}
