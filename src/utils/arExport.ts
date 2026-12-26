import * as THREE from 'three';
import type { RoomBounds } from '../types/domain';
import { downloadFile } from './exportLayout';

const MAX_BAKED_TEX_SIZE = 1024;

type TexImageLike = HTMLImageElement | HTMLCanvasElement | ImageBitmap | HTMLVideoElement;

const hasExcludedAncestor = (obj: THREE.Object3D): boolean => {
  let current: THREE.Object3D | null = obj;
  while (current) {
    if (current.userData?.excludeFromExport) return true;
    current = current.parent;
  }
  return false;
};

const isExportableObject = (obj: THREE.Object3D): obj is THREE.Mesh => {
  const anyObj = obj as THREE.Mesh & THREE.InstancedMesh & {
    isLine?: boolean;
    isLineSegments?: boolean;
    isPoints?: boolean;
  };
  if ((!anyObj.isMesh && !anyObj.isInstancedMesh) || anyObj.isLine || anyObj.isLineSegments || anyObj.isPoints) {
    return false;
  }
  if (!obj.visible) return false;
  if (hasExcludedAncestor(obj)) return false;
  if (obj.name === 'room-grid' || obj.name === 'room-ceiling') return false;
  const mat = Array.isArray(anyObj.material) ? anyObj.material[0] : anyObj.material;
  const std = mat as THREE.MeshStandardMaterial & { isShaderMaterial?: boolean };
  if (!std || std.wireframe || std.isShaderMaterial) return false;
  return true;
};

const getImageDim = (img: TexImageLike): { w: number; h: number } => {
  if ('naturalWidth' in img) {
    return { w: img.naturalWidth || img.width || 0, h: img.naturalHeight || img.height || 0 };
  }
  if ('videoWidth' in img) {
    return { w: img.videoWidth || img.width || 0, h: img.videoHeight || img.height || 0 };
  }
  return { w: img.width || 0, h: img.height || 0 };
};

const waitForImage = (img: TexImageLike | null | undefined): Promise<TexImageLike | null> =>
  new Promise((resolve) => {
    if (!img) {
      resolve(null);
      return;
    }
    if (typeof HTMLCanvasElement !== 'undefined' && img instanceof HTMLCanvasElement) {
      resolve(img);
      return;
    }
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) {
      resolve(img);
      return;
    }
    const htmlImg = img as HTMLImageElement;
    const dim = getImageDim(img);
    if (htmlImg.complete && dim.w > 0) {
      resolve(img);
      return;
    }
    const cleanup = () => {
      htmlImg.removeEventListener?.('load', onDone);
      htmlImg.removeEventListener?.('error', onDone);
    };
    const onDone = () => {
      cleanup();
      const d = getImageDim(img);
      resolve(d.w > 0 ? img : null);
    };
    htmlImg.addEventListener?.('load', onDone, { once: true });
    htmlImg.addEventListener?.('error', onDone, { once: true });
    setTimeout(onDone, 1500);
  });

