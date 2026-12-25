// Browser IndexedDB storage layer for active project state, saved layouts,
// layout thumbnails (binary Blobs), and user-uploaded textures (binary Blobs).
// Uses structured cloning (no JSON.stringify stalls or ~5 MB localStorage cap).

export const IDB_DB_NAME = 'furniture-designer-db';
const IDB_DB_VERSION = 2;

export const IDB_STORES = Object.freeze({
  KV: 'kv',
  LAYOUTS: 'layouts',
  THUMBNAILS: 'thumbnails',
  TEXTURES: 'textures',
  MODELS: 'models',
});

export const UNDERLAY_BLOB_KEY = 'furniture-designer-underlay-blob';

let dbPromise = null;

export const isIndexedDBAvailable = () => {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
};

export const openDatabase = () => {
  if (!isIndexedDBAvailable()) {
    return Promise.reject(new Error('IndexedDB is not available in this browser.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_DB_NAME, IDB_DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(IDB_STORES.KV)) {
        db.createObjectStore(IDB_STORES.KV);
      }
      if (!db.objectStoreNames.contains(IDB_STORES.LAYOUTS)) {
        const layoutsStore = db.createObjectStore(IDB_STORES.LAYOUTS, { keyPath: 'id' });
        layoutsStore.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(IDB_STORES.THUMBNAILS)) {
        db.createObjectStore(IDB_STORES.THUMBNAILS);
      }
      if (!db.objectStoreNames.contains(IDB_STORES.TEXTURES)) {
        const texturesStore = db.createObjectStore(IDB_STORES.TEXTURES, { keyPath: 'id' });
        texturesStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(IDB_STORES.MODELS)) {
        const modelsStore = db.createObjectStore(IDB_STORES.MODELS, { keyPath: 'id' });
        modelsStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = (event) => {
      const db = event.target.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB database.'));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error('IndexedDB database upgrade was blocked by another tab.'));
    };
  });

  return dbPromise;
};

const runTransaction = (storeName, mode, operation) =>
  openDatabase().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let request;
        try {
          request = operation(store);
        } catch (err) {
          reject(err);
          return;
        }
        let result;
        if (request) {
          request.onsuccess = () => {
            result = request.result;
          };
          request.onerror = () => {
            reject(request.error || new Error(`IndexedDB request failed for ${storeName}.`));
          };
        }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error || new Error(`IndexedDB transaction failed for ${storeName}.`));
        tx.onabort = () => reject(tx.error || new Error(`IndexedDB transaction aborted for ${storeName}.`));
      })
  );

export const idbGet = (storeName, key) =>
  runTransaction(storeName, 'readonly', (store) => store.get(key));

export const idbPut = (storeName, value, key) =>
  runTransaction(storeName, 'readwrite', (store) =>
    key !== undefined ? store.put(value, key) : store.put(value)
  );

export const idbDelete = (storeName, key) =>
  runTransaction(storeName, 'readwrite', (store) => store.delete(key));

export const idbGetAll = (storeName) =>
  runTransaction(storeName, 'readonly', (store) => store.getAll());

/**
 * Convert a data URL (base64 or UTF-8) into a binary Blob without network fetch.
 */
export const dataUrlToBlob = (dataUrl) => {
  if (dataUrl instanceof Blob) return dataUrl;
  if (typeof dataUrl !== 'string') return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1 || !dataUrl.startsWith('data:')) return null;

  const header = dataUrl.slice(5, commaIdx);
  const body = dataUrl.slice(commaIdx + 1);
  const isBase64 = /;base64$/i.test(header);
  const mimeType = (isBase64 ? header.slice(0, -7) : header).split(';')[0] || 'application/octet-stream';

  if (!isBase64) {
    return new Blob([decodeURIComponent(body)], { type: mimeType });
  }

  const binary = atob(body);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
};

/**
 * Convert a binary Blob back into a data URL (for SVG serialization and JSON exports).
 */
export const blobToDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    if (typeof blob === 'string') {
      resolve(blob);
      return;
    }
    if (!(blob instanceof Blob)) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => reject(reader.error || new Error('Failed to read stored binary image.'));
    reader.readAsDataURL(blob);
  });

/**
 * Store a single uploaded texture record as a binary Blob in IndexedDB.
 */
export const putTextureRecord = async (entry) => {
  if (!entry || typeof entry.id !== 'string') return;
  const blob = entry.blob instanceof Blob ? entry.blob : dataUrlToBlob(entry.dataUrl);
  if (!blob) return;
  const record = {
    id: entry.id,
    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : 'Custom Pattern',
    createdAt: Number(entry.createdAt) || Date.now(),
    mimeType: blob.type || 'image/png',
    blob,
  };
  await idbPut(IDB_STORES.TEXTURES, record);
};

/**
 * Delete a single uploaded texture record from IndexedDB.
 */
export const deleteTextureRecord = async (id) => {
  if (!id) return;
  await idbDelete(IDB_STORES.TEXTURES, id);
};

/**
 * Replace the stored textures collection so it matches `entries`.
 */
