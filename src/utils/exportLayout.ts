import type { jsPDF } from 'jspdf';
import { type LocaleCode, type TranslationKey, translate as translateI18n, translateCatalogItemName, useI18n } from '../i18n';
import type { FurnitureItem, LightingMode, Room, RoomBounds, ViewMode } from '../types/domain';
import { normalizeRotation } from './rotation';

export const downloadFile = (href: string, filename: string): void => {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

export const formatAreaM2 = (room: Pick<Room, 'width' | 'depth'> | null | undefined): string =>
  (((Number(room?.width) || 0) * (Number(room?.depth) || 0)) / 10000).toFixed(2);

export interface CapturedLayoutImage {
  dataUrl: string;
  width: number;
  height: number;
}

export const captureLayoutImage = async ({
  viewMode,
  bounds,
  scale = 2,
}: {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  scale?: number;
}): Promise<CapturedLayoutImage> => {
  if (viewMode === '3d') {
    const canvas = document.querySelector<HTMLCanvasElement>('.canvas-container canvas');
    if (!canvas) throw new Error('3D view canvas not found.');
    const width = canvas.width || 1280;
    const height = canvas.height || 720;
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height,
    };
  }

  const svg = document.querySelector<SVGSVGElement>('.canvas-container svg');
  if (!svg) throw new Error('2D floor plan view not found.');

  const fullViewBox = svg.getAttribute('data-full-viewbox') || svg.getAttribute('viewBox') || `0 0 ${bounds.width} ${bounds.depth}`;
  const viewBox = fullViewBox
    .split(/\s+/)
    .map(Number);
  const width = Math.max(1, viewBox[2] || bounds.width || 500);
  const height = Math.max(1, viewBox[3] || bounds.depth || 400);
  const bg = svg.style?.background || getComputedStyle(svg).backgroundColor || '#eef1f4';

  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('viewBox', fullViewBox);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width * scale));
  clone.setAttribute('height', String(height * scale));

  const xml = new XMLSerializer().serializeToString(clone);
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not render 2D floor plan image.'));
      img.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
};

export const exportLayoutPNG = async ({
  viewMode,
  bounds,
  scale = 2,
}: {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  scale?: number;
}): Promise<string> => {
  const captured = await captureLayoutImage({ viewMode, bounds, scale });
  const filename = viewMode === '3d' ? 'furniture-design-3d.png' : 'furniture-design-2d.png';
  downloadFile(captured.dataUrl, filename);
  return filename;
};

