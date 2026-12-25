import type {
  Point2D,
  Room,
  RoomBounds,
  SnapTraceResult,
  TraceSnapGuide,
  TracedRoomRect,
  UnderlayMeta,
} from '../types/domain';
import { ROOM_LIMITS, rectsOverlap } from './rooms';

const MAX_UNDERLAY_FILE_BYTES = 45 * 1024 * 1024;
const MAX_RENDER_SIDE_PX = 2600;
const EDGE_SNAP_THRESHOLD_CM = 14;

export const UNDERLAY_PDF_BLOB_KEY = 'furniture-designer-underlay-pdf';

const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export interface ProcessedUnderlayResult {
  dataUrl: string;
  blob: Blob;
  pdfBlob: Blob | null;
  naturalWidth: number;
  naturalHeight: number;
  fileName: string;
  fileType: 'image' | 'pdf';
  pageNumber: number;
  pageCount: number;
}

type PdfJsModule = typeof import('pdfjs-dist');
let pdfjsPromise: Promise<PdfJsModule> | null = null;

async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([pdfjsLib, workerMod]) => {
      if (pdfjsLib.GlobalWorkerOptions && workerMod?.default) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      }
      return pdfjsLib;
    });
  }
  return pdfjsPromise;
}

const loadImageElement = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode floor plan image.'));
    img.src = src;
  });

const canvasToPng = (canvas: HTMLCanvasElement): Promise<{ dataUrl: string; blob: Blob }> =>
  new Promise((resolve, reject) => {
    const dataUrl = canvas.toDataURL('image/png');
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Could not encode floor plan image.'));
          return;
        }
        resolve({ dataUrl, blob });
      },
      'image/png'
    );
  });

/**
 * Render one page of a BTI PDF file/Blob into a crisp white-backed PNG Blob & dataUrl.
 */
export async function renderPdfUnderlayPage(
  fileOrBlob: Blob,
  requestedPage = 1,
  fileName = 'floorplan.pdf'
): Promise<ProcessedUnderlayResult> {
  if (!(fileOrBlob instanceof Blob)) {
    throw new Error('Original PDF data is unavailable. Please upload the PDF again.');
  }
  const pdfjsLib = await loadPdfJs();
  const buffer = await fileOrBlob.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  try {
    const pageCount = Math.max(1, pdf.numPages || 1);
    const pageNumber = clamp(Math.round(Number(requestedPage) || 1), 1, pageCount);
    const page = await pdf.getPage(pageNumber);

    const baseViewport = page.getViewport({ scale: 1 });
    const longestBase = Math.max(baseViewport.width, baseViewport.height, 1);
    const scale = clamp(MAX_RENDER_SIDE_PX / longestBase, 1.25, 4);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable for PDF rendering.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, canvas, viewport }).promise;
    const { dataUrl, blob } = await canvasToPng(canvas);

    return {
      dataUrl,
      blob,
      pdfBlob: fileOrBlob,
      naturalWidth: canvas.width,
      naturalHeight: canvas.height,
      fileName: fileName || 'floorplan.pdf',
      fileType: 'pdf',
      pageNumber,
      pageCount,
    };
  } finally {
    const destroyable = pdf as unknown as { destroy?: () => Promise<void> };
    await destroyable.destroy?.().catch?.(() => {});
  }
}

/**
 * Process user-uploaded floorplan underlay (`PNG`, `JPG`, `WEBP`, `SVG`, or `PDF`).
 */