export const syncTextureRecords = async (entries) => {
  const list = Array.isArray(entries) ? entries : [];
  const prepared = [];
  for (const entry of list) {
    if (!entry || typeof entry.id !== 'string') continue;
    const blob = entry.blob instanceof Blob ? entry.blob : dataUrlToBlob(entry.dataUrl);
    if (!blob) continue;
    prepared.push({
      id: entry.id,
      name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : 'Custom Pattern',
      createdAt: Number(entry.createdAt) || Date.now(),
      mimeType: blob.type || 'image/png',
      blob,
    });
  }

  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORES.TEXTURES, 'readwrite');
    const store = tx.objectStore(IDB_STORES.TEXTURES);
    store.clear();
    for (const record of prepared) {
      store.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to sync custom textures in IndexedDB.'));
    tx.onabort = () => reject(tx.error || new Error('Texture sync transaction aborted.'));
  });
};

/**
 * Load all user-uploaded textures from IndexedDB, sorted newest-first,
 * with `dataUrl` hydrated for rendering, SVG capture, and JSON exports.
 */
export const getAllTextureEntries = async () => {
  const records = await idbGetAll(IDB_STORES.TEXTURES);
  if (!Array.isArray(records) || records.length === 0) return [];

  const hydrated = await Promise.all(
    records.map(async (record) => {
      try {
        const dataUrl = record.blob
          ? await blobToDataUrl(record.blob)
          : (typeof record.dataUrl === 'string' ? record.dataUrl : null);
        if (!record?.id || !dataUrl) return null;
        return {
          id: record.id,
          name: record.name || 'Custom Pattern',
          dataUrl,
          createdAt: Number(record.createdAt) || 0,
        };
      } catch {
        return null;
      }
    })
  );

  return hydrated
    .filter(Boolean)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export const formatBytes = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 KB';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

export const getStorageEstimate = async () => {
  try {
    if (!navigator.storage?.estimate) return null;
    const estimate = await navigator.storage.estimate();
    if (!Number.isFinite(estimate?.usage)) return null;
    return {
      usage: estimate.usage,
      quota: Number.isFinite(estimate.quota) ? estimate.quota : null,
    };
  } catch {
    return null;
  }
};

/**
 * Store a custom 3D GLB model record (with binary Blob) in IndexedDB.
 */
export const putModelRecord = async (entry) => {
  if (!entry || typeof entry.id !== 'string' || !(entry.blob instanceof Blob)) return;
  const record = {
    id: entry.id,
    name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : 'Custom 3D Model',
    defaultWidth: Math.max(5, Math.round(Number(entry.defaultWidth) || 80)),
    defaultDepth: Math.max(5, Math.round(Number(entry.defaultDepth) || 80)),
    defaultHeight: Math.max(5, Math.round(Number(entry.defaultHeight) || 80)),
    price: Math.max(0, Number(entry.price) || 0),
    meshCount: Math.max(1, Number(entry.meshCount) || 1),
    sizeBytes: Number(entry.sizeBytes) || entry.blob.size || 0,
    createdAt: Number(entry.createdAt) || Date.now(),
    blob: entry.blob,
  };
  await idbPut(IDB_STORES.MODELS, record);
};

export const deleteModelRecord = async (id) => {
  if (!id) return;
  await idbDelete(IDB_STORES.MODELS, id);
};

export const getAllModelEntries = async () => {
  const records = await idbGetAll(IDB_STORES.MODELS);
  if (!Array.isArray(records) || records.length === 0) return [];
  return records
    .filter((r) => r && typeof r.id === 'string' && r.blob instanceof Blob)
    .map((r) => ({
      id: r.id,
      name: r.name || 'Custom 3D Model',
      defaultWidth: Math.max(5, Math.round(Number(r.defaultWidth) || 80)),
      defaultDepth: Math.max(5, Math.round(Number(r.defaultDepth) || 80)),
      defaultHeight: Math.max(5, Math.round(Number(r.defaultHeight) || 80)),
      price: Math.max(0, Number(r.price) || 0),
      meshCount: Math.max(1, Number(r.meshCount) || 1),
      sizeBytes: Number(r.sizeBytes) || r.blob.size || 0,
      createdAt: Number(r.createdAt) || 0,
      blob: r.blob,
    }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
};

export const putUnderlayBlob = async (blobOrDataUrl) => {
  const blob = blobOrDataUrl instanceof Blob ? blobOrDataUrl : dataUrlToBlob(blobOrDataUrl);
  if (!blob) return;
  await idbPut(IDB_STORES.KV, blob, UNDERLAY_BLOB_KEY);
};

export const getUnderlayDataUrl = async () => {
  const stored = await idbGet(IDB_STORES.KV, UNDERLAY_BLOB_KEY);
  if (!stored) return null;
  if (typeof stored === 'string') return stored;
  if (stored instanceof Blob) return blobToDataUrl(stored);
  return null;
};

export const deleteUnderlayBlob = async () => {
  await idbDelete(IDB_STORES.KV, UNDERLAY_BLOB_KEY);
};