export const downloadJSONText = (jsonText: string, filename = 'furniture-project.json'): void => {
  const blob = new Blob([jsonText], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  downloadFile(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// ---------------------------------------------------------------------------
// Unicode PDF font loader (LiberationSans Regular + Bold) + CJK/Emoji fallback
// ---------------------------------------------------------------------------

const PDF_FONT_NAME = 'LiberationSans';
let cachedFontsPromise: Promise<{ regular: string; bold: string } | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function fetchFontBase64(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Font load failed (${res.status}): ${url}`);
  const buffer = await res.arrayBuffer();
  return arrayBufferToBase64(buffer);
}

async function loadUnicodeFonts(): Promise<{ regular: string; bold: string } | null> {
  if (typeof fetch !== 'function') return null;
  if (!cachedFontsPromise) {
    cachedFontsPromise = Promise.all([
      fetchFontBase64('/fonts/LiberationSans-Regular.ttf'),
      fetchFontBase64('/fonts/LiberationSans-Bold.ttf'),
    ])
      .then(([regular, bold]) => ({ regular, bold }))
      .catch(() => null);
  }
  return cachedFontsPromise;
}

async function registerPdfFont(doc: jsPDF): Promise<string> {
  const fonts = await loadUnicodeFonts();
  if (!fonts) return 'helvetica';
  try {
    doc.addFileToVFS('LiberationSans-Regular.ttf', fonts.regular);
    doc.addFont('LiberationSans-Regular.ttf', PDF_FONT_NAME, 'normal');
    doc.addFileToVFS('LiberationSans-Bold.ttf', fonts.bold);
    doc.addFont('LiberationSans-Bold.ttf', PDF_FONT_NAME, 'bold');
    doc.setFont(PDF_FONT_NAME, 'normal');
    return PDF_FONT_NAME;
  } catch {
    return 'helvetica';
  }
}

export function isSupportedByLiberationSans(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    const inSupportedBmp =
      code <= 0x024f || // Basic Latin, Latin-1, Latin Extended A/B
      (code >= 0x0370 && code <= 0x052f) || // Greek, Cyrillic, Cyrillic Supplement
      (code >= 0x1e00 && code <= 0x20cf) || // Latin Ext Additional, General Punctuation, Currency
      (code >= 0x2100 && code <= 0x22ff); // Letterlike & Math Symbols (×, °, ≈, etc.)
    if (!inSupportedBmp) return false;
  }
  return true;
}

function fitTextToWidth(doc: jsPDF, text: string, maxWidthMm: number): string {
  const clean = String(text ?? '');
  if (!clean || maxWidthMm <= 0) return clean;
  if (doc.getTextWidth(clean) <= maxWidthMm) return clean;
  const ellipsis = '…';
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    const candidate = clean.slice(0, mid).trimEnd() + ellipsis;
    if (doc.getTextWidth(candidate) <= maxWidthMm) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return lo <= 0 ? ellipsis : clean.slice(0, lo).trimEnd() + ellipsis;
}

interface PdfTextStyle {
  fontFamily: string;
  fontSizePt: number;
  fontStyle?: 'normal' | 'bold';
  colorRgb: [number, number, number];
  align?: 'left' | 'right' | 'center';
  maxWidthMm?: number;
}

function drawCanvasFallbackText(
  doc: jsPDF,
  text: string,
  xMm: number,
  baselineYMm: number,
  style: PdfTextStyle
): boolean {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const pxPerMm = 11.811; // ~300 DPI for crisp CJK/emoji raster text
  const fontSizePx = style.fontSizePt * 0.352778 * pxPerMm;
  const fontWeight = style.fontStyle === 'bold' ? '700' : '400';
  const fontDecl = `${fontWeight} ${fontSizePx}px system-ui, -apple-system, "Segoe UI", "Noto Sans", sans-serif`;
  ctx.font = fontDecl;

  let displayText = text;
  if (style.maxWidthMm && style.maxWidthMm > 0) {
    const maxPx = style.maxWidthMm * pxPerMm;
    if (ctx.measureText(displayText).width > maxPx) {
      let lo = 0;
      let hi = displayText.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const candidate = `${displayText.slice(0, mid).trimEnd()}…`;
        if (ctx.measureText(candidate).width <= maxPx) {
          lo = mid;
        } else {
          hi = mid - 1;
        }
      }
      displayText = lo <= 0 ? '…' : `${displayText.slice(0, lo).trimEnd()}…`;
    }
  }

  const metrics = ctx.measureText(displayText);
  const padPx = Math.ceil(fontSizePx * 0.15);
  const textW = Math.max(2, Math.ceil(metrics.width) + padPx * 2);
  const ascent = metrics.actualBoundingBoxAscent || fontSizePx * 0.82;
  const descent = metrics.actualBoundingBoxDescent || fontSizePx * 0.24;
  const textH = Math.max(2, Math.ceil(ascent + descent) + padPx * 2);

  canvas.width = textW;
  canvas.height = textH;
  ctx.font = fontDecl;
  ctx.fillStyle = `rgb(${style.colorRgb[0]}, ${style.colorRgb[1]}, ${style.colorRgb[2]})`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(displayText, padPx, padPx + ascent);

  const widthMm = textW / pxPerMm;
  const heightMm = textH / pxPerMm;
  const baselineOffsetMm = (padPx + ascent) / pxPerMm;
  let drawX = xMm - padPx / pxPerMm;
  if (style.align === 'right') {
    drawX = xMm - widthMm + padPx / pxPerMm;
  } else if (style.align === 'center') {
    drawX = xMm - widthMm / 2;
  }
  const drawY = baselineYMm - baselineOffsetMm;

  doc.addImage(canvas.toDataURL('image/png'), 'PNG', drawX, drawY, widthMm, heightMm, undefined, 'FAST');
  return true;
}

function drawPdfText(
  doc: jsPDF,
  text: string,
  xMm: number,
  baselineYMm: number,
  style: PdfTextStyle
) {
  const value = String(text ?? '');
  if (!value) return;

  const canUseVector =
    style.fontFamily === PDF_FONT_NAME
      ? isSupportedByLiberationSans(value)
      : /^[\x20-\x7E\u00A0-\u00FF]*$/.test(value);

  if (canUseVector) {
    doc.setFont(style.fontFamily, style.fontStyle || 'normal');
    doc.setFontSize(style.fontSizePt);
    doc.setTextColor(...style.colorRgb);
    const output = style.maxWidthMm ? fitTextToWidth(doc, value, style.maxWidthMm) : value;
    doc.text(output, xMm, baselineYMm, { align: style.align || 'left' });
    return;
  }

  if (!drawCanvasFallbackText(doc, value, xMm, baselineYMm, style)) {
    doc.setFont(style.fontFamily, style.fontStyle || 'normal');
    doc.setFontSize(style.fontSizePt);
    doc.setTextColor(...style.colorRgb);
    const output = style.maxWidthMm ? fitTextToWidth(doc, value, style.maxWidthMm) : value;
    doc.text(output, xMm, baselineYMm, { align: style.align || 'left' });
  }
}

export function normalizeDisplayYaw(rotation: FurnitureItem['rotation']): number {
  const rawYaw = Math.round(normalizeRotation(rotation).y || 0);
  const shifted = ((((rawYaw + 180) % 360) + 360) % 360) - 180;
  if (shifted === -180) return 180;
  return shifted === 0 ? 0 : shifted;
}

export function sanitizePdfFilename(title: string): string {
  const slug = String(title || '')
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${slug || 'furniture-design-layout'}.pdf`;
}

interface TableColumn {
  label: string;
  width: number;
  align?: 'left' | 'right';
}

const drawTableHeader = (
  doc: jsPDF,
  fontFamily: string,
  columns: TableColumn[],
  startX: number,
  y: number,
  height: number,
  fill: [number, number, number] = [33, 37, 41]
) => {
  const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);
  doc.setFillColor(...fill);
  doc.rect(startX, y, totalWidth, height, 'F');

  let cx = startX;
  for (const col of columns) {
    const textX = col.align === 'right' ? cx + col.width - 2.2 : cx + 2.2;
    drawPdfText(doc, col.label, textX, y + height * 0.67, {
      fontFamily,
      fontSizePt: 8,
      fontStyle: 'bold',
      colorRgb: [255, 255, 255],
      align: col.align || 'left',
      maxWidthMm: col.width - 4.4,
    });
    cx += col.width;
  }
};

export interface ExportPDFParams {
  viewMode: ViewMode;
  bounds: Pick<RoomBounds, 'width' | 'depth'>;
  rooms: Room[];
  furniture: FurnitureItem[];
  lightingMode: LightingMode;
  shadowsEnabled: boolean;
  totalPrice: number;
  title?: string;
  orientation?: 'landscape' | 'portrait';
  includeRooms?: boolean;
  includeFurniture?: boolean;
  capturedImage?: CapturedLayoutImage | null;
  locale?: LocaleCode;
  translate?: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

export const exportLayoutPDF = async ({
  viewMode,
  bounds,
  rooms,
  furniture,
  lightingMode,
  shadowsEnabled,
  totalPrice,
  title,
  orientation = 'landscape',
  includeRooms = true,
  includeFurniture = true,
  capturedImage = null,
  locale: localeOverride,
  translate,
}: ExportPDFParams): Promise<string> => {
  const i18nState = useI18n.getState();
  const locale = localeOverride ?? i18nState.locale;
  const t = translate ?? ((key: TranslationKey, params?: Record<string, string | number>) => translateI18n(locale, key, params));

  const [{ jsPDF: JsPDFCtor }, image] = await Promise.all([
    import('jspdf'),
    capturedImage ? Promise.resolve(capturedImage) : captureLayoutImage({ viewMode, bounds, scale: 2 }),
  ]);

  const doc = new JsPDFCtor({
    orientation: orientation === 'portrait' ? 'portrait' : 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const fontFamily = await registerPdfFont(doc);
  const resolvedTitle = String(title || '').trim() || t('app.printLayoutDefaultTitle');

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const footerReserve = 10;
  const dateText = new Date().toLocaleString(locale);

  // Header band
  doc.setFillColor(24, 31, 42);
  doc.rect(0, 0, pageWidth, 19.5, 'F');
  drawPdfText(doc, resolvedTitle, margin, 9, {
    fontFamily,
    fontSizePt: 14,
    fontStyle: 'bold',
    colorRgb: [255, 255, 255],
    maxWidthMm: contentWidth,
  });

  const metaParts = [
    `${t('print.generated')}: ${dateText}`,
    `${viewMode === '3d' ? t('app.view3d') : t('app.view2d')}`,
    `${lightingMode === 'evening' ? t('editor.evening') : t('editor.day')}`,
    `${shadowsEnabled ? t('editor.shadows') : t('editor.noShadows')}`,
    `${rooms.length} ${t('editor.room').toLowerCase()}`,
    `${t('print.items')}: ${furniture.length}`,
  ];
  drawPdfText(doc, metaParts.join('   ·   '), margin, 15.2, {
    fontFamily,
    fontSizePt: 8,
    fontStyle: 'normal',
    colorRgb: [203, 213, 225],
    maxWidthMm: contentWidth,
  });

  let cursorY = 24.5;
  const hasTablesBelow = (includeRooms && rooms.length > 0) || includeFurniture;
  const imgAspect = image.width / Math.max(1, image.height);
  const rowH = 6.0;

  const drawRoomsTable = (startX: number, startY: number, tableW: number): number => {
    let y = startY;
    drawPdfText(doc, t('print.roomsSummary'), startX, y + 3, {
      fontFamily,
      fontSizePt: 10,
      fontStyle: 'bold',
      colorRgb: [15, 23, 42],
      maxWidthMm: tableW,
    });
    y += 5.2;

    const roomCols: TableColumn[] = [
      { label: t('print.room'), width: tableW * 0.34, align: 'left' },
      { label: t('print.dimensionsWDH'), width: tableW * 0.36, align: 'left' },
      { label: t('print.floorArea'), width: tableW * 0.17, align: 'right' },
      { label: t('print.items'), width: tableW * 0.13, align: 'right' },
    ];
    drawTableHeader(doc, fontFamily, roomCols, startX, y, rowH, [51, 65, 85]);
    y += rowH;

    rooms.forEach((room, idx) => {
      if (y + rowH > pageHeight - footerReserve) {
        doc.addPage();
        y = margin;
        drawTableHeader(doc, fontFamily, roomCols, startX, y, rowH, [51, 65, 85]);
        y += rowH;
      }
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(startX, y, tableW, rowH, 'F');
      }
      doc.setDrawColor(226, 232, 240);
      doc.line(startX, y + rowH, startX + tableW, y + rowH);

      const roomItems = furniture.filter((item) => {
        const cx = item.x + item.width / 2;
        const cy = item.y + item.depth / 2;
        return cx >= room.x && cx <= room.x + room.width && cy >= room.y && cy <= room.y + room.depth;
      }).length;

      const values = [
        room.name || `${t('print.room')} ${idx + 1}`,
        `${room.width} × ${room.depth} × ${room.height} cm`,
        `${formatAreaM2(room)} m²`,
        String(roomItems),
      ];
      let cx = startX;
      roomCols.forEach((col, ci) => {
        const textX = col.align === 'right' ? cx + col.width - 2.2 : cx + 2.2;
        drawPdfText(doc, values[ci], textX, y + rowH * 0.67, {
          fontFamily,
          fontSizePt: 8,
          fontStyle: 'normal',
          colorRgb: [30, 41, 59],
          align: col.align || 'left',
          maxWidthMm: col.width - 4.4,
        });
        cx += col.width;
      });
      y += rowH;
    });

    return y;
  };

  // Use a balanced 2-column hero block on landscape when the layout snapshot is relatively square/tall
  // and rooms summary is visible, avoiding huge empty side margins and fitting typical schedules on Page 1.
  const useSideBySideHero =
    orientation === 'landscape' &&
    includeRooms &&
    rooms.length > 0 &&
    rooms.length <= 7 &&
    imgAspect < 1.55;

  if (useSideBySideHero) {
    const leftColW = 114;
    const colGap = 6;
    const rightColX = margin + leftColW + colGap;
    const rightColW = contentWidth - leftColW - colGap;
    const maxImgH = includeFurniture ? 82 : pageHeight - cursorY - footerReserve - 6;

    const maxInnerW = leftColW - 4;
    let drawW = maxInnerW;
    let drawH = drawW / imgAspect;
    if (drawH > maxImgH) {
      drawH = maxImgH;
      drawW = drawH * imgAspect;
    }
    const frameH = drawH + 4;
    const imgX = margin + (leftColW - drawW) / 2;
    const imgY = cursorY + 2;

    doc.setDrawColor(214, 220, 228);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, cursorY, leftColW, frameH, 2, 2, 'FD');
    doc.addImage(image.dataUrl, 'PNG', imgX, imgY, drawW, drawH, undefined, 'FAST');

    let rightY = drawRoomsTable(rightColX, cursorY, rightColW);

    // Compact summary card underneath the rooms table inside the right column
    const totalArea = rooms.reduce((acc, r) => acc + ((Number(r.width) || 0) * (Number(r.depth) || 0)) / 10000, 0);
    if (rightY + 18 <= cursorY + frameH + 8) {
      rightY += 5;
      doc.setFillColor(241, 245, 249);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(rightColX, rightY, rightColW, 13, 1.5, 1.5, 'FD');

      const thirdW = rightColW / 3;
      const stats = [
        { label: t('print.floorArea'), value: `${totalArea.toFixed(2)} m²` },
        { label: t('print.items'), value: String(furniture.length) },
        { label: t('print.total'), value: `$${(Number(totalPrice) || 0).toFixed(2)}` },
      ];
      stats.forEach((stat, si) => {
        const sx = rightColX + si * thirdW + 3;
        drawPdfText(doc, stat.label, sx, rightY + 4.8, {
          fontFamily,
          fontSizePt: 7,
          fontStyle: 'normal',
          colorRgb: [100, 116, 139],
          maxWidthMm: thirdW - 5,
        });
        drawPdfText(doc, stat.value, sx, rightY + 10.2, {
          fontFamily,
          fontSizePt: 9.5,
          fontStyle: 'bold',
          colorRgb: [15, 23, 42],
          maxWidthMm: thirdW - 5,
        });
      });
      rightY += 13;
    }

    cursorY = Math.max(cursorY + frameH, rightY) + 6;
  } else {
    const maxImgHeight = hasTablesBelow
      ? (orientation === 'portrait' ? 105 : 88)
      : pageHeight - cursorY - footerReserve - 4;
    const maxImgWidth = contentWidth - 4;
    let drawW = maxImgWidth;
    let drawH = drawW / imgAspect;
    if (drawH > maxImgHeight) {
      drawH = maxImgHeight;
      drawW = drawH * imgAspect;
    }
    const frameH = drawH + 4;
    const imgX = margin + (contentWidth - drawW) / 2;
    const imgY = cursorY + 2;

    doc.setDrawColor(214, 220, 228);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(margin, cursorY, contentWidth, frameH, 2, 2, 'FD');
    doc.addImage(image.dataUrl, 'PNG', imgX, imgY, drawW, drawH, undefined, 'FAST');

    cursorY += frameH + 6;

    if (includeRooms && rooms.length > 0) {
      if (cursorY + 20 > pageHeight - footerReserve) {
        doc.addPage();
        cursorY = margin;
      }
      cursorY = drawRoomsTable(margin, cursorY, contentWidth) + 6;
    }
  }

  const ensureSpace = (needed: number) => {
    if (cursorY + needed > pageHeight - footerReserve) {
      doc.addPage();
      cursorY = margin;
    }
  };

  if (includeFurniture) {
    ensureSpace(20);
    drawPdfText(doc, t('print.furnitureSchedule'), margin, cursorY + 2.5, {
      fontFamily,
      fontSizePt: 10,
      fontStyle: 'bold',
      colorRgb: [15, 23, 42],
      maxWidthMm: contentWidth,
    });
    cursorY += 4.5;

    if (furniture.length === 0) {
      drawPdfText(doc, t('print.noFurniture'), margin, cursorY + 4.5, {
        fontFamily,
        fontSizePt: 8.5,
        fontStyle: 'normal',
        colorRgb: [100, 116, 139],
        maxWidthMm: contentWidth,
      });
      cursorY += 10;
    } else {
      const cols: TableColumn[] = [
        { label: '#', width: contentWidth * 0.05, align: 'left' },
        { label: t('print.item'), width: contentWidth * 0.30, align: 'left' },
        { label: t('print.dimensionsWDH'), width: contentWidth * 0.25, align: 'left' },
        { label: t('print.positionXY'), width: contentWidth * 0.16, align: 'left' },
        { label: t('print.rotation'), width: contentWidth * 0.10, align: 'right' },
        { label: t('print.price'), width: contentWidth * 0.14, align: 'right' },
      ];
      drawTableHeader(doc, fontFamily, cols, margin, cursorY, rowH, [37, 99, 235]);
      cursorY += rowH;

      furniture.forEach((item, idx) => {
        if (cursorY + rowH > pageHeight - footerReserve) {
          doc.addPage();
          cursorY = margin;
          drawTableHeader(doc, fontFamily, cols, margin, cursorY, rowH, [37, 99, 235]);
          cursorY += rowH;
        }
        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(margin, cursorY, contentWidth, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, cursorY + rowH, margin + contentWidth, cursorY + rowH);

        const yaw = normalizeDisplayYaw(item.rotation);
        const price = Number(item.price) || 0;
        const rawItemName = item.name || item.type || t('print.item');
        const localizedItemName = translateCatalogItemName(locale, rawItemName);
        const values = [
          String(idx + 1),
          localizedItemName,
          `${item.width} × ${item.depth} × ${item.height} cm`,
          `${Math.round(item.x)}, ${Math.round(item.y)} cm`,
          `${yaw}°`,
          `$${price.toFixed(2)}`,
        ];
        let cx = margin;
        cols.forEach((col, ci) => {
          const textX = col.align === 'right' ? cx + col.width - 2.2 : cx + 2.2;
          drawPdfText(doc, values[ci], textX, cursorY + rowH * 0.67, {
            fontFamily,
            fontSizePt: 8,
            fontStyle: 'normal',
            colorRgb: [30, 41, 59],
            align: col.align || 'left',
            maxWidthMm: col.width - 4.4,
          });
          cx += col.width;
        });
        cursorY += rowH;
      });

      ensureSpace(rowH + 2);
      const totalH = rowH + 0.8;
      doc.setFillColor(233, 238, 244);
      doc.rect(margin, cursorY, contentWidth, totalH, 'F');
      drawPdfText(doc, t('print.total'), margin + 2.2, cursorY + totalH * 0.67, {
        fontFamily,
        fontSizePt: 8.5,
        fontStyle: 'bold',
        colorRgb: [15, 23, 42],
        maxWidthMm: contentWidth * 0.5,
      });
      drawPdfText(
        doc,
        `$${(Number(totalPrice) || 0).toFixed(2)}`,
        margin + contentWidth - 2.2,
        cursorY + totalH * 0.67,
        {
          fontFamily,
          fontSizePt: 8.5,
          fontStyle: 'bold',
          colorRgb: [15, 23, 42],
          align: 'right',
        }
      );
      cursorY += totalH + 3;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    drawPdfText(doc, `${t('app.title')}  ·  ${p} / ${totalPages}`, pageWidth / 2, pageHeight - 5.2, {
      fontFamily,
      fontSizePt: 7.5,
      fontStyle: 'normal',
      colorRgb: [148, 163, 184],
      align: 'center',
    });
  }

  const filename = sanitizePdfFilename(resolvedTitle);
  doc.save(filename);
  return filename;
};
