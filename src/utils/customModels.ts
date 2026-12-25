import * as THREE from 'three';
import type { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import type { CustomModelEntry } from '../types/domain';

const MAX_MODEL_FILE_BYTES = 80 * 1024 * 1024; // 80 MB generous limit in IndexedDB

export interface SceneBoundsInfo {
  box: THREE.Box3;
  rawSize: THREE.Vector3;
  rawMin: THREE.Vector3;
  meshCount: number;
  hasTextures: boolean;
}

export interface ParsedModelTemplate {
  scene: THREE.Object3D;
  rawSize: THREE.Vector3;
  rawMin: THREE.Vector3;
  meshCount: number;
}

export interface UploadedModelResult {
  name: string;
  blob: Blob;
  sizeBytes: number;
  rawSize: { x: number; y: number; z: number };
  rawMin: { x: number; y: number; z: number };
  suggestedUnit: 'cm' | 'm' | 'mm';
  unitFactor: number;
  defaultWidth: number;
  defaultDepth: number;
  defaultHeight: number;
  meshCount: number;
  hasTextures: boolean;
  previewScene: THREE.Object3D;
}

const parsedTemplateCache = new Map<string, ParsedModelTemplate>();
const pendingParses = new Map<string, Promise<ParsedModelTemplate>>();

let gltfLoaderCtorPromise: Promise<typeof GLTFLoader> | null = null;
let dracoLoaderCtorPromise: Promise<typeof DRACOLoader> | null = null;
let sharedDracoLoader: DRACOLoader | null = null;

async function createGLTFLoader(manager = new THREE.LoadingManager()): Promise<GLTFLoader> {
  if (!gltfLoaderCtorPromise) {
    gltfLoaderCtorPromise = import('three/examples/jsm/loaders/GLTFLoader.js').then((m) => m.GLTFLoader);
  }
  const LoaderCtor = await gltfLoaderCtorPromise;
  const loader = new LoaderCtor(manager);

  try {
    if (!dracoLoaderCtorPromise) {
      dracoLoaderCtorPromise = import('three/examples/jsm/loaders/DRACOLoader.js').then((m) => m.DRACOLoader);
    }
    if (!sharedDracoLoader) {
      const DracoCtor = await dracoLoaderCtorPromise;
      sharedDracoLoader = new DracoCtor();
      sharedDracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    }
    loader.setDRACOLoader(sharedDracoLoader);
  } catch {
    // Uncompressed GLB/GLTF works even if Draco decoder setup fails
  }

  return loader;
}

const cleanModelName = (filename: string): string => {
  const base = String(filename || 'model')
    .replace(/\.(glb|gltf)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return 'Custom 3D Model';
  return base.slice(0, 40);
};

export function inferUnitScaleFromBox(size: THREE.Vector3): { unit: 'cm' | 'm' | 'mm'; factor: number } {
  const maxDim = Math.max(size.x, size.y, size.z);
  if (!Number.isFinite(maxDim) || maxDim <= 0) {
    return { unit: 'cm', factor: 1 };
  }
  if (maxDim <= 12) {
    return { unit: 'm', factor: 100 };
  }
  if (maxDim >= 600) {
    return { unit: 'mm', factor: 0.1 };
  }
  return { unit: 'cm', factor: 1 };
}

export function measureSceneBounds(root: THREE.Object3D): SceneBoundsInfo {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  let meshCount = 0;
  let hasTextures = false;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial | undefined;
        if (std && (std.map || std.normalMap || std.roughnessMap || std.metalnessMap)) {
          hasTextures = true;
        }
      }
    }
  });

  if (box.isEmpty()) {
    const rawSize = new THREE.Vector3(100, 100, 100);
    const rawMin = new THREE.Vector3(-50, 0, -50);
    return { box, rawSize, rawMin, meshCount, hasTextures };
  }

  const rawSize = box.getSize(new THREE.Vector3());
  rawSize.x = Math.max(0.001, rawSize.x);
  rawSize.y = Math.max(0.001, rawSize.y);
  rawSize.z = Math.max(0.001, rawSize.z);

  return {
    box,
    rawSize,
    rawMin: box.min.clone(),
    meshCount: Math.max(1, meshCount),
    hasTextures,
  };
}