export async function processUnderlayFile(file: File, pageNumber = 1): Promise<ProcessedUnderlayResult> {
  if (!file) throw new Error('No floor plan file selected.');
  if (file.size > MAX_UNDERLAY_FILE_BYTES) {
    throw new Error('Floor plan file exceeds the 45 MB limit.');
  }

  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (isPdf) {
    return renderPdfUnderlayPage(file, pageNumber, file.name);
  }

  const isSupportedImage =
    /^image\/(png|jpeg|webp|gif|svg\+xml|bmp)$/i.test(file.type || '') ||
    /\.(png|jpe?g|webp|gif|svg|bmp)$/i.test(file.name || '');
  if (!isSupportedImage) {
    throw new Error('Unsupported format. Please select a PNG, JPG, WEBP, SVG, or PDF file.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const srcW = img.naturalWidth || img.width || 1200;
    const srcH = img.naturalHeight || img.height || 900;
    const longest = Math.max(srcW, srcH, 1);
    const ratio = longest > MAX_RENDER_SIDE_PX ? MAX_RENDER_SIDE_PX / longest : 1;

    const outW = Math.max(1, Math.round(srcW * ratio));
    const outH = Math.max(1, Math.round(srcH * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable for image normalization.');

    if (/svg/i.test(file.type || '') || /\.svg$/i.test(file.name || '')) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, outW, outH);
    }
    ctx.drawImage(img, 0, 0, outW, outH);
    const { dataUrl, blob } = await canvasToPng(canvas);

    return {
      dataUrl,
      blob,
      pdfBlob: null,
      naturalWidth: outW,
      naturalHeight: outH,
      fileName: file.name || 'floorplan.png',
      fileType: 'image',
      pageNumber: 1,
      pageCount: 1,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function createInitialUnderlayMeta(
  parsed: Partial<ProcessedUnderlayResult> | null | undefined,
  roomsBounds?: Partial<RoomBounds> | null
): UnderlayMeta {
  const natW = Math.max(1, Number(parsed?.naturalWidth) || 1200);
  const natH = Math.max(1, Number(parsed?.naturalHeight) || 900);
  const aspect = natW / natH;

  const targetMajor = Math.max(
    900,
    Math.min(2600, Math.round(Math.max(roomsBounds?.width || 500, roomsBounds?.depth || 400) * 1.6))
  );
  const widthCm = aspect >= 1 ? targetMajor : Math.round(targetMajor * aspect);
  const heightCm = aspect >= 1 ? Math.round(targetMajor / aspect) : targetMajor;
  const cx = roomsBounds?.centerX ?? 250;
  const cy = roomsBounds?.centerY ?? 200;

  return {
    visible: true,
    opacity: 0.48,
    x: Math.round(cx - widthCm / 2),
    y: Math.round(cy - heightCm / 2),
    widthCm: Math.max(50, widthCm),
    heightCm: Math.max(50, heightCm),
    naturalWidth: natW,
    naturalHeight: natH,
    rotationDeg: 0,
    locked: false,
    showIn3D: true,
    calibrated: false,
    fileName: parsed?.fileName || 'floorplan',
    fileType: parsed?.fileType === 'pdf' ? 'pdf' : 'image',
    pageNumber: Math.max(1, Number(parsed?.pageNumber) || 1),
    pageCount: Math.max(1, Number(parsed?.pageCount) || 1),
  };
}

export function normalizeUnderlayMeta(raw: unknown): UnderlayMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const widthCm = clamp(Number(src.widthCm) || 800, 40, 25000);
  const heightCm = clamp(Number(src.heightCm) || 600, 40, 25000);
  return {
    visible: src.visible !== false,
    opacity: clamp(Number(src.opacity) || 0.48, 0.08, 1),
    x: Number.isFinite(Number(src.x)) ? Number(src.x) : 0,
    y: Number.isFinite(Number(src.y)) ? Number(src.y) : 0,
    widthCm,
    heightCm,
    naturalWidth: Math.max(1, Number(src.naturalWidth) || 1000),
    naturalHeight: Math.max(1, Number(src.naturalHeight) || 800),
    rotationDeg: Number.isFinite(Number(src.rotationDeg)) ? Number(src.rotationDeg) : 0,
    locked: Boolean(src.locked),
    showIn3D: src.showIn3D !== false,
    calibrated: Boolean(src.calibrated),
    fileName: typeof src.fileName === 'string' && src.fileName ? src.fileName : 'floorplan',
    fileType: src.fileType === 'pdf' ? 'pdf' : 'image',
    pageNumber: Math.max(1, Number(src.pageNumber) || 1),
    pageCount: Math.max(1, Number(src.pageCount) || 1),
  };
}

export function getUnderlayBounds(underlay: UnderlayMeta | null | undefined): Omit<RoomBounds, 'height'> | null {
  if (!underlay) return null;
  const w = Number(underlay.widthCm) || 0;
  const h = Number(underlay.heightCm) || 0;
  if (w <= 0 || h <= 0) return null;
  const cx = (Number(underlay.x) || 0) + w / 2;
  const cy = (Number(underlay.y) || 0) + h / 2;
  const rad = ((Number(underlay.rotationDeg) || 0) * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const halfW = (w * absCos + h * absSin) / 2;
  const halfH = (w * absSin + h * absCos) / 2;
  return {
    minX: cx - halfW,
    minY: cy - halfH,
    maxX: cx + halfW,
    maxY: cy + halfH,
    width: halfW * 2,
    depth: halfH * 2,
    centerX: cx,
    centerY: cy,
  };
}

export function getWorkspaceBounds2D(
  roomsBounds: RoomBounds,
  underlay: UnderlayMeta | null | undefined,
  underlayDataUrl: string | null | undefined
): RoomBounds {
  if (!underlay || !underlay.visible || !underlayDataUrl) {
    return roomsBounds;
  }
  const uBounds = getUnderlayBounds(underlay);
  if (!uBounds) return roomsBounds;
  const pad = 25;
  const minX = Math.min(roomsBounds.minX, uBounds.minX - pad);
  const minY = Math.min(roomsBounds.minY, uBounds.minY - pad);
  const maxX = Math.max(roomsBounds.maxX, uBounds.maxX + pad);
  const maxY = Math.max(roomsBounds.maxY, uBounds.maxY + pad);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
    height: roomsBounds.height,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

export function computeCalibratedUnderlay(
  underlay: UnderlayMeta | null | undefined,
  p1: Point2D | null | undefined,
  p2: Point2D | null | undefined,
  realDistanceCm: number
): UnderlayMeta | null {
  if (!underlay || !p1 || !p2) return null;
  const currentDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const targetDist = Number(realDistanceCm);
  if (!Number.isFinite(currentDist) || currentDist < 0.5 || !Number.isFinite(targetDist) || targetDist <= 0) {
    return null;
  }

  const ratio = clamp(targetDist / currentDist, 0.02, 50);
  const aspect = (underlay.heightCm || 1) / Math.max(1, underlay.widthCm || 1);
  const nextWidthCm = clamp(underlay.widthCm * ratio, 50, 25000);
  const actualRatio = nextWidthCm / Math.max(1, underlay.widthCm || 1);
  const nextHeightCm = nextWidthCm * aspect;

  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const cx = underlay.x + underlay.widthCm / 2;
  const cy = underlay.y + underlay.heightCm / 2;

  const nextCx = mx + (cx - mx) * actualRatio;
  const nextCy = my + (cy - my) * actualRatio;

  return {
    ...underlay,
    x: Math.round((nextCx - nextWidthCm / 2) * 10) / 10,
    y: Math.round((nextCy - nextHeightCm / 2) * 10) / 10,
    widthCm: Math.round(nextWidthCm * 10) / 10,
    heightCm: Math.round(nextHeightCm * 10) / 10,
    calibrated: true,
  };
}

export function snapTracedRoomRect(
  rawRect: { x1: number; y1: number; x2: number; y2: number },
  existingRooms: Array<Pick<Room, 'x' | 'y' | 'width' | 'depth'>> = [],
  snapToGrid = false,
  gridSize = 10
): SnapTraceResult {
  let x1 = Math.min(rawRect.x1, rawRect.x2);
  let x2 = Math.max(rawRect.x1, rawRect.x2);
  let y1 = Math.min(rawRect.y1, rawRect.y2);
  let y2 = Math.max(rawRect.y1, rawRect.y2);

  const xCandidates: number[] = [];
  const yCandidates: number[] = [];
  for (const r of existingRooms || []) {
    xCandidates.push(r.x, r.x + r.width);
    yCandidates.push(r.y, r.y + r.depth);
  }

  const snapEdge = (val: number, candidates: number[]): { value: number; snappedTo: number | null } => {
    let bestDist = EDGE_SNAP_THRESHOLD_CM;
    let matched: number | null = null;
    for (const c of candidates) {
      const dist = Math.abs(val - c);
      if (dist <= bestDist) {
        bestDist = dist;
        matched = c;
      }
    }
    if (matched !== null) return { value: matched, snappedTo: matched };
    if (snapToGrid && gridSize > 0) {
      return { value: Math.round(val / gridSize) * gridSize, snappedTo: null };
    }
    return { value: Math.round(val), snappedTo: null };
  };

  const left = snapEdge(x1, xCandidates);
  const right = snapEdge(x2, xCandidates);
  const top = snapEdge(y1, yCandidates);
  const bottom = snapEdge(y2, yCandidates);

  x1 = left.value;
  x2 = right.value;
  y1 = top.value;
  y2 = bottom.value;

  const width = Math.min(ROOM_LIMITS.maxSide, Math.max(0, Math.round(x2 - x1)));
  const depth = Math.min(ROOM_LIMITS.maxSide, Math.max(0, Math.round(y2 - y1)));
  const tooSmall = width < ROOM_LIMITS.minSide || depth < ROOM_LIMITS.minSide;

  const rect: TracedRoomRect = {
    x: Math.round(x1),
    y: Math.round(y1),
    width,
    depth,
  };

  const overlapsExisting = !tooSmall && (existingRooms || []).some((r) => rectsOverlap(rect, r, 4));

  const guides: TraceSnapGuide[] = [];
  if (left.snappedTo !== null) guides.push({ axis: 'v', coord: left.snappedTo });
  if (right.snappedTo !== null) guides.push({ axis: 'v', coord: right.snappedTo });
  if (top.snappedTo !== null) guides.push({ axis: 'h', coord: top.snappedTo });
  if (bottom.snappedTo !== null) guides.push({ axis: 'h', coord: bottom.snappedTo });

  return {
    rect,
    tooSmall,
    overlapsExisting,
    guides,
  };
}