async function bakeColorTexture(
  srcTex: THREE.Texture | null | undefined,
  tintColor: THREE.Color
): Promise<THREE.CanvasTexture | null> {
  if (!srcTex || !srcTex.image) return null;
  const source = await waitForImage(srcTex.image as TexImageLike);
  if (!source) return null;

  const { w, h } = getImageDim(source);
  const srcW = w || 256;
  const srcH = h || 256;
  if (srcW <= 0 || srcH <= 0) return null;

  const repX = Math.max(1, Math.min(8, Math.round(srcTex.repeat?.x || 1)));
  const repY = Math.max(1, Math.min(8, Math.round(srcTex.repeat?.y || 1)));

  const tileW = Math.min(512, srcW);
  const tileH = Math.min(512, srcH);
  const rawW = tileW * repX;
  const rawH = tileH * repY;
  const clampScale = Math.min(1, MAX_BAKED_TEX_SIZE / Math.max(rawW, rawH));

  const outW = Math.max(1, Math.round(rawW * clampScale));
  const outH = Math.max(1, Math.round(rawH * clampScale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const drawW = outW / repX;
  const drawH = outH / repY;
  for (let y = 0; y < repY; y += 1) {
    for (let x = 0; x < repX; x += 1) {
      ctx.drawImage(source as CanvasImageSource, x * drawW, y * drawH, drawW + 0.5, drawH + 0.5);
    }
  }

  if (tintColor && (tintColor.r < 0.995 || tintColor.g < 0.995 || tintColor.b < 0.995)) {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = `#${tintColor.getHexString()}`;
    ctx.fillRect(0, 0, outW, outH);
    ctx.globalCompositeOperation = 'source-over';
  }

  const baked = new THREE.CanvasTexture(canvas);
  baked.colorSpace = THREE.SRGBColorSpace;
  baked.wrapS = THREE.RepeatWrapping;
  baked.wrapT = THREE.RepeatWrapping;
  baked.flipY = false;
  baked.needsUpdate = true;
  return baked;
}

async function bakeNormalMapFromBump(
  bumpTex: THREE.Texture | null | undefined,
  strength = 1.6
): Promise<THREE.CanvasTexture | null> {
  if (!bumpTex || !bumpTex.image) return null;
  const source = await waitForImage(bumpTex.image as TexImageLike);
  if (!source) return null;

  const dim = getImageDim(source);
  const srcW = dim.w || 256;
  const srcH = dim.h || 256;
  const size = Math.min(256, Math.max(64, Math.min(srcW, srcH)));

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(source as CanvasImageSource, 0, 0, size, size);

  let srcData: Uint8ClampedArray;
  try {
    srcData = ctx.getImageData(0, 0, size, size).data;
  } catch {
    return null;
  }

  const out = ctx.createImageData(size, size);
  const dst = out.data;
  const lum = (x: number, y: number) => {
    const cx = ((x % size) + size) % size;
    const cy = ((y % size) + size) % size;
    const idx = (cy * size + cx) * 4;
    return srcData[idx] / 255;
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (lum(x + 1, y) - lum(x - 1, y)) * strength;
      const dy = (lum(x, y + 1) - lum(x, y - 1)) * strength;
      const dz = 1;
      const len = Math.hypot(dx, dy, dz) || 1;
      const idx = (y * size + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);

  const normalTex = new THREE.CanvasTexture(canvas);
  normalTex.colorSpace = THREE.NoColorSpace;
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.copy(bumpTex.repeat || new THREE.Vector2(1, 1));
  normalTex.flipY = false;
  normalTex.needsUpdate = true;
  return normalTex;
}

async function createExportMaterial(
  srcMat: THREE.MeshStandardMaterial,
  instanceColor: THREE.Color | null,
  bakedCache: Map<string, THREE.CanvasTexture | null>
): Promise<THREE.MeshStandardMaterial> {
  const baseColor = instanceColor
    ? instanceColor.clone()
    : (srcMat.color ? srcMat.color.clone() : new THREE.Color('#cccccc'));

  const hasMap = Boolean(srcMat.map);
  const mapKey = hasMap && srcMat.map
    ? `${srcMat.map.uuid}:${baseColor.getHexString()}:${Math.round(srcMat.map.repeat?.x || 1)}x${Math.round(srcMat.map.repeat?.y || 1)}`
    : null;

  let bakedMap: THREE.CanvasTexture | null = null;
  if (hasMap && mapKey && srcMat.map) {
    if (!bakedCache.has(mapKey)) {
      bakedCache.set(mapKey, await bakeColorTexture(srcMat.map, baseColor));
    }
    bakedMap = bakedCache.get(mapKey) ?? null;
  }

  let bakedNormal: THREE.CanvasTexture | null = null;
  if (srcMat.bumpMap && (srcMat.bumpScale ?? 0) > 0.05) {
    const bumpKey = `bump:${srcMat.bumpMap.uuid}:${Math.round(srcMat.bumpMap.repeat?.x || 1)}x${Math.round(srcMat.bumpMap.repeat?.y || 1)}`;
    if (!bakedCache.has(bumpKey)) {
      const strength = Math.min(2.6, Math.max(0.6, (srcMat.bumpScale || 0.8) * 1.4));
      bakedCache.set(bumpKey, await bakeNormalMapFromBump(srcMat.bumpMap, strength));
    }
    bakedNormal = bakedCache.get(bumpKey) ?? null;
  }

  return new THREE.MeshStandardMaterial({
    color: bakedMap ? new THREE.Color('#ffffff') : baseColor,
    map: bakedMap || null,
    normalMap: bakedNormal || null,
    normalScale: bakedNormal ? new THREE.Vector2(0.75, 0.75) : new THREE.Vector2(1, 1),
    roughness: srcMat.roughness ?? 0.65,
    metalness: srcMat.metalness ?? 0,
    transparent: Boolean(srcMat.transparent && (srcMat.opacity ?? 1) < 0.99),
    opacity: srcMat.opacity ?? 1,
    emissive: srcMat.emissive ? srcMat.emissive.clone() : new THREE.Color('#000000'),
    emissiveIntensity: srcMat.emissiveIntensity ?? 0,
  });
}

async function buildExportGroup(
  sourceGroup: THREE.Object3D,
  bounds: Pick<RoomBounds, 'centerX' | 'centerY'> | null | undefined
): Promise<{ root: THREE.Group; bakedCache: Map<string, THREE.CanvasTexture | null> }> {
  const root = new THREE.Group();
  root.name = 'FurnitureDesignLayout';

  const content = new THREE.Group();
  content.name = 'LayoutContent';

  sourceGroup.updateWorldMatrix(true, true);

  const exportables: THREE.Mesh[] = [];
  sourceGroup.traverse((obj) => {
    if (!isExportableObject(obj)) return;
    if (!obj.geometry || !obj.material) return;
    exportables.push(obj);
  });

  const bakedCache = new Map<string, THREE.CanvasTexture | null>();
  const instanceMat = new THREE.Matrix4();
  const worldMat = new THREE.Matrix4();
  const instanceColor = new THREE.Color();

  for (const obj of exportables) {
    const srcMat = (Array.isArray(obj.material) ? obj.material[0] : obj.material) as THREE.MeshStandardMaterial;
    const inst = obj as unknown as THREE.InstancedMesh;

    if (inst.isInstancedMesh) {
      for (let i = 0; i < inst.count; i += 1) {
        inst.getMatrixAt(i, instanceMat);
        worldMat.multiplyMatrices(inst.matrixWorld, instanceMat);
        const geom = inst.geometry.clone();
        geom.applyMatrix4(worldMat);

        let perInstanceColor: THREE.Color | null = null;
        if (inst.instanceColor) {
          inst.getColorAt(i, instanceColor);
          perInstanceColor = instanceColor;
        }
        const mat = await createExportMaterial(srcMat, perInstanceColor, bakedCache);
        const clonedMesh = new THREE.Mesh(geom, mat);
        clonedMesh.name = `${inst.name || 'Instance'}-${i}`;
        content.add(clonedMesh);
      }
    } else {
      const geom = obj.geometry.clone();
      geom.applyMatrix4(obj.matrixWorld);
      const mat = await createExportMaterial(srcMat, null, bakedCache);
      const clonedMesh = new THREE.Mesh(geom, mat);
      clonedMesh.name = obj.name || 'Part';
      content.add(clonedMesh);
    }
  }

  const centerX = bounds?.centerX ?? 0;
  const centerZ = bounds?.centerY ?? 0;
  content.position.set(-centerX * 0.01, 0, -centerZ * 0.01);
  content.scale.setScalar(0.01);

  root.add(content);
  root.updateMatrixWorld(true);
  return { root, bakedCache };
}

const disposeExportResources = (
  group: THREE.Object3D,
  bakedCache: Map<string, THREE.CanvasTexture | null>
) => {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose?.();
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose?.());
      } else {
        mesh.material?.dispose?.();
      }
    }
  });
  bakedCache?.forEach((tex) => tex?.dispose?.());
  bakedCache?.clear?.();
};

