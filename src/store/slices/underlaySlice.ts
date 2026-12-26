import type { UnderlayTool } from '../../types/domain';
import {
  IDB_STORES,
  deleteUnderlayBlob,
  idbDelete,
  idbGet,
  idbPut,
  isIndexedDBAvailable,
  putUnderlayBlob,
} from '../../utils/idb';
import {
  UNDERLAY_PDF_BLOB_KEY,
  computeCalibratedUnderlay,
  createInitialUnderlayMeta,
  normalizeUnderlayMeta,
  renderPdfUnderlayPage,
} from '../../utils/underlay';
import { getRoomsBounds } from '../../utils/rooms';
import type { StoreSliceCreator, StoreState } from '../types';

export type UnderlaySlice = Pick<
  StoreState,
  | 'underlay'
  | 'underlayDataUrl'
  | 'underlayTool'
  | 'underlayPanelOpen'
  | 'underlayCalibrationPoints'
  | 'setUnderlayPanelOpen'
  | 'setUnderlayTool'
  | 'setUnderlayCalibrationPoints'
  | 'setUnderlayImage'
  | 'setUnderlayPdfPage'
  | 'updateUnderlay'
  | 'calibrateUnderlayScale'
  | 'clearUnderlay'
>;

export const createUnderlaySlice: StoreSliceCreator<UnderlaySlice> = (set, get) => ({
  underlay: null,
  underlayDataUrl: null,
  underlayTool: 'none',
  underlayPanelOpen: false,
  underlayCalibrationPoints: null,

  setUnderlayPanelOpen: (open) => set(() => ({
    underlayPanelOpen: Boolean(open),
    ...(open ? {} : { underlayTool: 'none' as UnderlayTool, underlayCalibrationPoints: null }),
  })),

  setUnderlayTool: (tool) => set(() => {
    const nextTool: UnderlayTool = ['none', 'move', 'calibrate', 'trace-room'].includes(tool)
      ? tool
      : 'none';
    if (nextTool === 'none') {
      return { underlayTool: 'none', underlayCalibrationPoints: null };
    }
    return {
      underlayTool: nextTool,
      viewMode: '2d',
      measureMode: false,
      walkthroughMode: false,
      editMode: false,
      selectedId: null,
      selectedIds: [],
      selectedOpeningId: null,
      ...(nextTool !== 'calibrate' ? { underlayCalibrationPoints: null } : {}),
    };
  }),

  setUnderlayCalibrationPoints: (points) => set({ underlayCalibrationPoints: points }),

  setUnderlayImage: ({ dataUrl, blob, pdfBlob, naturalWidth, naturalHeight, fileName, fileType, pageNumber, pageCount }) => {
    if (!dataUrl || typeof dataUrl !== 'string') return;
    const state = get();
    const roomsBounds = getRoomsBounds(state.rooms);
    const meta = createInitialUnderlayMeta(
      { naturalWidth, naturalHeight, fileName, fileType, pageNumber, pageCount },
      roomsBounds
    );
    set({
      underlay: meta,
      underlayDataUrl: dataUrl,
      underlayPanelOpen: true,
      underlayTool: 'calibrate',
      underlayCalibrationPoints: null,
      viewMode: '2d',
      measureMode: false,
      walkthroughMode: false,
      editMode: false,
    });
    if (isIndexedDBAvailable()) {
      putUnderlayBlob(blob || dataUrl).catch((err) => {
        console.warn('Failed to store underlay image in IndexedDB:', err);
      });
      if (pdfBlob instanceof Blob) {
        idbPut(IDB_STORES.KV, pdfBlob, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
      } else {
        idbDelete(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
      }
    }
  },

  setUnderlayPdfPage: async (requestedPage) => {
    const state = get();
    if (!state.underlay || state.underlay.fileType !== 'pdf') return;
    const pdfBlob = isIndexedDBAvailable()
      ? await idbGet<Blob>(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY)
      : null;
    if (!(pdfBlob instanceof Blob)) {
      throw new Error('Original PDF source is unavailable. Please upload the PDF again to switch pages.');
    }
    const rendered = await renderPdfUnderlayPage(pdfBlob, requestedPage, state.underlay.fileName);
    const cur = get().underlay;
    if (!cur) return;
    const prevCx = cur.x + cur.widthCm / 2;
    const prevCy = cur.y + cur.heightCm / 2;
    const nextAspect = rendered.naturalWidth / Math.max(1, rendered.naturalHeight);
    const nextHeightCm = cur.widthCm / Math.max(0.05, nextAspect);
    const nextMeta = normalizeUnderlayMeta({
      ...cur,
      heightCm: Math.round(nextHeightCm * 10) / 10,
      y: Math.round((prevCy - nextHeightCm / 2) * 10) / 10,
      x: Math.round((prevCx - cur.widthCm / 2) * 10) / 10,
      naturalWidth: rendered.naturalWidth,
      naturalHeight: rendered.naturalHeight,
      pageNumber: rendered.pageNumber,
      pageCount: rendered.pageCount,
    });
    set({
      underlay: nextMeta,
      underlayDataUrl: rendered.dataUrl,
      underlayCalibrationPoints: null,
    });
    if (isIndexedDBAvailable()) {
      putUnderlayBlob(rendered.blob || rendered.dataUrl).catch(() => {});
    }
  },

  updateUnderlay: (patch) => set((state) => {
    if (!state.underlay || !patch || typeof patch !== 'object') return state;
    const next = normalizeUnderlayMeta({ ...state.underlay, ...patch });
    return next ? { underlay: next } : state;
  }),

  calibrateUnderlayScale: (realDistanceCm) => {
    const state = get();
    const pts = state.underlayCalibrationPoints;
    if (!state.underlay || !pts?.p1 || !pts?.p2) return false;
    const next = computeCalibratedUnderlay(state.underlay, pts.p1, pts.p2, realDistanceCm);
    if (!next) return false;
    set({
      underlay: next,
      underlayCalibrationPoints: null,
      underlayTool: 'trace-room',
    });
    return true;
  },

  clearUnderlay: () => {
    set({
      underlay: null,
      underlayDataUrl: null,
      underlayTool: 'none',
      underlayCalibrationPoints: null,
    });
    if (isIndexedDBAvailable()) {
      deleteUnderlayBlob().catch(() => {});
      idbDelete(IDB_STORES.KV, UNDERLAY_PDF_BLOB_KEY).catch(() => {});
    }
  },
});
