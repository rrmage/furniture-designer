import type { SavedLayoutEntry } from '../types/domain';
import {
  IDB_STORES,
  dataUrlToBlob,
  idbDelete,
  idbGet,
  idbGetAll,
  idbPut,
  isIndexedDBAvailable,
  openDatabase,
} from './idb';

export const SAVED_LAYOUTS_STORAGE_KEY = 'furniture-designer-saved-layouts';
const MAX_SAVED_LAYOUTS = 200;

const generateLayoutId = (): string =>
  `layout-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

let migrationPromise: Promise<void> | null = null;

interface LegacyLayoutRaw {
  id: string;
  name: string;
  updatedAt?: number;
  roomCount?: number;
  itemCount?: number;
  totalAreaM2?: string | number;
  totalPrice?: number;
  payload: unknown;
  thumbnail?: string;
}

const parsePayloadObject = (payload: unknown): unknown => {
  if (payload && typeof payload === 'object') return payload;
  if (typeof payload === 'string') {
    try {
      return JSON.parse(payload);
    } catch {
      return payload;
    }
  }
  return null;
};

const readLegacyLocalLayouts = (): LegacyLayoutRaw[] => {
  try {
    const raw = localStorage.getItem(SAVED_LAYOUTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is LegacyLayoutRaw =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof entry.id === 'string' &&
        typeof entry.name === 'string' &&
        entry.payload != null
    );
  } catch {
    return [];
  }
};

const migrateLegacyLayoutsOnce = async (): Promise<void> => {
  if (!isIndexedDBAvailable()) return;
  if (migrationPromise) return migrationPromise;

  migrationPromise = (async () => {
    const legacy = readLegacyLocalLayouts();
    if (legacy.length === 0) return;

    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([IDB_STORES.LAYOUTS, IDB_STORES.THUMBNAILS], 'readwrite');
      const layoutsStore = tx.objectStore(IDB_STORES.LAYOUTS);
      const thumbsStore = tx.objectStore(IDB_STORES.THUMBNAILS);

      for (const entry of legacy) {
        const record = {
          id: entry.id,
          name: entry.name.trim().slice(0, 60) || 'Saved Layout',
          updatedAt: Number(entry.updatedAt) || Date.now(),
          roomCount: Number(entry.roomCount) || 1,
          itemCount: Number(entry.itemCount) || 0,
          totalAreaM2: String(entry.totalAreaM2 ?? '0.0'),
          totalPrice: Number(entry.totalPrice) || 0,
          payload: parsePayloadObject(entry.payload),
        };
        layoutsStore.put(record);
        const thumbBlob = dataUrlToBlob(entry.thumbnail);
        if (thumbBlob) {
          thumbsStore.put(thumbBlob, entry.id);
        }
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });

    try {
      localStorage.removeItem(SAVED_LAYOUTS_STORAGE_KEY);
    } catch {
      // Ignore cleanup failures
    }
  })().catch(() => {
    migrationPromise = null;
  });

  return migrationPromise;
};

const normalizeLayoutEntry = (entry: LegacyLayoutRaw): SavedLayoutEntry => ({
  id: entry.id,
  name: entry.name,
  updatedAt: Number(entry.updatedAt) || 0,
  roomCount: Number(entry.roomCount) || 1,
  itemCount: Number(entry.itemCount) || 0,
  totalAreaM2: String(entry.totalAreaM2 ?? '0.0'),
  totalPrice: Number(entry.totalPrice) || 0,
  hasPayload: entry.payload != null,
  payload: entry.payload,
});

export const countSavedLayouts = async (): Promise<number> => {
  await migrateLegacyLayoutsOnce();
  if (!isIndexedDBAvailable()) {
    return readLegacyLocalLayouts().length;
  }
  const db = await openDatabase();
  return new Promise((resolve) => {
    const tx = db.transaction(IDB_STORES.LAYOUTS, 'readonly');
    const req = tx.objectStore(IDB_STORES.LAYOUTS).count();
    req.onsuccess = () => resolve(Number(req.result) || 0);
    req.onerror = () => resolve(0);
  });
};

export const listSavedLayouts = async ({
  includeThumbnails = true,
}: { includeThumbnails?: boolean } = {}): Promise<SavedLayoutEntry[]> => {
  await migrateLegacyLayoutsOnce();

  if (!isIndexedDBAvailable()) {
    return readLegacyLocalLayouts()
      .map((entry) => ({
        ...normalizeLayoutEntry(entry),
        thumbnailBlob: dataUrlToBlob(entry.thumbnail),
      }))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  const records = await idbGetAll<LegacyLayoutRaw>(IDB_STORES.LAYOUTS);
  const valid = (Array.isArray(records) ? records : [])
    .filter((entry) => entry && typeof entry.id === 'string' && typeof entry.name === 'string')
    .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

  if (!includeThumbnails || valid.length === 0) {
    return valid.map((entry) => ({ ...normalizeLayoutEntry(entry), thumbnailBlob: null }));
  }

  const thumbResults = await Promise.all(
    valid.map((entry) =>
      idbGet<Blob>(IDB_STORES.THUMBNAILS, entry.id).catch(() => null)
    )
  );

  return valid.map((entry, idx) => ({
    ...normalizeLayoutEntry(entry),
    thumbnailBlob: thumbResults[idx] instanceof Blob ? thumbResults[idx] : null,
  }));
};

export const getSavedLayoutPayload = async (id: string): Promise<unknown> => {
  if (!id) return null;
  await migrateLegacyLayoutsOnce();
  const record = await idbGet<LegacyLayoutRaw>(IDB_STORES.LAYOUTS, id);
  return record?.payload ?? null;
};

const enforceMaxLayouts = async (): Promise<void> => {
  const all = await idbGetAll<LegacyLayoutRaw>(IDB_STORES.LAYOUTS);
  if (!Array.isArray(all) || all.length <= MAX_SAVED_LAYOUTS) return;
  const sorted = [...all].sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));
  const overflow = sorted.slice(MAX_SAVED_LAYOUTS);
  await Promise.all(
    overflow.map(async (entry) => {
      await idbDelete(IDB_STORES.LAYOUTS, entry.id);
      await idbDelete(IDB_STORES.THUMBNAILS, entry.id);
    })
  );
};

export interface SaveNamedLayoutParams {
  id?: string | null;
  name: string;
  payload: unknown;
  roomCount?: number;
  itemCount?: number;
  totalAreaM2?: string | number;
  totalPrice?: number;
  thumbnailBlob?: Blob | null;
  thumbnail?: string | null;
}

export const saveNamedLayout = async ({
  id = null,
  name,
  payload,
  roomCount = 1,
  itemCount = 0,
  totalAreaM2 = '0.0',
  totalPrice = 0,
  thumbnailBlob = null,
  thumbnail = null,
}: SaveNamedLayoutParams): Promise<{ entry: SavedLayoutEntry; layouts: SavedLayoutEntry[] }> => {
  const cleanName = typeof name === 'string' ? name.trim().slice(0, 60) : '';
  if (!cleanName) throw new Error('Please enter a name for this layout.');

  const parsedPayload = parsePayloadObject(payload);
  if (!parsedPayload) {
    throw new Error('Current layout data is empty.');
  }

  await migrateLegacyLayoutsOnce();

  const now = Date.now();
  const entryId = id || generateLayoutId();
  const record: LegacyLayoutRaw = {
    id: entryId,
    name: cleanName,
    updatedAt: now,
    roomCount: Number(roomCount) || 1,
    itemCount: Number(itemCount) || 0,
    totalAreaM2: String(totalAreaM2 ?? '0.0'),
    totalPrice: Number(totalPrice) || 0,
    payload: parsedPayload,
  };

  const blob = thumbnailBlob instanceof Blob ? thumbnailBlob : dataUrlToBlob(thumbnail);

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([IDB_STORES.LAYOUTS, IDB_STORES.THUMBNAILS], 'readwrite');
      tx.objectStore(IDB_STORES.LAYOUTS).put(record);
      if (blob) {
        tx.objectStore(IDB_STORES.THUMBNAILS).put(blob, entryId);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    await enforceMaxLayouts();
  } catch (err) {
    const errName = (err as { name?: string } | null)?.name;
    throw new Error(
      errName === 'QuotaExceededError'
        ? 'Browser storage quota exceeded. Delete older saved layouts and try again.'
        : 'Could not save layout to browser IndexedDB storage.',
      { cause: err }
    );
  }

  const layouts = await listSavedLayouts();
  const savedEntry: SavedLayoutEntry = layouts.find((item) => item.id === entryId) || {
    ...normalizeLayoutEntry(record),
    thumbnailBlob: blob || null,
  };
  return { entry: savedEntry, layouts };
};

export const renameSavedLayout = async (id: string, nextName: string): Promise<SavedLayoutEntry[]> => {
  const cleanName = typeof nextName === 'string' ? nextName.trim().slice(0, 60) : '';
  if (!cleanName) throw new Error('Layout name cannot be empty.');
  await migrateLegacyLayoutsOnce();

  const existing = await idbGet<LegacyLayoutRaw>(IDB_STORES.LAYOUTS, id);
  if (!existing) throw new Error('Saved layout not found.');
  await idbPut(IDB_STORES.LAYOUTS, {
    ...existing,
    name: cleanName,
    updatedAt: Date.now(),
  });
  return listSavedLayouts();
};

export const deleteSavedLayout = async (id: string): Promise<SavedLayoutEntry[]> => {
  await migrateLegacyLayoutsOnce();
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([IDB_STORES.LAYOUTS, IDB_STORES.THUMBNAILS], 'readwrite');
    tx.objectStore(IDB_STORES.LAYOUTS).delete(id);
    tx.objectStore(IDB_STORES.THUMBNAILS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
  return listSavedLayouts();
};

export const formatSavedTimestamp = (
  timestamp: number | null | undefined,
  locale?: string
): string => {
  if (!timestamp) return '';
  try {
    return new Date(timestamp).toLocaleString(locale || undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};