export async function processUploadedModelFiles(
  fileList: FileList | File[] | null | undefined
): Promise<UploadedModelResult> {
  const files = Array.from(fileList || []).filter(Boolean);
  if (files.length === 0) {
    throw new Error('No 3D model file selected.');
  }

  const mainFile =
    files.find((f) => /\.glb$/i.test(f.name)) ||
    files.find((f) => /\.gltf$/i.test(f.name));

  if (!mainFile) {
    throw new Error('Please choose a .glb or .gltf 3D model file.');
  }

  const totalBytes = files.reduce((sum, f) => sum + (f.size || 0), 0);
  if (totalBytes > MAX_MODEL_FILE_BYTES) {
    throw new Error('Selected model exceeds the 80 MB import limit.');
  }

  const isGlb = /\.glb$/i.test(mainFile.name);
  const blobUrls = new Map<string, string>();
  const createdUrls: string[] = [];

  for (const f of files) {
    const url = URL.createObjectURL(f);
    createdUrls.push(url);
    blobUrls.set(f.name.toLowerCase(), url);
    blobUrls.set(decodeURIComponent(f.name).toLowerCase(), url);
  }

  try {
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((requestedUrl) => {
      if (requestedUrl.startsWith('data:') || requestedUrl.startsWith('blob:')) {
        return requestedUrl;
      }
      const clean = requestedUrl.split('?')[0].split('#')[0];
      const base = clean.split('/').pop() || clean;
      const match =
        blobUrls.get(clean.toLowerCase()) ||
        blobUrls.get(base.toLowerCase()) ||
        blobUrls.get(decodeURIComponent(base).toLowerCase());
      return match || requestedUrl;
    });

    const loader = await createGLTFLoader(manager);
    const mainUrl = blobUrls.get(mainFile.name.toLowerCase()) || '';

    const gltf = await new Promise<GLTF>((resolve, reject) => {
      loader.load(
        mainUrl,
        resolve,
        undefined,
        (err) => reject(err || new Error('Failed to parse 3D model.'))
      );
    });

    const scene = gltf.scene || gltf.scenes?.[0];
    if (!scene) {
      throw new Error('The 3D file does not contain any visible meshes.');
    }

    const { rawSize, rawMin, meshCount, hasTextures } = measureSceneBounds(scene);
    const { unit, factor } = inferUnitScaleFromBox(rawSize);

    const clampDim = (cm: number) => Math.max(5, Math.min(1200, Math.round(cm)));
    const defaultWidth = clampDim(rawSize.x * factor);
    const defaultHeight = clampDim(rawSize.y * factor);
    const defaultDepth = clampDim(rawSize.z * factor);

    let storedBlob: Blob;
    if (isGlb) {
      storedBlob = mainFile.slice(0, mainFile.size, 'model/gltf-binary');
    } else {
      const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
      const exporter = new GLTFExporter();
      const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        exporter.parse(
          scene,
          (res) => resolve(res as ArrayBuffer),
          (err) => reject(err || new Error('Could not pack .gltf into .glb binary.')),
          { binary: true }
        );
      });
      storedBlob = new Blob([buffer], { type: 'model/gltf-binary' });
    }

    return {
      name: cleanModelName(mainFile.name),
      blob: storedBlob,
      sizeBytes: storedBlob.size,
      rawSize: { x: rawSize.x, y: rawSize.y, z: rawSize.z },
      rawMin: { x: rawMin.x, y: rawMin.y, z: rawMin.z },
      suggestedUnit: unit,
      unitFactor: factor,
      defaultWidth,
      defaultDepth,
      defaultHeight,
      meshCount,
      hasTextures,
      previewScene: scene,
    };
  } finally {
    setTimeout(() => {
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    }, 500);
  }
}

export async function loadCustomModelTemplate(modelEntry: Pick<CustomModelEntry, 'id' | 'blob'> | null | undefined): Promise<ParsedModelTemplate> {
  if (!modelEntry?.id || !(modelEntry.blob instanceof Blob)) {
    throw new Error('Model binary data not found.');
  }

  const cached = parsedTemplateCache.get(modelEntry.id);
  if (cached) {
    return cached;
  }
  const pending = pendingParses.get(modelEntry.id);
  if (pending) {
    return pending;
  }

  const promise = (async (): Promise<ParsedModelTemplate> => {
    const buffer = await modelEntry.blob.arrayBuffer();
    const loader = await createGLTFLoader();
    const gltf = await new Promise<GLTF>((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        resolve,
        (err) => reject(err || new Error('Failed to decode stored .glb model.'))
      );
    });

    const scene = gltf.scene || gltf.scenes?.[0];
    if (!scene) throw new Error('Stored 3D model has no scene graph.');

    const { rawSize, rawMin, meshCount } = measureSceneBounds(scene);
    const entry: ParsedModelTemplate = { scene, rawSize, rawMin, meshCount };
    parsedTemplateCache.set(modelEntry.id, entry);
    pendingParses.delete(modelEntry.id);
    return entry;
  })().catch((err) => {
    pendingParses.delete(modelEntry.id);
    throw err;
  });

  pendingParses.set(modelEntry.id, promise);
  return promise;
}

export function primeCustomModelCache(
  id: string,
  scene: THREE.Object3D,
  boundsInfo?: { rawSize: THREE.Vector3 | { x: number; y: number; z: number }; rawMin: THREE.Vector3 | { x: number; y: number; z: number }; meshCount: number }
): void {
  if (!id || !scene) return;
  const info = boundsInfo || measureSceneBounds(scene);
  const rawSize = info.rawSize instanceof THREE.Vector3
    ? info.rawSize
    : new THREE.Vector3(info.rawSize.x, info.rawSize.y, info.rawSize.z);
  const rawMin = info.rawMin instanceof THREE.Vector3
    ? info.rawMin
    : new THREE.Vector3(info.rawMin.x, info.rawMin.y, info.rawMin.z);
  parsedTemplateCache.set(id, {
    scene,
    rawSize,
    rawMin,
    meshCount: info.meshCount,
  });
}

export function disposeCachedModel(id: string): void {
  const cached = parsedTemplateCache.get(id);
  if (!cached) return;
  cached.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose?.();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as unknown as Record<string, { dispose?: () => void } | undefined>;
        ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'].forEach((k) => {
          std[k]?.dispose?.();
        });
        m.dispose?.();
      });
    }
  });
  parsedTemplateCache.delete(id);
}