export const exportSceneToGLB = async (
  sourceGroup: THREE.Object3D | null | undefined,
  bounds: Pick<RoomBounds, 'centerX' | 'centerY'> | null | undefined,
  filename = 'furniture-design-ar.glb'
): Promise<string> => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const [{ GLTFExporter }, { root: exportGroup, bakedCache }] = await Promise.all([
    import('three/examples/jsm/exporters/GLTFExporter.js'),
    buildExportGroup(sourceGroup, bounds),
  ]);
  const exporter = new GLTFExporter();

  try {
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        exportGroup,
        (result) => resolve(result as ArrayBuffer),
        (err) => reject(err || new Error('GLB export failed')),
        { binary: true }
      );
    });

    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } finally {
    disposeExportResources(exportGroup, bakedCache);
  }
};

export const exportSceneToUSDZ = async (
  sourceGroup: THREE.Object3D | null | undefined,
  bounds: Pick<RoomBounds, 'centerX' | 'centerY'> | null | undefined,
  filename = 'furniture-design-ar.usdz'
): Promise<string> => {
  if (!sourceGroup) throw new Error('3D scene is not ready yet. Switch to 3D View and try again.');

  const [{ USDZExporter }, { root: exportGroup, bakedCache }] = await Promise.all([
    import('three/examples/jsm/exporters/USDZExporter.js'),
    buildExportGroup(sourceGroup, bounds),
  ]);
  const exporter = new USDZExporter();

  try {
    const arrayBuffer = await exporter.parseAsync(exportGroup);
    const blob = new Blob([new Uint8Array(arrayBuffer)], { type: 'model/vnd.usdz+zip' });
    const url = URL.createObjectURL(blob);
    downloadFile(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return filename;
  } finally {
    disposeExportResources(exportGroup, bakedCache);
  }
};
